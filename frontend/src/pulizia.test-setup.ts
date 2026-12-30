import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

// jsdom conosce <dialog> ma non sa aprirlo: qui basta ciò che usa Finestra, compreso il ritorno del fuoco.
const prima = new WeakMap<HTMLDialogElement, Element | null>()
if (!('showModal' in HTMLDialogElement.prototype)) {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) { prima.set(this, document.activeElement); this.open = true },
    close(this: HTMLDialogElement) { this.open = false; const e = prima.get(this); if (e instanceof HTMLElement) e.focus() },
  })
}
