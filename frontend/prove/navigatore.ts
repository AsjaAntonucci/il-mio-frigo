// Queste prove girano in Node: del browser i moduli dei dati chiedono solo se c'è rete, quando torna, e di cancellare la copia.
Object.assign(globalThis, { window: new EventTarget(), localStorage: Object.create({ getItem: () => null, setItem: () => undefined, removeItem: () => undefined }) as object })
Object.defineProperty(navigator, 'onLine', { value: true })
