-- Il mio frigo 4.0: operazioni che toccano più tabelle. O riescono per intero o non cambiano nulla.
-- Ordine dei blocchi, uguale ovunque per non fermarsi a vicenda: turno dei cambi di frigo, riga del frigo, prodotto.

create function privato.impronta(t text) returns text language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;

-- Ingressi, uscite e rimozioni si fanno uno alla volta: sono rari e così il ruolo di proprietario non si perde mai.
create function privato.turno() returns void language sql set search_path = ''
as $$ select pg_advisory_xact_lock(4004) $$;

create function privato.nuovo_frigorifero(p_utente uuid) returns void
language plpgsql set search_path = '' as $$
declare f uuid;
begin
  insert into public.frigorifero (nome) values ('Il mio frigo') returning id into f;
  insert into public.membro (utente, frigorifero, ruolo) values (p_utente, f, 'proprietario');
end $$;

-- Alla conferma dell'email: profilo e frigo vuoto. Un nome illeggibile non deve mai impedire l'iscrizione.
create function privato.nuovo_utente() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n text := btrim(left(btrim(regexp_replace(coalesce(new.raw_user_meta_data->>'nome', ''), '[[:cntrl:][:space:]]+', ' ', 'g')), 40));
begin
  insert into public.profilo (utente, nome) values (new.id, case when n ~ '\S' then n else 'Senza nome' end) on conflict do nothing;
  if found then perform privato.nuovo_frigorifero(new.id); end if;
  return null;
end $$;
create trigger frigo_nuovo_utente after insert or update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null) execute function privato.nuovo_utente();

-- Dopo un'uscita, qualunque ne sia la causa: un frigo senza persone si elimina, uno senza proprietario passa a chi c'è da più tempo.
create function privato.dopo_uscita() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform privato.turno();
  delete from privato.invito where frigorifero = old.frigorifero and creato_da = old.utente;
  if not exists (select 1 from public.membro where frigorifero = old.frigorifero) then
    delete from public.frigorifero where id = old.frigorifero;
  elsif not exists (select 1 from public.membro where frigorifero = old.frigorifero and ruolo = 'proprietario') then
    update public.membro set ruolo = 'proprietario' where utente =
      (select utente from public.membro where frigorifero = old.frigorifero order by dal, utente limit 1);
  end if;
  return null;
end $$;
create trigger dopo_uscita after delete on public.membro for each row execute function privato.dopo_uscita();

-- La riga di chi chiama. Chi non ha confermato l'email non ne ha una.
create function privato.io() returns public.membro
language plpgsql stable set search_path = '' as $$
declare m public.membro;
begin
  select * into m from public.membro where utente = auth.uid();
  if m.utente is null then raise sqlstate 'PT403' using message = 'account_non_pronto'; end if;
  return m;
end $$;

-- Il frigo di chi chiama, tenuto fermo fino alla fine: nel frattempo nessuno può eliminarlo o svuotarlo in un altro.
create function privato.frigo_fermo() returns uuid
language plpgsql set search_path = '' as $$
declare f uuid;
begin
  for i in 1..5 loop
    f := (privato.io()).frigorifero;
    perform 1 from public.frigorifero where id = f for key share;
    if found and f = (privato.io()).frigorifero then return f; end if;
  end loop;
  raise sqlstate 'PT409' using message = 'frigo_cambiato';
end $$;

-- Inviti -----------------------------------------------------------------------------------------------------
create function public.crea_invito() returns json
language plpgsql security definer set search_path = '' as $$
declare m public.membro; codice text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); fine timestamptz := now() + interval '24 hours';
begin
  perform privato.turno();
  m := privato.io();
  if m.ruolo <> 'proprietario' then raise sqlstate 'PT403' using message = 'solo_proprietario'; end if;
  delete from privato.invito where scade < now();
  -- Restano i 10 più recenti ancora buoni. Quelli usati non contano: fino a scadenza servono a dire "sei già dentro".
  delete from privato.invito where impronta in
    (select impronta from privato.invito where frigorifero = m.frigorifero and usato_il is null order by creato_il desc, impronta offset 9);
  insert into privato.invito (impronta, frigorifero, creato_da, scade) values (privato.impronta(codice), m.frigorifero, m.utente, fine);
  return json_build_object('codice', codice, 'scade', fine);
end $$;

-- Cosa succederebbe usando l'invito: ok, scaduto, gia_membro, pieno. Uno già usato vale ancora per dire "sei già dentro".
create function privato.esamina_invito(p_codice text, m public.membro, out esito text, out frigorifero uuid)
language plpgsql set search_path = '' as $$
begin
  select i.frigorifero into frigorifero from privato.invito i
    where i.impronta = privato.impronta(p_codice) and i.scade > now() and (i.usato_il is null or i.frigorifero = m.frigorifero);
  esito := case when frigorifero is null then 'scaduto' when frigorifero = m.frigorifero then 'gia_membro'
    when (select count(*) from public.membro x where x.frigorifero = esamina_invito.frigorifero) >= 10 then 'pieno' else 'ok' end;
end $$;

create function public.anteprima_invito(p_codice text) returns json
language plpgsql security definer set search_path = '' as $$
declare m public.membro := privato.io(); r record;
begin
  select * into r from privato.esamina_invito(p_codice, m);
  if r.esito = 'scaduto' then return json_build_object('esito', r.esito); end if;
  return json_build_object('esito', r.esito,
    'frigorifero', (select nome from public.frigorifero where id = r.frigorifero),
    'proprietario', (select p.nome from public.membro x join public.profilo p using (utente) where x.frigorifero = r.frigorifero and x.ruolo = 'proprietario'),
    'miei_prodotti', (select count(*) from public.articolo where frigorifero = m.frigorifero),
    'porto_via', (select count(*) = 1 from public.membro where frigorifero = m.frigorifero));
end $$;

-- p_porta conta solo per chi è da solo nel suo frigo. Se manca, i prodotti si portano: nel dubbio non si elimina.
create function public.accetta_invito(p_codice text, p_porta boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare m public.membro; r record; porta boolean; c record; k text; cambi jsonb := '{}';
begin
  perform privato.turno();
  m := privato.io();
  select * into r from privato.esamina_invito(p_codice, m);
  if r.esito <> 'ok' then return json_build_object('esito', r.esito); end if;
  porta := coalesce(p_porta, true) and (select count(*) = 1 from public.membro where frigorifero = m.frigorifero);
  perform 1 from public.frigorifero where id in (m.frigorifero, r.frigorifero) order by id for update;
  if porta then
    if (select count(*) from public.articolo where frigorifero in (m.frigorifero, r.frigorifero)) > 1000
      or (select count(*) from public.spesa where frigorifero in (m.frigorifero, r.frigorifero)) > 300
      or (select count(distinct lower(nome)) from public.categoria where frigorifero in (m.frigorifero, r.frigorifero)) > 200 then
      return json_build_object('esito', 'troppi_prodotti');
    end if;
    -- Una categoria che di là c'è già, con lo stesso nome, non si sposta: i prodotti passano a quella. Le chiavi sono casuali,
    -- ma se una fosse occupata da un'altra categoria se ne prende una nuova.
    for c in select * from public.categoria where frigorifero = m.frigorifero loop
      select chiave into k from public.categoria where frigorifero = r.frigorifero and lower(nome) = lower(c.nome);
      if k is null then
        k := c.chiave;
        while exists (select 1 from public.categoria where frigorifero = r.frigorifero and chiave = k) loop
          k := 'mia' || translate(left(replace(gen_random_uuid()::text, '-', ''), 12), '0123456789', 'ghijklmnop');
        end loop;
        update public.categoria set frigorifero = r.frigorifero, chiave = k where frigorifero = m.frigorifero and chiave = c.chiave;
      end if;
      if k <> c.chiave then cambi := cambi || jsonb_build_object(c.chiave, k); end if;
    end loop;
    update public.articolo set categoria = cambi->>categoria where frigorifero = m.frigorifero and cambi ? categoria;
    update public.spesa set categoria = cambi->>categoria where frigorifero = m.frigorifero and cambi ? categoria;
    update public.movimento set articolo = jsonb_set(articolo, '{categoria}', cambi->(articolo->>'categoria')) where frigorifero = m.frigorifero and cambi ? (articolo->>'categoria');
    update public.articolo set frigorifero = r.frigorifero where frigorifero = m.frigorifero;
    update public.spesa set frigorifero = r.frigorifero where frigorifero = m.frigorifero;
    update public.movimento set frigorifero = r.frigorifero where frigorifero = m.frigorifero;
  end if;
  update privato.invito set usato_il = now() where impronta = privato.impronta(p_codice);
  delete from public.membro where utente = m.utente;
  insert into public.membro (utente, frigorifero, ruolo) values (m.utente, r.frigorifero, 'membro');
  return json_build_object('esito', 'ok');
end $$;

-- Da soli non si esce: vorrebbe dire eliminare tutto. Per quello c'è l'eliminazione dell'account.
create function public.esci_dal_frigorifero() returns json
language plpgsql security definer set search_path = '' as $$
declare m public.membro;
begin
  perform privato.turno();
  m := privato.io();
  if (select count(*) from public.membro where frigorifero = m.frigorifero) = 1 then return json_build_object('esito', 'solo'); end if;
  delete from public.membro where utente = m.utente;
  perform privato.nuovo_frigorifero(m.utente);
  return json_build_object('esito', 'ok');
end $$;

-- "non_c_e": la persona non è in questo frigo (più). La risposta non dice se esista altrove.
create function public.rimuovi_membro(p_utente uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare m public.membro;
begin
  perform privato.turno();
  m := privato.io();
  if m.ruolo <> 'proprietario' or p_utente is null or p_utente = m.utente then
    raise sqlstate 'PT403' using message = 'non_permesso';
  end if;
  if not exists (select 1 from public.membro where utente = p_utente and frigorifero = m.frigorifero) then
    return json_build_object('esito', 'non_c_e');
  end if;
  delete from public.membro where utente = p_utente;
  perform privato.nuovo_frigorifero(p_utente);
  return json_build_object('esito', 'ok');
end $$;

-- Consumato e buttato ----------------------------------------------------------------------------------------
-- p_id lo crea il telefono: ripetere la stessa richiesta non conta due volte.
create function public.registra_esito(p_id uuid, p_articolo uuid, p_esito text, p_quantita int) returns json
language plpgsql security definer set search_path = '' as $$
declare f uuid := privato.frigo_fermo(); x public.articolo; q int;
begin
  if p_id is null or p_esito is null or p_esito not in ('consumato', 'buttato') or p_quantita is null or p_quantita < 1 then
    raise sqlstate 'PT400' using message = 'richiesta_non_valida';
  end if;
  select * into x from public.articolo where id = p_articolo and frigorifero = f for update;
  -- Dopo il blocco, non prima: la stessa richiesta può essere appena finita.
  select quantita into q from public.movimento where id = p_id and frigorifero = f;
  if q is not null then return json_build_object('rimasti', coalesce(x.quantita, 0), 'registrati', q); end if;
  if x.id is null then return json_build_object('rimasti', 0, 'registrati', 0); end if;
  q := least(p_quantita, x.quantita);
  insert into public.movimento (id, frigorifero, esito, quantita, articolo) values (p_id, f, p_esito, q, to_jsonb(x));
  -- Si tengono gli ultimi 5000: bastano per anni di sprechi e nessuno può riempire il database.
  delete from public.movimento where id in (select id from public.movimento where frigorifero = f order by quando desc, id offset 5000);
  if q = x.quantita then delete from public.articolo where id = x.id;
  else update public.articolo set quantita = quantita - q where id = x.id; end if;
  return json_build_object('rimasti', x.quantita - q, 'registrati', q);
end $$;

-- Se il prodotto c'è ancora si aggiunge solo la quantità, così restano le modifiche fatte nel frattempo.
create function public.annulla_esito(p_movimento uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare f uuid := privato.frigo_fermo(); m public.movimento; x public.articolo;
begin
  delete from public.movimento where id = p_movimento and frigorifero = f returning * into m;
  if m.id is null then return json_build_object('articolo', null); end if;
  x := jsonb_populate_record(null::public.articolo, m.articolo);
  insert into public.articolo as a (id, frigorifero, codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata, versione, creato_da, creato_il)
    values (x.id, f, x.codice, x.nome, x.marca, x.descrizione, x.categoria, x.icona, x.formato, m.quantita, x.posto, x.scadenza, x.stimata, x.versione + 1,
      (select id from auth.users where id = x.creato_da), x.creato_il)
    on conflict (id) do update set quantita = least(99, a.quantita + excluded.quantita) where a.frigorifero = f
    returning * into x;
  return json_build_object('articolo', to_json(x));
end $$;

create function public.miei_dati() returns json
language plpgsql stable security definer set search_path = '' as $$
declare m public.membro := privato.io();
begin
  return json_build_object(
    'email', (select email from auth.users where id = m.utente),
    'nome', (select nome from public.profilo where utente = m.utente),
    'frigorifero', (select json_build_object('nome', nome, 'ruolo', m.ruolo, 'dal', m.dal) from public.frigorifero where id = m.frigorifero),
    'articoli', (select coalesce(json_agg(a order by a.scadenza, a.nome), '[]') from public.articolo a where a.frigorifero = m.frigorifero),
    'spesa', (select coalesce(json_agg(s order by s.creata_il), '[]') from public.spesa s where s.frigorifero = m.frigorifero),
    'categorie', (select coalesce(json_agg(c order by c.creata_il), '[]') from public.categoria c where c.frigorifero = m.frigorifero),
    'movimenti', (select coalesce(json_agg(v order by v.quando), '[]') from public.movimento v where v.frigorifero = m.frigorifero));
end $$;

-- Permessi ---------------------------------------------------------------------------------------------------
revoke all on all functions in schema privato from public, anon, authenticated;
grant execute on function privato.mio_frigorifero() to authenticated; -- la usano le regole
revoke all on function public.crea_invito(), public.anteprima_invito(text), public.accetta_invito(text, boolean), public.esci_dal_frigorifero(),
  public.rimuovi_membro(uuid), public.registra_esito(uuid, uuid, text, int), public.annulla_esito(uuid), public.miei_dati() from public, anon, authenticated;
grant execute on function public.crea_invito(), public.anteprima_invito(text), public.accetta_invito(text, boolean), public.esci_dal_frigorifero(),
  public.rimuovi_membro(uuid), public.registra_esito(uuid, uuid, text, int), public.annulla_esito(uuid), public.miei_dati() to authenticated;
