# FLUXORA: system nagrywania

## Trzy niezależne rejestratory

| Moduł | Co zapisuje | Skąd |
|---|---|---|
| Audio Recorder | Bezstratny WAV 16 bit oraz plik skompresowany | Wyjście Effects Engine za limiterem, bez mikrofonu i bez metronomu |
| Visual Recorder | Film z dźwiękiem, bez interfejsu | Płótno WebGL i ten sam sygnał audio |
| Gesture Recorder | Współrzędne, czas, prędkość, skręt, nacisk, parametry syntezatora, zmiany ustawień | Szyna `FluxoraCore.input()` i zdarzenia Settings Managera |

Żaden rejestrator nie wie o pozostałych. Łączy je `Studio` (`studio.ts`), które trzyma wspólną oś czasu opartą na zegarze audio.

**Pauza** zamraża cały silnik: dźwięk, pogłos, obraz i looper. Dlatego wznowienie jest bez szwu we wszystkich trzech zapisach. Schowanie aplikacji w trakcie nagrania też włącza pauzę.

## Przepływ

```
gesty + ustawienia ─► Gesture Recorder ─► sesja (ścieżki, klipy, automatyka) ─┬─► Session Player ─► żywy silnik
                                                                             ├─► Offline Renderer ─► WAV, osobne ścieżki
wyjście efektów ───► Audio Recorder ───► nagranie na żywo                     └─► Player + Visual Recorder ─► film
płótno + dźwięk ───► Visual Recorder ──► film na żywo
```

## Model sesji (`model.ts`)

```
session     id, name, dur, bpm, beat0, meter, progs[], automation[], master, tracks[]
 └ track    id, name, instrument, gain, mute, solo, clips[]
    └ clip  id, start, offset, dur, ev[]
       └ ev [czas, d|m|u, nuta, x, y, prędkość, skręt, nacisk, indeks brzmienia, palec?, zmiany z kontrolera?]
```

- Nagrywane jest **wykonanie**, a nie tylko dźwięk. `track.instrument` podmienia brzmienie całej ścieżki, a gesty i skala zostają bez zmian.
- Dwa ostatnie pola zdarzenia są opcjonalne, więc starsze nagrania działają bez migracji. Ścieżka z kontrolera ma `track.ctl` („L” albo „R”), a jego gesty są w automatyce jako `motion.gesture` i `motion.hit`.
- `track.pan` i `session.loop` są opcjonalne (od 0.11), więc format nadal ma `v: 2`. `loop` trzyma surową pętlę w ćwierćnutach: dzięki niej sesja otwiera się z powrotem w looperze. Uszkodzoną pętlę z pliku aplikacja pomija i wczytuje samą sesję.
- `session.master` podmienia efekty i obraz całej sesji.
- `automation` przechowuje zmiany ustawień w czasie.
- Po edycji plik dźwiękowy powstaje z gestów przez `offline-render.ts`, na tym samym silniku co na żywo.
- `Studio.edit()` zapisuje stan sprzed każdej zmiany, więc wszystko można cofnąć.

## Przyszły edytor wielościeżkowy

Odtwarzacz i render już czytają `clip.start`, `clip.offset` i `clip.dur`, co sprawdza test „przycięty i przesunięty klip”. Operacje edytora to zmiana danych, bez pracy w silniku:

| Operacja | Zmiana w modelu |
|---|---|
| Przesunięcie | `clip.start` |
| Przycięcie | `clip.offset`, `clip.dur` |
| Cięcie | Dwa klipy z tym samym `ev` |
| Kopia | Nowy klip wskazujący to samo `ev` |
| Kwantyzacja | Nowe `ev` wyliczone z `bpm` i `beat0` |

Do dopisania: przeciąganie klipów na osi czasu, powiększanie, edycja pojedynczych nut, rysowanie automatyki, ścieżki z importowanym dźwiękiem (`kind: 'audio'`).

## Zapis w telefonie

`Studio` zwraca gotowy plik jako `{filename, data}`. `src/platform/native.ts` dzieli go na porcje i przekazuje do MediaStore: dźwięk do Muzyki, film do Filmów, reszta do Pobranych.

Zdarzeń w `clip.ev` nigdy nie modyfikuj. Edycja zmienia klip, ścieżkę albo instrument i przechodzi przez `Studio.edit()`. Każda zmiana formatu sesji wymaga nowego numeru `v` i migracji.

## Ograniczenia

- Efekty są wspólne dla sesji. Ścieżka ma własne brzmienie, LFO, poziom i panoramę, ale nie własny pogłos. Osobne tory efektów mają sens w silniku natywnym.
- „Osobne ścieżki” przechodzą przez wspólny limiter osobno, więc ich suma może minimalnie różnić się od całości.
- Render działa w pamięci. Przy sesjach dłuższych niż kilka minut słabszy telefon może go przerwać.
- Dźwięk renderowany z gestów nie jest identyczny co do próbki z nagraniem na żywo: szum i pogłos są losowe.
