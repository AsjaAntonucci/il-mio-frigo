/**
 * Safari non dà il fuoco a un pulsante toccato, gli altri browser sì. Senza, chiudendo una finestra non si saprebbe
 * dove tornare, e chi usa il lettore di schermo ricomincerebbe dall'alto.
 */
export function fuocoAlTocco() {
  document.addEventListener('click', (e) => {
    const toccato = e.target instanceof Element ? e.target.closest('button') : null
    if (toccato && !toccato.contains(document.activeElement)) toccato.focus({ preventScroll: true })
  }, true)
}
