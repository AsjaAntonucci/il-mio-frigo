-- Il mio frigo 4.0: tabelle e permessi. Non tocca lo schema "frigo" né le funzioni frigo_* della 3.1.
-- Regola generale: tutto negato, poi si concede il minimo. Le colonne che nessuno può scrivere (autore, date,
-- versione, frigo) non hanno permesso di scrittura: le riempie il database.

create schema privato;
revoke all on schema privato from public, anon, authenticated;

create table public.profilo (
  utente uuid primary key references auth.users on delete cascade,
  nome text not null check (nome ~ '\S' and nome !~ '[[:cntrl:]]' and length(nome) <= 40)
);
create table public.frigorifero (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (nome ~ '\S' and nome !~ '[[:cntrl:]]' and length(nome) <= 40),
  creato_il timestamptz not null default now()
);
-- La chiave è l'utente: un account sta in un solo frigo alla volta.
create table public.membro (
  utente uuid primary key references auth.users on delete cascade,
  frigorifero uuid not null references public.frigorifero on delete cascade,
  ruolo text not null check (ruolo in ('proprietario', 'membro')),
  dal timestamptz not null default now()
);
create index on public.membro (frigorifero);
create unique index un_solo_proprietario on public.membro (frigorifero) where ruolo = 'proprietario';

-- Il frigo di chi sta chiamando. Le regole la usano senza che nessuno possa raggiungere lo schema privato.
create function privato.mio_frigorifero() returns uuid
language sql stable security definer set search_path = ''
as $$ select frigorifero from public.membro where utente = (select auth.uid()) $$;

-- Limiti uguali a frontend/src/dominio/articolo.ts. La categoria è libera nella forma: un'app più aggiornata può
-- portarne una nuova e quelle vecchie la mostrano come "Altro".
create table public.articolo (
  id uuid primary key,
  frigorifero uuid not null default privato.mio_frigorifero() references public.frigorifero on delete cascade,
  codice text check (codice ~ '^(\d{8}|\d{13})$'),
  nome text not null check (nome ~ '\S' and nome !~ '[[:cntrl:]]' and length(nome) <= 120),
  marca text not null default '' check (marca !~ '[[:cntrl:]]' and length(marca) <= 80),
  descrizione text not null default '' check (descrizione !~ '[[:cntrl:]]' and length(descrizione) <= 160),
  categoria text not null check (categoria ~ '^[a-z]{1,30}$'),
  icona text check (icona ~ '^[a-z]{1,30}$'),
  formato text not null default '' check (formato !~ '[[:cntrl:]]' and length(formato) <= 40),
  quantita int not null check (quantita between 1 and 99),
  posto text not null check (posto in ('frigo', 'freezer', 'dispensa')),
  scadenza date not null check (scadenza between '2000-01-01' and '2100-12-31'),
  stimata boolean not null,
  versione int not null default 1,
  creato_da uuid default auth.uid() references auth.users on delete set null,
  creato_il timestamptz not null default now(),
  modificato_da uuid references auth.users on delete set null
);
create index on public.articolo (frigorifero, scadenza);
create index on public.articolo (creato_da);
create index on public.articolo (modificato_da);

-- Consumato o buttato. "articolo" è la copia del prodotto in quel momento: serve per annullare e per gli sprechi.
create table public.movimento (
  id uuid primary key,
  frigorifero uuid not null references public.frigorifero on delete cascade,
  esito text not null check (esito in ('consumato', 'buttato')),
  quantita int not null check (quantita between 1 and 99),
  quando date not null default current_date,
  articolo jsonb not null,
  creato_da uuid default auth.uid() references auth.users on delete set null
);
create index on public.movimento (frigorifero, quando);
create index on public.movimento (creato_da);

create table public.spesa (
  id uuid primary key,
  frigorifero uuid not null default privato.mio_frigorifero() references public.frigorifero on delete cascade,
  nome text not null check (nome ~ '\S' and nome !~ '[[:cntrl:]]' and length(nome) <= 80),
  categoria text check (categoria ~ '^[a-z]{1,30}$'),
  comprata boolean not null default false,
  creata_il timestamptz not null default now()
);
create index on public.spesa (frigorifero);

-- Prodotti già cercati per codice, uguali per tutti. Li scrive solo il server.
create table public.catalogo (
  codice text primary key check (codice ~ '^(\d{8}|\d{13})$'),
  trovato boolean not null,
  nome text not null default '' check (length(nome) <= 120),
  marca text not null default '' check (length(marca) <= 80),
  categoria text check (categoria ~ '^[a-z]{1,30}$'),
  formato text not null default '' check (length(formato) <= 40),
  fonte text not null default '' check (length(fonte) <= 40),
  controllato_il timestamptz not null default now()
);

create table privato.invito (
  impronta text primary key,
  frigorifero uuid not null references public.frigorifero on delete cascade,
  creato_da uuid not null references auth.users on delete cascade,
  creato_il timestamptz not null default now(),
  scade timestamptz not null,
  usato_il timestamptz
);
create index on privato.invito (frigorifero);
create index on privato.invito (creato_da);

-- Richieste al server per persona e per minuto.
create table privato.richieste (
  utente uuid not null references auth.users on delete cascade,
  minuto timestamptz not null,
  quante int not null default 1,
  primary key (utente, minuto)
);

create function privato.nuova_versione() returns trigger
language plpgsql set search_path = ''
as $$ begin new.versione := old.versione + 1; return new; end $$;
-- Versione e autore solo se cambia un dato del prodotto: quando si elimina un account il database toglie il suo nome
-- da qui, e non è una modifica (chi ha la scheda aperta non deve ricevere un conflitto).
create trigger versione before update of codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata
  on public.articolo for each row execute function privato.nuova_versione();

create function privato.chi_modifica() returns trigger
language plpgsql set search_path = ''
as $$ begin new.modificato_da := auth.uid(); return new; end $$;
create trigger chi_modifica before update of codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata
  on public.articolo for each row execute function privato.chi_modifica();

-- Tetto per frigo. Si controlla dopo l'inserimento, un'aggiunta alla volta per frigo: il blocco sulla riga del
-- frigo fa aspettare le richieste contemporanee, che poi contano anche i prodotti appena salvati dalle altre.
create function privato.controlla_tetto() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f uuid; n int;
begin
  for f in select distinct frigorifero from nuovi order by 1 loop
    perform 1 from public.frigorifero where id = f for no key update;
    execute format('select count(*) from public.%I where frigorifero = $1', tg_table_name) into n using f;
    if n > tg_argv[0]::int then raise sqlstate 'PT409' using message = 'frigo_pieno'; end if;
  end loop;
  return null;
end $$;
create trigger tetto after insert on public.articolo referencing new table as nuovi
  for each statement execute function privato.controlla_tetto('1000');
create trigger tetto after insert on public.spesa referencing new table as nuovi
  for each statement execute function privato.controlla_tetto('300');

-- Permessi ---------------------------------------------------------------------------------------------------
alter table public.profilo enable row level security;
alter table public.frigorifero enable row level security;
alter table public.membro enable row level security;
alter table public.articolo enable row level security;
alter table public.movimento enable row level security;
alter table public.spesa enable row level security;
alter table public.catalogo enable row level security;
alter table privato.invito enable row level security;
alter table privato.richieste enable row level security;

revoke all on public.profilo, public.frigorifero, public.membro, public.articolo, public.movimento, public.spesa, public.catalogo
  from public, anon, authenticated;
revoke all on function privato.mio_frigorifero(), privato.nuova_versione(), privato.chi_modifica(), privato.controlla_tetto() from public, anon, authenticated;
grant execute on function privato.mio_frigorifero() to authenticated;

grant select on public.profilo, public.frigorifero, public.membro, public.articolo, public.movimento, public.spesa, public.catalogo to authenticated;
grant update (nome) on public.profilo, public.frigorifero to authenticated;
grant insert (id, frigorifero, codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata),
  update (codice, nome, marca, descrizione, categoria, icona, formato, quantita, posto, scadenza, stimata), delete on public.articolo to authenticated;
grant insert (id, frigorifero, nome, categoria, comprata), update (nome, categoria, comprata), delete on public.spesa to authenticated;
grant select, insert, update on public.catalogo to service_role;

create policy leggi on public.membro for select to authenticated using (frigorifero = (select privato.mio_frigorifero()));
-- "membro" qui mostra solo le righe del proprio frigo, per la regola sopra.
create policy leggi on public.profilo for select to authenticated using (utente in (select m.utente from public.membro m));
create policy modifica on public.profilo for update to authenticated using (utente = (select auth.uid())) with check (utente = (select auth.uid()));
create policy leggi on public.frigorifero for select to authenticated using (id = (select privato.mio_frigorifero()));
create policy modifica on public.frigorifero for update to authenticated
  using (id in (select m.frigorifero from public.membro m where m.utente = (select auth.uid()) and m.ruolo = 'proprietario'));
create policy tutto on public.articolo for all to authenticated
  using (frigorifero = (select privato.mio_frigorifero())) with check (frigorifero = (select privato.mio_frigorifero()));
create policy tutto on public.spesa for all to authenticated
  using (frigorifero = (select privato.mio_frigorifero())) with check (frigorifero = (select privato.mio_frigorifero()));
create policy leggi on public.movimento for select to authenticated using (frigorifero = (select privato.mio_frigorifero()));
create policy leggi on public.catalogo for select to authenticated using (true);
