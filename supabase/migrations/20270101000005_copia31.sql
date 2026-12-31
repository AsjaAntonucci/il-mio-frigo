-- Copia nella 4.0 di ciò che un dispositivo aveva nella 3.1. La 3.1 tiene i suoi dati sul dispositivo: li manda l'app.

-- Che cosa si è già copiato, con il numero che aveva nella 3.1. Ripetere la copia non crea doppioni e non fa tornare
-- ciò che intanto si è consumato. Due telefoni collegati tra loro nella 3.1 hanno gli stessi numeri: vedi accetta_invito.
create table privato.copiato31 (
  frigorifero uuid not null references public.frigorifero on delete cascade,
  tipo text not null check (tipo in ('articolo', 'spesa', 'movimento')),
  vecchio text not null check (length(vecchio) between 1 and 40),
  nuovo uuid not null,
  primary key (frigorifero, tipo, vecchio)
);
alter table privato.copiato31 enable row level security;
revoke all on privato.copiato31 from public, anon, authenticated;

-- Tutto o niente. I limiti dei campi li controllano le tabelle; il movimento è una copia, quindi si controlla qui.
create function public.copia_31(p_articoli jsonb, p_spesa jsonb, p_movimenti jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare f uuid := privato.frigo_fermo(); a int; s int; m int;
begin
  if jsonb_typeof(p_articoli) is distinct from 'array' or jsonb_typeof(p_spesa) is distinct from 'array' or jsonb_typeof(p_movimenti) is distinct from 'array'
    or exists (select 1 from jsonb_to_recordset(p_movimenti) as x(nome text, categoria text, quando date)
      where (x.nome ~ '\S' and x.nome !~ '[[:cntrl:]]' and length(x.nome) <= 120 and x.categoria ~ '^[a-z]{1,30}$'
        and x.quando between '2000-01-01' and current_date + 1) is not true) then
    raise sqlstate 'PT400' using message = 'richiesta_non_valida';
  end if;

  with nuovi as (
    insert into privato.copiato31 select f, 'articolo', x.id, gen_random_uuid() from jsonb_to_recordset(p_articoli) as x(id text)
    on conflict do nothing returning vecchio, nuovo)
  insert into public.articolo (id, frigorifero, codice, nome, marca, categoria, quantita, posto, scadenza, stimata, creato_il)
    select n.nuovo, f, x.codice, x.nome, x.marca, x.categoria, x.quantita, x.posto, x.scadenza, x.stimata, least(now(), coalesce(x.aggiunto, now()))
    from nuovi n join jsonb_to_recordset(p_articoli) as x(id text, codice text, nome text, marca text, categoria text, quantita int, posto text, scadenza date, stimata boolean, aggiunto timestamptz)
      on x.id = n.vecchio;
  get diagnostics a = row_count;

  -- L'app mostra prima le voci più nuove: un istante di differenza conserva l'ordine in cui arrivano.
  with nuovi as (
    insert into privato.copiato31 select f, 'spesa', x.id, gen_random_uuid() from jsonb_to_recordset(p_spesa) as x(id text)
    on conflict do nothing returning vecchio, nuovo)
  insert into public.spesa (id, frigorifero, nome, categoria, comprata, creata_il)
    select n.nuovo, f, x.nome, x.categoria, x.comprata, now() - x.posto * interval '1 millisecond'
    from nuovi n join rows from (jsonb_to_recordset(p_spesa) as (id text, nome text, categoria text, comprata boolean)) with ordinality as x(id, nome, categoria, comprata, posto)
      on x.id = n.vecchio
    where not exists (select 1 from public.spesa v where v.frigorifero = f and lower(v.nome) = lower(x.nome) and (x.comprata or not v.comprata));
  get diagnostics s = row_count;

  with nuovi as (
    insert into privato.copiato31 select f, 'movimento', x.id, gen_random_uuid() from jsonb_to_recordset(p_movimenti) as x(id text)
    on conflict do nothing returning vecchio, nuovo)
  insert into public.movimento (id, frigorifero, esito, quantita, quando, articolo)
    select n.nuovo, f, x.esito, 1, x.quando, jsonb_build_object('id', n.nuovo, 'codice', null, 'nome', x.nome, 'marca', '', 'descrizione', '', 'categoria', x.categoria,
      'icona', null, 'formato', '', 'quantita', 1, 'posto', 'frigo', 'scadenza', x.quando, 'stimata', true, 'versione', 1, 'creato_da', auth.uid(), 'creato_il', x.quando)
    from nuovi n join jsonb_to_recordset(p_movimenti) as x(id text, nome text, categoria text, esito text, quando date) on x.id = n.vecchio;
  get diagnostics m = row_count;
  delete from public.movimento where id in (select id from public.movimento where frigorifero = f order by quando desc, id offset 5000);

  -- Copiando e togliendo di continuo si riempirebbe il database.
  if (select count(*) from privato.copiato31 where frigorifero = f) > 10000 then raise sqlstate 'PT409' using message = 'frigo_pieno'; end if;
  return json_build_object('prodotti', a, 'spesa', s, 'movimenti', m);
end $$;

revoke all on function public.copia_31(jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.copia_31(jsonb, jsonb, jsonb) to authenticated;

-- Come nella migrazione 2, più i doppioni della 3.1. I permessi restano quelli già dati.
create or replace function public.accetta_invito(p_codice text, p_porta boolean) returns json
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
    -- Due telefoni collegati tra loro nella 3.1 possono averne copiato gli stessi prodotti, ognuno nel suo frigo: ne resta uno.
    delete from public.articolo a using privato.copiato31 mio, privato.copiato31 suo
      where a.id = mio.nuovo and mio.frigorifero = m.frigorifero and suo.frigorifero = r.frigorifero and suo.tipo = mio.tipo and suo.vecchio = mio.vecchio;
    delete from public.spesa a using privato.copiato31 mio, privato.copiato31 suo
      where a.id = mio.nuovo and mio.frigorifero = m.frigorifero and suo.frigorifero = r.frigorifero and suo.tipo = mio.tipo and suo.vecchio = mio.vecchio;
    delete from public.movimento a using privato.copiato31 mio, privato.copiato31 suo
      where a.id = mio.nuovo and mio.frigorifero = m.frigorifero and suo.frigorifero = r.frigorifero and suo.tipo = mio.tipo and suo.vecchio = mio.vecchio;
    insert into privato.copiato31 select r.frigorifero, tipo, vecchio, nuovo from privato.copiato31 where frigorifero = m.frigorifero on conflict do nothing;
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
