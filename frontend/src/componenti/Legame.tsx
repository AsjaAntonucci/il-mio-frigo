import type { ReactNode } from 'react'

/** Un'azione secondaria dentro il testo. Per quelle della schermata c'è <Bottone>. */
export const Legame = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button type="button" className="legame" onClick={onClick}>{children}</button>
