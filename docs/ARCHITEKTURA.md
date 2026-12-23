# FLUXORA: architektura aplikacji 0.11

## Przepływ

```
palec / mysz ─ Gesture Engine ─┬─► FluxoraCore.play() ─► Zones ─┐
kontrolery ─── Motion Engine ──┘                                 │
aparat ─────── AirHands ───────┐                                 │
looper ────────────────────────┼─────────────────────────────────┘
odtwarzana sesja ──────────────┼─► FluxoraCore.input(gest) ─► Mapping Engine ─┬─► Audio Engine ─► Effects Engine ─► głośnik
tryb Auto ─────────────────────┘                                            └─► Visual Engine ◄─ poziomy pasm (FFT)
```

Gest to `{type, id, x, y, speed, swirl, press, src, prog}`, a z kontrolera także `mod` (zmiany nuty) i `ctl` (strona). Ponieważ wszystkie źródła używają tego samego wejścia, pętla i nagranie odtwarzają dźwięk razem z obrazem.

## Moduły

| Moduł | Plik | Rola |
|---|---|---|
| Audio Engine | `src/engine/audio.ts` | Dziewięć technik syntezy i sample użytkownika, do 4 warstw na nutę. Liczbę głosów ogranicza budżet mocy (oszczędny, normalny, maksymalny). Każda warstwa ścieżki ma własny kanał z LFO, rezonansem korpusu i poziomem. |
| Effects Engine | `src/engine/effects.ts` | HP, LP, przester, chorus, delay ping-pong w tempie, echo taśmowe, pogłos splotowy, tremolo, limiter. |
| Visual Engine | `src/engine/visual.ts`, `shaders.ts` | Symulacja płynu, równanie falowe, cząsteczki na GPU, bloom, style presetów. |
| Gesture Engine | `src/engine/gestures.ts` | Wielodotyk, prędkość, kręcenie kółek, nacisk, podtrzymanie nut. |
| Mapping Engine | `src/engine/mapping.ts` | Pozycja i gest na parametry. Skale, przyciąganie do nut. Czysta matematyka. |
| Biblioteka | `src/engine/library/` | 140 instrumentów, 9 trybów gry, zestawy efektów, motywy obrazu i zestawy łączące je w całość. Cztery wybory są niezależne. |
| Generator | `src/engine/generator.ts` | Losowanie w stylu, blokady, bezpieczne granice, pomiar głośności. |
| Odsłuch | `src/engine/preview.ts` | Krótka fraza renderowana poza głównym silnikiem. |
| Nawigacja | `src/ui/nav.ts`, `NavCenter.tsx`, `TopBar.tsx`, `Dock.tsx` | Mapa modułów i zakładek w jednym miejscu. `controller.show()` zmienia tylko widok: nie dotyka dźwięku, nagrania ani Bluetooth, czego pilnuje test. |
| Moduły | `src/ui/Sounds.tsx`, `Creator.tsx`, `Look.tsx`, `StudioTab.tsx`, `LooperTab.tsx`, `MotionTab.tsx`, `ZonesTab.tsx`, `Settings.tsx` | Po jednym pliku na moduł. Ulubione i ostatnie trzyma `shelf.ts`. |
| Style | `src/styles/` | `tokens.css` ma wszystkie kolory i rozmiary. Zasady: `DESIGN_SYSTEM.md`. |
| Pilot i klawiatura | `src/ui/remote.ts`, `src/styles/tv.css` | Punkt sterowany strzałkami wysyła te same gesty co palec. Poza polem gry strzałki przenoszą zaznaczenie. Opis: `TV.md`. |
| Strefy | `src/engine/zones.ts` | Podział pola gry przed szyną gestów. Przekroczenie granicy zamyka jedną nutę i otwiera następną. |
| Akordy | `src/engine/chords.ts` | Stopnie skali dokładane do nuty, wspólne dla stref i kontrolerów. |
| Podgląd na żywo | `src/engine/audition.ts` | Gra frazę po każdej zmianie przez główny silnik ze źródłem `play`, które nie trafia do nagrań ani loopera. |
| Sample | `src/engine/samples.ts`, `src/ui/SampleEditor.tsx` | Pliki i nagrania z mikrofonu w osobnej bazie IndexedDB. Eksport sesji dołącza użyte sample. |
| Help System | `src/help/` | `content.ts`: opisy według identyfikatorów, `manual.ts`: instrukcja i słownik, `system.ts`: okno i odsłuch A/B. |
| Studio | `src/engine/recording/` | Audio, Visual i Gesture Recorder, sesje wielościeżkowe, odtwarzacz, render, eksport. Opis: `NAGRYWANIE.md`. |
| Ekran startowy | `src/ui/WelcomeScreen.tsx`, `ribbons.ts` | Osobne warstwy: wstęgi (jeden shader), znak, napis SVG, przycisk. Po wejściu znika z drzewa i zwalnia kontekst GPU. Do tego czasu symulacja stoi. |
| Motyw powitalny | `src/engine/welcome-sound.ts` | Krople, powiew i rozkwit akordu we własnym AudioContext, więc poza nagraniem i looperem. Raz na uruchomienie. Zgodę daje `FluxoraNative.audioFocus`. |
| Dobór mocy | `src/engine/device.ts`, `bench.ts` | Pomiar silnika daje poziom 0–3 osobno dla dźwięku i obrazu. Zacięcia, wolne klatki i awarie go obniżają, trzy spokojne uruchomienia podnoszą. |
| Kontrolery ruchu | `src/motion/` | Bluetooth, parser ramek, orientacja, gesty, tryby i przypisania. Opis: `MOTION.md`. |
| Granie dłonią | `src/hand/` | Aparat, model w osobnym wątku, śledzenie i gesty. Opis: `DLON.md`. |
| Wyszukiwarka i suwaki | `src/ui/find.ts`, `src/ui/drag.ts` | Indeks stron, funkcji, parametrów i brzmień. Jedna obsługa przesuwania dla wszystkich suwaków. |
| Looper | `src/engine/looper.ts` | Pętla na żywo z warstwami. `toggle()` włącza i wyłącza, `dub(i?)` dogrywa albo nagrywa od nowa, `cancel()` porzuca bieżące nagranie, `undo()` i `restore()` cofają warstwy, `toSession()` robi z pętli sesję Studia. |
| Settings Manager | `src/engine/settings.ts` | Stan aplikacji, zdarzenia zmian, wymienny magazyn danych. |
| UI Controller | `src/ui/controller.ts` | Stan aplikacji i akcje. Komponenty React w `src/ui/*.tsx` tylko go rysują. |
| Most do Androida | `src/platform/native.ts`, `native/android/java/` | Zapis plików, udostępnianie, blokada wygaszania, dane o torze audio. |
| FluxoraCore | `src/engine/core.ts` | Szyna gestów łącząca moduły. |
| Transport, Auto Player | `src/engine/transport.ts`, `auto.ts` | Zegar BPM oparty na zegarze audio. Samogrająca muzyka. |

## Zasady

1. Każde źródło gestów przechodzi przez `FluxoraCore.input()`. Nie wywołuj głosów ani obrazu bezpośrednio.
2. Silnik (`src/engine`) nie importuje Reacta ani Capacitora. `mapping.ts`, `library/`, `transport.ts` i `recording/model.ts` nie używają też DOM ani Web Audio.
3. Zmiany parametrów audio idą przez `setTargetAtTime`. Bezpośredni zapis do `.value` grającego głosu powoduje trzaski.
4. Nowy parametr dodaj do typu w `types.ts`, do `BASE_*` w `sound.ts`, do rejestru w `src/ui/params.ts` i do opisów w `src/help/content.ts`. Brak opisu to błąd typów i błąd testu, więc kompilacja APK się zatrzyma.
5. To, co zmienia się w każdej klatce (podpisy palców, zegar, głowica), omija renderowanie Reacta: patrz `useFrame`.

## Najważniejsze decyzje

- **Wysokość w centach.** Jedno źródło steruje wszystkimi oscylatorami głosu, więc portamento jest równe muzycznie, a vibrato i LFO po prostu się dodają.
- **Przyciąganie do skali od 0 do 100%.** Theremin ma 0%, Harmonic 100%, a wartości pośrednie dają „magnetyczne” nuty, między którymi nadal można się ślizgać.
- **Looper zapisuje gesty w ćwierćnutach.** Zmiana BPM zmienia tempo pętli bez zmiany wysokości, a każda warstwa pamięta swoje brzmienie i skalę.
- **Fale są symulowane.** Każdy głos drga w równaniu falowym z częstością zależną od nuty, więc kilka palców tworzy prawdziwą interferencję.
- **Echo widać.** Delay i echo wysyłają powtórzone plamy koloru w tym samym czasie, w którym słychać powtórzenie. Pogłos wydłuża życie smug.

## Dźwięk a obraz

| Dźwięk | Obraz |
|---|---|
| Wysokość | Kolor z palety, wielkość smugi, długość fali |
| Głośność | Ilość barwnika, liczba cząsteczek, poświata |
| Filtr i barwa | Jasność koloru |
| Vibrato i kółka | Siła wiru |
| Delay i echo | Powtórzone smugi i fale |
| Pogłos | Czas zanikania, poświata, tłumienie fal |
| Pasma niskie, średnie, wysokie | Tło, wirowość, iskrzenie cząsteczek |

## Android

- Awarię silnika strony przejmuje `MainActivity.restart`. Aplikacja startuje od nowa, a `Device` obniża poziom.
- Odświeżanie 90 i 120 Hz włącza się tylko na najwyższym poziomie mocy.
- `MainActivity` ukrywa paski systemowe, rysuje pod wycięciem ekranu, wybiera najwyższe odświeżanie i przekazuje przycisk „wstecz” do aplikacji.
- `RECORD_AUDIO` służy tylko do nagrywania sampli. Zgodę pokazuje WebView przy pierwszym użyciu.
- `CAMERA` służy tylko do grania dłonią. Zgodę pokazuje WebView przy pierwszym włączeniu, a w tle aparat się wyłącza.
- Nie zmieniaj identyfikatora aplikacji, nazw baz i przedrostka pamięci: zależą od nich dane użytkowników.
- `FluxoraNativePlugin` zapisuje pliki porcjami przez MediaStore. Nie wymaga żadnych uprawnień do pamięci.
- Grafika i dźwięk działają w Android System WebView z akceleracją sprzętową. Kontekst audio prosi o najniższe opóźnienie, a strona **Ustawienia** pokazuje wartość zgłaszaną przez system.
- Szablon Capacitora zawiera uprawnienie INTERNET. Aplikacja z niego nie korzysta: wszystkie pliki, także kroje pisma, są w APK.
