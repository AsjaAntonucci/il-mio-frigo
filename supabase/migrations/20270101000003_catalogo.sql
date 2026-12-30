-- Ricerca per codice a barre: dove va il prodotto, e quante richieste può fare una persona in un minuto.

-- Surgelato o no lo dicono le categorie dell'archivio, che qui non si conservano: si conserva la conclusione.
alter table public.catalogo add column posto text check (posto in ('frigo', 'freezer', 'dispensa'));

-- Vero finché si resta entro il massimo. La chiama solo il server: chi usa l'app non può azzerare il proprio conto.
create function public.conta_richiesta(p_utente uuid, p_massimo int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from privato.richieste where utente = p_utente and minuto < now() - interval '1 hour';
  insert into privato.richieste as r (utente, minuto) values (p_utente, date_trunc('minute', now()))
    on conflict (utente, minuto) do update set quante = r.quante + 1 returning quante into n;
  return n <= p_massimo;
end $$;
revoke all on function public.conta_richiesta(uuid, int) from public, anon, authenticated;
grant execute on function public.conta_richiesta(uuid, int) to service_role;
