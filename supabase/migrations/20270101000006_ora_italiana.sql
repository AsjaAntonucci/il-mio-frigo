-- Il server segna l'ora di Greenwich: da mezzanotte all'una, alle due d'estate, per lui è ancora ieri.
-- Ciò che si consuma o si butta va invece nel giorno italiano. I movimenti già scritti restano come sono.
alter table public.movimento alter column quando set default (now() at time zone 'Europe/Rome')::date;

create or replace function public.sprechi(p_mesi int) returns table (mese text, esito text, categoria text, quantita bigint)
language sql stable set search_path = '' as $$
  select to_char(m.quando, 'YYYY-MM'), m.esito, coalesce(m.articolo->>'categoria', 'altro'), sum(m.quantita)
  from public.movimento m
  where m.quando >= date_trunc('month', now() at time zone 'Europe/Rome') - make_interval(months => least(greatest(coalesce(p_mesi, 1), 1), 12) - 1)
  group by 1, 2, 3
$$;
