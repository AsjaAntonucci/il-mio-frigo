-- R15: limita la creazione dei frighi. Si applica dopo schema.sql e si può ripetere. Istruzioni in README.md.
-- Cambia solo frigo_crea: stessi parametri, stessa risposta, stessi permessi. Le app 3.0 e 3.1 non si accorgono di nulla.
begin;

-- Quanti frighi ha creato ogni rete nelle ultime 24 ore. L'indirizzo non si conserva, solo la sua impronta.
create table if not exists frigo.creazioni (
  chi text primary key,
  inizio timestamptz not null default now(),
  n int not null default 1
);
alter table frigo.creazioni enable row level security;

-- La rete di chi chiama. cf-connecting-ip lo scrive Cloudflare; x-forwarded-for può inventarlo chi chiama, quindi non si usa.
-- Con IPv6 una sola linea ha moltissimi indirizzi: conta il blocco /48.
create or replace function frigo.rete() returns text language plpgsql stable set search_path = '' as $$
declare ip inet;
begin
  ip := nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip';
  if ip is null then return 'ignoto'; end if;
  return frigo.impronta(case when family(ip) = 6 then network(set_masklen(ip, 48))::text else host(ip) end);
exception when invalid_text_representation then return 'ignoto';
end $$;

create or replace function public.frigo_crea(p_token text, p_nome text) returns json
language plpgsql security definer set search_path = '' as $$
declare c uuid; d uuid; rete text := frigo.rete(); fatti int;
begin
  if length(p_token) < 40 then raise exception 'token non valido'; end if;
  -- Al massimo 20 frighi al giorno per rete; 100 in tutto per chi arriva senza indirizzo.
  insert into frigo.creazioni as x (chi) values (rete)
    on conflict (chi) do update set
      n = case when x.inizio < now() - interval '1 day' then 1 else x.n + 1 end,
      inizio = case when x.inizio < now() - interval '1 day' then now() else x.inizio end
    returning n into fatti;
  -- Deve restare un errore HTTP: le app prendono per buona ogni risposta 2xx.
  if fatti > (case when rete = 'ignoto' then 100 else 20 end) then
    raise sqlstate 'PT429' using message = 'troppi frighi creati oggi';
  end if;
  -- Pulizia. "skip locked": due richieste insieme non si aspettano a vicenda.
  delete from frigo.creazioni where chi in
    (select chi from frigo.creazioni where inizio < now() - interval '1 day' for update skip locked);
  -- Mai usato: nessun dato mai inviato, un solo dispositivo fermo da due giorni, nessun invito aperto.
  -- Se quel dispositivo torna, risulta scollegato e tiene i suoi prodotti.
  delete from frigo.casa where id in
    (select k.id from frigo.casa k where k.rev = 0
      and (select count(*) from frigo.dispositivo v where v.casa = k.id) <= 1
      and not exists (select 1 from frigo.dispositivo v where v.casa = k.id and v.visto > now() - interval '2 days')
      and not exists (select 1 from frigo.invito i where i.casa = k.id and i.scade > now())
      for update skip locked);
  if (select count(*) from frigo.casa) >= 2000 then raise exception 'limite raggiunto'; end if;
  insert into frigo.casa default values returning id into c;
  insert into frigo.dispositivo (casa, token_hash, nome) values (c, frigo.impronta(p_token), left(p_nome, 40)) returning id into d;
  return json_build_object('dispositivo', d);
end $$;

commit;
