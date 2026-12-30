-- Il mio frigo: sincronizzazione. I contenuti arrivano già cifrati dai dispositivi (AES-GCM);
-- qui si conservano solo testo cifrato, impronte dei token e nomi dei dispositivi.
create schema frigo;
revoke all on schema frigo from public, anon, authenticated;

create table frigo.casa (
  id uuid primary key default gen_random_uuid(),
  creata timestamptz not null default now(),
  rev bigint not null default 0
);
create table frigo.dispositivo (
  id uuid primary key default gen_random_uuid(),
  casa uuid not null references frigo.casa on delete cascade,
  token_hash text not null unique,
  nome text not null check (length(nome) between 1 and 40),
  visto timestamptz not null default now()
);
create index on frigo.dispositivo (casa);
create table frigo.invito (
  codice_hash text primary key,
  casa uuid not null references frigo.casa on delete cascade,
  scade timestamptz not null
);
create index on frigo.invito (casa);
create table frigo.record (
  casa uuid not null references frigo.casa on delete cascade,
  id text not null check (length(id) = 32),
  stamp bigint not null check (stamp between 1 and 9007199254740991),
  rev bigint not null,
  dati text not null check (length(dati) <= 8000),
  primary key (casa, id)
);
create index on frigo.record (casa, rev);
alter table frigo.casa enable row level security;
alter table frigo.dispositivo enable row level security;
alter table frigo.invito enable row level security;
alter table frigo.record enable row level security;

create function frigo.impronta(t text) returns text language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;

create function public.frigo_crea(p_token text, p_nome text) returns json
language plpgsql security definer set search_path = '' as $$
declare c uuid; d uuid;
begin
  if length(p_token) < 40 then raise exception 'token non valido'; end if;
  if (select count(*) from frigo.casa) >= 200 then raise exception 'limite raggiunto'; end if;
  insert into frigo.casa default values returning id into c;
  insert into frigo.dispositivo (casa, token_hash, nome) values (c, frigo.impronta(p_token), left(p_nome, 40)) returning id into d;
  return json_build_object('dispositivo', d);
end $$;

create function public.frigo_invita(p_token text, p_codice text) returns json
language plpgsql security definer set search_path = '' as $$
declare c uuid; fine timestamptz := now() + interval '10 minutes';
begin
  select casa into c from frigo.dispositivo where token_hash = frigo.impronta(p_token);
  if c is null then return json_build_object('revocato', true); end if;
  if length(p_codice) < 20 then raise exception 'codice non valido'; end if;
  delete from frigo.invito where scade < now() or casa = c;
  insert into frigo.invito values (frigo.impronta(p_codice), c, fine);
  return json_build_object('scade', fine);
end $$;

create function public.frigo_entra(p_codice text, p_token text, p_nome text) returns json
language plpgsql security definer set search_path = '' as $$
declare c uuid; d uuid;
begin
  if length(p_token) < 40 then raise exception 'token non valido'; end if;
  select casa into c from frigo.invito where codice_hash = frigo.impronta(p_codice) and scade > now();
  if c is null then return json_build_object('scaduto', true); end if;
  perform 1 from frigo.casa where id = c for update;
  if (select count(*) from frigo.dispositivo where casa = c) >= 20 then return json_build_object('pieno', true); end if;
  insert into frigo.dispositivo (casa, token_hash, nome) values (c, frigo.impronta(p_token), left(p_nome, 40)) returning id into d;
  return json_build_object('dispositivo', d);
end $$;

-- Riceve le modifiche ([{i, s, d}]) e restituisce tutto ciò che è cambiato dopo p_da. Vince lo stamp più alto.
create function public.frigo_sync(p_token text, p_da bigint, p_modifiche jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare dev frigo.dispositivo; r bigint; n int := coalesce(jsonb_array_length(p_modifiche), 0);
begin
  select * into dev from frigo.dispositivo where token_hash = frigo.impronta(p_token);
  if dev.id is null then return json_build_object('revocato', true); end if;
  if dev.visto < now() - interval '5 minutes' then update frigo.dispositivo set visto = now() where id = dev.id; end if;
  if n > 500 then raise exception 'troppe modifiche'; end if;
  if n > 0 then
    update frigo.casa set rev = rev + 1 where id = dev.casa returning rev into r;
    insert into frigo.record as x (casa, id, stamp, rev, dati)
      select dev.casa, m->>'i', (m->>'s')::bigint, r, m->>'d' from jsonb_array_elements(p_modifiche) m
      on conflict (casa, id) do update set stamp = excluded.stamp, rev = excluded.rev, dati = excluded.dati
      where excluded.stamp > x.stamp;
    if (select count(*) from frigo.record where casa = dev.casa) > 50000 then raise exception 'archivio pieno'; end if;
  else
    select rev into r from frigo.casa where id = dev.casa;
  end if;
  return json_build_object('rev', r, 'record', coalesce(
    (select json_agg(json_build_object('i', id, 's', stamp, 'd', dati)) from frigo.record where casa = dev.casa and rev > p_da and rev <= r), '[]'::json));
end $$;

create function public.frigo_dispositivi(p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare dev frigo.dispositivo;
begin
  select * into dev from frigo.dispositivo where token_hash = frigo.impronta(p_token);
  if dev.id is null then return json_build_object('revocato', true); end if;
  return json_build_object('elenco', (select json_agg(json_build_object('id', id, 'nome', nome, 'visto', visto, 'io', id = dev.id) order by nome) from frigo.dispositivo where casa = dev.casa));
end $$;

-- Scollega un dispositivo della stessa casa. Senza più dispositivi, i dati online vengono cancellati.
create function public.frigo_scollega(p_token text, p_id uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select casa into c from frigo.dispositivo where token_hash = frigo.impronta(p_token);
  if c is null then return json_build_object('revocato', true); end if;
  perform 1 from frigo.casa where id = c for update;
  delete from frigo.dispositivo where id = p_id and casa = c;
  delete from frigo.invito where casa = c;
  if not exists (select 1 from frigo.dispositivo where casa = c) then delete from frigo.casa where id = c; end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.frigo_crea(text, text), public.frigo_invita(text, text), public.frigo_entra(text, text, text),
  public.frigo_sync(text, bigint, jsonb), public.frigo_dispositivi(text), public.frigo_scollega(text, uuid) from public, authenticated;
grant execute on function public.frigo_crea(text, text), public.frigo_invita(text, text), public.frigo_entra(text, text, text),
  public.frigo_sync(text, bigint, jsonb), public.frigo_dispositivi(text), public.frigo_scollega(text, uuid) to anon;
