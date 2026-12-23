# Granie dłonią (beta)

## Przepływ

```
przedni aparat ─► HandLink (najnowsza klatka) ─► worker: Exposure ─► MediaPipe Hand Landmarker
                                                                              │ 21 punktów na dłoń
      FluxoraCore.input(gest) ◄─ AirHands ◄─ HandTracker, One Euro ◄──────────┘
```

| Plik w `src/hand/` | Rola |
|---|---|
| `track.ts` | Numery dłoni między klatkami, otwarcie dłoni, położenie, odsiewanie pomyłek. Czysta matematyka |
| `light.ts` | Rozjaśnianie ciemnego obrazu |
| `engine.ts` | Dłoń na gesty: jedna nuta od otwarcia do zamknięcia |
| `worker.ts`, `protocol.ts` | Wątek z modelem i umowa z nim |
| `link.ts` | Aparat, wątek, ustawienia, tło |

## Decyzje

- **Osobny wątek.** Model nie zatrzymuje dźwięku ani symulacji cieczy. Gdy nie nadąża, liczy zawsze najnowszą klatkę, a starsze przepadają.
- **Otwarcie z kątów w trzech wymiarach.** Długość palca na obrazie zmienia się z pochyleniem dłoni, kąty w stawach nie.
- **Dwa progi i dwie klatki** na otwarcie i zamknięcie, więc jedna błędna klatka nie urywa ani nie zaczyna nuty.
- **Jasność liczona na dłoni.** Telefon patrzy w sufit, więc średnia klatki z lampą nic nie mówi o dłoni. Bez dłoni próby idą po kolei: bez zmian, jaśniej, jeszcze jaśniej. Zbyt mocne rozjaśnienie dobrze oświetlonej dłoni też ją ukrywa.
- **MediaPipe 0.10.35, nie nowszy.** Pakiet 1.3.0 wysyła do Google statystyki użycia i wymaga na to zgody użytkownika, a FLUXORA nie wysyła żadnych danych. Przed aktualizacją sprawdź rozdział „Privacy Notice” w README pakietu.
- **Brak klatek przez 0,4 s wycisza.** Nuta nie może zawisnąć, gdy aparat stanie.
- **W tle aparat jest wyłączony**, a po powrocie włącza się sam.

## Pomiary w przeglądarce

Trzy klatki po dwie dłonie, dłonie znalezione i średnia pewność modelu:

| Jasność obrazu | Bez rozjaśniania | Po rozjaśnieniu ×3 |
|---|---|---|
| 25% | 6 z 6, 0,81 | 6 z 6, 0,96 |
| 16% | 6 z 6, 0,66 | 6 z 6, 0,92 |
| 8% | 0 z 6 | 6 z 6, 0,85 |

## Procedura na telefonie (niewykonana)

1. Zgoda na aparat: „Zezwól”, potem osobno „Nie zezwalaj” i komunikat w panelu.
2. Panel pokazuje co najmniej 20 klatek na sekundę. Zapisz model telefonu i liczbę ms.
3. Punkt idzie za dłonią w tę samą stronę i dochodzi do czterech brzegów.
4. Pięść wycisza, otwarcie gra od nowa. Powtórz z dłonią pochyloną.
5. Dwie dłonie grają naraz i nie zamieniają się kolorami, gdy się zbliżą.
6. Lampa prosto nad telefonem, potem przyciemniony pokój.
7. Pętla i nagranie sesji odtwarzają obie dłonie.
8. Schowanie aplikacji gasi aparat, powrót go włącza.
9. 10 minut grania: zacięcia dźwięku i nagrzewanie.
