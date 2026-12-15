# Sonic Flow

Dotykowy instrument XY: palce grają syntezą na żywo i malują symulację płynu. Aplikacja na Androida. Producent: karlbyte.

- Identyfikator: `pl.karlbyte.sonicflow`. Wymaga Androida 8.0 lub nowszego i aktualnego składnika Android System WebView.
- React, TypeScript, Vite, Capacitor. Dźwięk: Web Audio. Obraz: WebGL2. Część natywna: Java.
- Działa całkowicie offline. Nie wysyła żadnych danych i nie używa mikrofonu.

**Wdrożenie z telefonu, bez komputera: [docs/INSTALACJA.md](docs/INSTALACJA.md).**

Każda zmiana na gałęzi `main` automatycznie buduje testowy APK w GitHub Actions. Gotowy plik jest w zakładce Releases.

## Praca na komputerze (opcjonalnie)

```
npm install
npm run dev          # wersja w przeglądarce
npm test             # testy logiki
npm run typecheck    # kontrola typów
npm run android:apk  # APK, wymaga JDK 21 i Android SDK
```

Folder `android/` powstaje z szablonu Capacitora przy każdej kompilacji. Własny kod natywny, ikona i style są w `native/android/`, a nakłada je `scripts/android.mjs`.

## Dokumentacja

- [Instalacja z telefonu](docs/INSTALACJA.md)
- [Architektura](docs/ARCHITEKTURA.md)
- [System nagrywania](docs/NAGRYWANIE.md)
- [Stan i plan rozwoju](docs/PLAN.md)
