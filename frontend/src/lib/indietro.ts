import type { NavigateFunction } from 'react-router'

/** Indietro, così la cronologia non cresce. Se si è arrivati da fuori un indietro non c'è: si va a "altrimenti". */
export function indietroO(vai: NavigateFunction, altrimenti: string | { pathname: string; search: string }) {
  void ((window.history.state as { idx?: number } | null)?.idx ? vai(-1) : vai(altrimenti, { replace: true }))
}
