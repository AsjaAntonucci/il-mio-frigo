-- Chi viene rimosso poteva rientrare con un secondo invito ricevuto prima e non ancora usato, fino a 24 ore.
-- Ora rimuovere una persona annulla gli inviti del frigo non ancora usati. Quelli usati restano: a chi è dentro dicono "sei già dentro".
create or replace function public.rimuovi_membro(p_utente uuid) returns json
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
  delete from privato.invito where frigorifero = m.frigorifero and usato_il is null;
  perform privato.nuovo_frigorifero(p_utente);
  return json_build_object('esito', 'ok');
end $$;
