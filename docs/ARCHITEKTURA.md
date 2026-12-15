# Sonic Flow: architektura aplikacji 0.3

## Przepływ

```
palec / mysz ─ Gesture Engine ─┐
looper ────────────────────────┤
odtwarzana sesja ──────────────┼─► SonicCore.input(gest) ─► Mapping Engine ─┬─► Audio Engine ─► Effects Engine ─► głośnik
tryb Auto ─────────────────────┘                                            └─► Visual Engine ◄─ poziomy pasm (FFT)
```

Gest to `{type, id, x, y, speed, swirl, press, src, prog}`. Ponieważ wszystkie źródła używają tego samego wejścia, pętla i nagranie odtwarzają dźwięk razem z obrazem.

## Moduły

| Moduł | Plik | Rola |
|---|---|---|
| Audio Engine | `src/engine/audio.ts` | Polifonia do 18 głosów. Każda ścieżka ma własny kanał z LFO, vibratem i poziomem. Głos: 3 oscylatory, szum strojony do nuty, FM, filtr, ADSR. |
| Effects Engine | `src/engine/effects.ts` | HP, LP, przester, chorus, delay ping-pong w tempie, echo taśmowe, pogłos splotowy, tremolo, limiter. |
| Visual Engine | `src/engine/visual.ts`, `shaders.ts` | Symulacja płynu, równanie falowe, cząsteczki na GPU, bloom, style presetów. |
| Gesture Engine | `src/engine/gestures.ts` | Wielodotyk, prędkość, kręcenie kółek, nacisk, podtrzymanie nut. |
| Mapping Engine | `src/engine/mapping.ts` | Pozycja i gest na parametry. Skale, przyciąganie do nut. Czysta matematyka. |
| Preset Manager | `src/engine/presets.ts` | 8 trybów, 13 presetów, własne presety. |
| Studio | `src/engine/recording/` | Audio, Visual i Gesture Recorder, sesje wielościeżkowe, odtwarzacz, render, eksport. Opis: `NAGRYWANIE.md`. |
| Looper | `src/engine/looper.ts` | Pętla na żywo z warstwami. W nagraniu każda warstwa jest osobną ścieżką. |
| Settings Manager | `src/engine/settings.ts` | Stan aplikacji, zdarzenia zmian, wymienny magazyn danych. |
| UI Controller | `src/ui/controller.ts` | Stan aplikacji i akcje. Komponenty React w `src/ui/*.tsx` tylko go rysują. |
| Most do Androida | `src/platform/native.ts`, `native/android/java/` | Zapis plików, udostępnianie, blokada wygaszania, dane o torze audio. |
| SonicCore | `src/engine/core.ts` | Szyna gestów łącząca moduły. |
| Transport, Auto Player | `src/engine/transport.ts`, `auto.ts` | Zegar BPM oparty na zegarze audio. Samogrająca muzyka. |

## Zasady

1. Każde źródło gestów przechodzi przez `SonicCore.input()`. Nie wywołuj głosów ani obrazu bezpośrednio.
2. Silnik (`src/engine`) nie importuje Reacta ani Capacitora. `mapping.ts`, `presets.ts`, `transport.ts` i `recording/model.ts` nie używają też DOM ani Web Audio.
3. Zmiany parametrów audio idą przez `setTargetAtTime`. Bezpośredni zapis do `.value` grającego głosu powoduje trzaski.
4. Nowy parametr dodaj do typu w `types.ts`, do `BASE` w `presets.ts` i do listy suwaków w `src/ui/params.ts`.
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

- `MainActivity` ukrywa paski systemowe, rysuje pod wycięciem ekranu, wybiera najwyższe odświeżanie i przekazuje przycisk „wstecz” do aplikacji.
- `SonicNativePlugin` zapisuje pliki porcjami przez MediaStore. Nie wymaga żadnych uprawnień do pamięci.
- Grafika i dźwięk działają w Android System WebView z akceleracją sprzętową. Kontekst audio prosi o najniższe opóźnienie, a zakładka Telefon pokazuje wartość zgłaszaną przez system.
- Szablon Capacitora zawiera uprawnienie INTERNET. Aplikacja z niego nie korzysta: wszystkie pliki, także kroje pisma, są w APK.
