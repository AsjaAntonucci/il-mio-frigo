-- Annulla r15-limite-creazione.sql: rimette frigo_crea com'era in schema.sql e toglie ciò che la migrazione ha aggiunto.
-- I frighi esistenti restano. Quelli mai usati e già puliti non tornano (erano vuoti).
begin;

create or replace function public.frigo_crea(p_token text, p_nome text) returns json
language plpgsql security definer set search_path = '' as $$
declare c uuid; d uuid;
begin
  if length(p_token) < 40 then raise exception 'token non valido'; end if;
  if (select count(*) from frigo.casa) >= 200 then raise exception 'limite raggiunto'; end if;
  insert into frigo.casa default values returning id into c;
  insert into frigo.dispositivo (casa, token_hash, nome) values (c, frigo.impronta(p_token), left(p_nome, 40)) returning id into d;
  return json_build_object('dispositivo', d);
end $$;
drop function if exists frigo.rete();
drop table if exists frigo.creazioni;

commit;
