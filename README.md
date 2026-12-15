<p align="center"><img src="docs/img/fluxora.webp" alt="FLUXORA" width="320"></p>
<h1 align="center">FLUXORA</h1>
<p align="center">Zamień telefon w instrument. Dotknij ekranu, a pod palcami popłyną dźwięk i kolory.</p>
<p align="center"><a href="../../releases/latest"><b>Pobierz APK</b></a> · <a href="docs/INSTRUKCJA.md">Instrukcja</a> · <a href="CHANGELOG.md">Lista zmian</a></p>

<p align="center">
  <img src="docs/img/start.webp" alt="Ekran startowy" width="220">
  <img src="docs/img/granie.webp" alt="Gra trzema palcami" width="220">
  <img src="docs/img/kreator.webp" alt="Kreator brzmienia" width="220">
  <br><sub>Zrzuty z wersji 0.8.1</sub>
</p>

## Co potrafi

- **Grasz na całym ekranie.** Przesuwasz palec w bok i zmieniasz wysokość dźwięku, a w górę barwę albo głośność. Kilkoma palcami zagrasz akord.
- **140 instrumentów i 30 gotowych zestawów**, do 4 warstw jednocześnie, 9 trybów gry i 14 skal.
- **Własne brzmienie w sześciu krokach.** Każdą zmianę od razu słychać.
- **Własne sample** z pliku albo nagrane mikrofonem.
- **Pętle i nagrywanie.** Dogrywasz kolejne warstwy i zapisujesz całość jako WAV albo film.
- **Obraz, który żyje muzyką.** Kolory płyną, falują i rozpryskują się w rytm tego, co grasz.
- **Pomoc pod ręką.** Dotknij ⓘ przy dowolnej funkcji, a dowiesz się, do czego służy.

## Instalacja

1. Otwórz [najnowsze wydanie](../../releases/latest) na telefonie i dotknij pliku `.apk`. Przy prywatnym repozytorium musisz być zalogowany.
2. Otwórz pobrany plik i zgódź się na instalowanie aplikacji z przeglądarki.
3. Play Protect może ostrzec, że nie zna twórcy, bo aplikacja nie pochodzi ze sklepu.

Wymagania: Android 8.0 lub nowszy i aktualny składnik Android System WebView. Nowszy APK instaluje się jako aktualizacja i zachowuje nagrania.

To wersja testowa. Opóźnienie dźwięku, płynność i nagrzewanie trzeba jeszcze sprawdzić na telefonach.

## Prywatność

Aplikacja działa offline i nie wysyła żadnych danych. Mikrofonu używa tylko wtedy, gdy nagrywasz własny sampel.

## Dla programisty

React, TypeScript, Vite, Capacitor. Dźwięk: Web Audio. Obraz: WebGL2. Część natywna: Java. Każda zmiana na gałęzi `main` buduje APK w GitHub Actions i publikuje go w zakładce Releases.

```
npm install
npm run dev          # wersja w przeglądarce
npm test             # testy logiki
npm run typecheck    # kontrola typów
npm run android:apk  # APK, wymaga JDK 21 i Android SDK
```

Folder `android/` powstaje z szablonu Capacitora przy każdej kompilacji. Własny kod natywny, ikona i style są w `native/android/`. Identyfikator `pl.karlbyte.sonicflow` pochodzi od dawnej nazwy Sonic Flow i zostaje, żeby aktualizacje zachowały dane.

- [Budowanie APK z telefonu](docs/INSTALACJA.md)
- [Architektura](docs/ARCHITEKTURA.md)
- [System nagrywania](docs/NAGRYWANIE.md)
- [Stan i plan rozwoju](docs/PLAN.md)

<p align="center"><br><img src="docs/img/karlbyte.svg" alt="karlbyte" width="240"><br>Producent: karlbyte</p>
