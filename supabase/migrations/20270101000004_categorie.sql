-- Categorie create da chi usa l'app, una lista per frigo, e il conto degli sprechi.
-- Le 392 comuni stanno nell'app (frontend/src/dominio/elenco-categorie.ts). Un prodotto può avere una categoria che
-- qui non c'è più: l'app la mostra come "Altro".

create table public.categoria (
  frigorifero uuid not null default privato.mio_frigorifero() references public.frigorifero on delete cascade,
  chiave text not null check (chiave ~ '^mia[a-z]{12}$'),
  nome text not null check (nome ~ '\S' and nome !~ '[[:cntrl:]]' and length(nome) <= 40 and nome = btrim(nome)),
  icona text not null check (icona ~ '^[a-z]{1,30}$' and icona !~ '^mia[a-z]{12}$'), -- di una categoria comune
  posto text not null check (posto in ('frigo', 'freezer', 'dispensa')),
  giorni int not null check (giorni between 1 and 3650),
  creata_il timestamptz not null default now(),
  primary key (frigorifero, chiave)
);
create unique index categoria_nome on public.categoria (frigorifero, lower(nome));
create trigger tetto after insert on public.categoria referencing new table as nuovi
  for each statement execute function privato.controlla_tetto('200');

alter table public.categoria enable row level security;
revoke all on public.categoria from public, anon, authenticated;
-- Per eliminare c'è la funzione: deve pensare anche ai prodotti.
grant select, insert (frigorifero, chiave, nome, icona, posto, giorni), update (nome) on public.categoria to authenticated;
create policy tutto on public.categoria for all to authenticated
  using (frigorifero = (select privato.mio_frigorifero())) with check (frigorifero = (select privato.mio_frigorifero()));

create function public.elimina_categoria(p_chiave text) returns json
language plpgsql security definer set search_path = '' as $$
declare f uuid := privato.frigo_fermo(); n int;
begin
  delete from public.categoria where frigorifero = f and chiave = p_chiave;
  if not found then return json_build_object('prodotti', 0); end if;
  update public.articolo set categoria = 'altro' where frigorifero = f and categoria = p_chiave;
  get diagnostics n = row_count;
  update public.spesa set categoria = 'altro' where frigorifero = f and categoria = p_chiave;
  return json_build_object('prodotti', n);
end $$;

-- Ultimi mesi, quello in corso compreso. Le regole di "movimento" lasciano vedere solo il proprio frigo.
create function public.sprechi(p_mesi int) returns table (mese text, esito text, categoria text, quantita bigint)
language sql stable set search_path = '' as $$
  select to_char(m.quando, 'YYYY-MM'), m.esito, coalesce(m.articolo->>'categoria', 'altro'), sum(m.quantita)
  from public.movimento m
  where m.quando >= date_trunc('month', current_date) - make_interval(months => least(greatest(coalesce(p_mesi, 1), 1), 12) - 1)
  group by 1, 2, 3
$$;

revoke all on function public.elimina_categoria(text), public.sprechi(int) from public, anon, authenticated;
grant execute on function public.elimina_categoria(text), public.sprechi(int) to authenticated;
