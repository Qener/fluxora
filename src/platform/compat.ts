// Uzupełnienia dla starszych wersji Android System WebView (od Chrome 87). Importowane jako pierwsze.
if (!Object.hasOwn)
  Object.defineProperty(Object, 'hasOwn', {
    value: (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k),
    configurable: true,
    writable: true
  });
// W aplikacji kopiujemy tylko zwykłe dane (sesje, zestawy), więc JSON wystarcza.
if (typeof globalThis.structuredClone !== 'function')
  globalThis.structuredClone = (<T>(v: T): T => JSON.parse(JSON.stringify(v))) as typeof structuredClone;
