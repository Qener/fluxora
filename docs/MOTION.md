# FLUXORA Motion: kontrolery ruchu

## Przepływ

```
TRIKI ─BLE─► FluxoraMotionPlugin (Java, samo radio) ─► DeviceManager ─► FrameParser ─► SampleClock ─► driver.decode
                                                                                                        │
     FluxoraCore.input(gest) ◄─ MotionEngine ◄─ GestureDetector, Orientation (Madgwick) ◄───────────────┘
     FluxoraCore.overlay(efekty) ◄─┘
```

| Plik w `src/motion/` | Rola |
|---|---|
| `ble.ts` | Umowa między menedżerem a radiem. Spełniają ją moduł Androida i symulator |
| `driver.ts` | Opis kontrolera: rozpoznanie, UUID, komendy, ramka. Nowe urządzenie to nowy wpis |
| `imu.ts` | Składanie ramek, resynchronizacja, zegar próbek, statystyki |
| `devices.ts` | Skanowanie, strony, ponowne łączenie, tło, zapis surowych danych |
| `fusion.ts` | Kwaterniony, filtr Madgwicka, offset żyroskopu, środek, kierunek „w prawo” |
| `detect.ts` | Uderzenie, potrząśnięcie, szarpnięcie, obrót, podwójny przycisk |
| `config.ts` | Tryby, aktywacja, przypisania, profile. Same dane |
| `engine.ts` | Wirtualny palec, nuty, harmonia, bębny, nakładka efektów |
| `simulator.ts` | Dwa kontrolery na niby i odtwarzanie zapisu |
| `link.ts` | Połączenie z FLUXORĄ i pamięć ustawień |

## Protokół TRIKI

Źródło: TrikiScope 1.1.0 (kod i dokumentacja). Oprogramowanie kontrolera pozostaje bez zmian.

- Nordic UART `6e400001-…`: zapis `…0002`, powiadomienia `…0003`, dioda `…0004` (bit 0). Bateria: standardowe `2a19`, jeśli kontroler ją podaje.
- Start: `20 10 00 D0 07 68 00 03` (±16 g, ±2000 °/s, 104 Hz). Stop: `20 00 00 00 00 00 00`.
- Ramka: 14 bajtów, `22 00` albo `22 01` (przycisk), potem żyroskop i akcelerometr, int16 little-endian.
- Autor TrikiScope potwierdził na sprzęcie 52 i 104 Hz. 208 Hz jest dostępne z dopiskiem „niesprawdzone”.

## Decyzje

- **X i Y nie dryfują.** Pochodzą z kierunku „w górę” w układzie kontrolera, a nie z kąta Yaw. Obrót liczy sam żyroskop, dlatego wraca do zera w kilka sekund.
- **Standardowe osie w filtrze.** TrikiScope odwraca oś Z żyroskopu na potrzeby rysunku. Tu zostaje bez zmian, bo inaczej fuzja byłaby niespójna przy obrocie przechylonego kontrolera.
- **Kontroler jest okrągły**, więc użytkownik wskazuje „w prawo” jednym ruchem.
- **Brak danych przez 0,35 s wycisza rękę.** Żadna nuta nie zależy od tego, czy przyszło zdarzenie puszczenia przycisku.
- **Efekty z ruchu są nakładką** (`FluxoraCore.overlay`). Nie zmieniają ustawień użytkownika i znikają razem z ruchem.
- **Ponowne łączenie czeka na rozgłaszanie** kontrolera. Uśpiony TRIKI nie odpowiada, więc ślepe próby tylko zajmowałyby radio. Po 90 s szukanie się kończy.
- **„Zawsze włączone”** to stan grania, a nie ustawienie: rozłączenie, zmiana trybu i schowanie aplikacji go kasują, krótka przerwa w danych nie. Dioda kontrolera pokazuje ten stan.
- **Trzy kliknięcia** liczą się, gdy odstępy są krótsze niż 0,42 s, a trzymanie krótsze niż 0,28 s. Skrót działa dopiero po końcu serii, więc cztery i więcej szybkich nut go nie wywoła.
- **W tle** kontrolery dostają komendę stop, a połączenie zostaje.

## Testy

| Rodzaj | Co obejmuje | Stan |
|---|---|---|
| Automatyczne | `tests/motion.test.mjs`: ramki, zegar, orientacja, gesty, 9 trybów, wiszące nuty, łączenie, nagranie | przechodzą |
| Symulowane | Cała aplikacja w Chromium z atrapą modułu Bluetooth i z symulatorem | przechodzą |
| Na sprzęcie | Lista poniżej | **niewykonane** |

### Procedura na telefonie

Przy każdym kroku zapisz wynik. Jeśli coś nie działa: **Diagnostyka → Nagraj dane czujnika** i wyślij plik razem z raportem z **Więcej → System**.

1. **Szukaj** pokazuje pierwszy TRIKI po naciśnięciu jego przycisku.
2. Po połączeniu Diagnostyka pokazuje około 104–110 Hz i zero błędów ramek.
3. **Spoczynek**, **Środek**, **Wskaż prawo**. Leżący kontroler ma żyroskop blisko 0.
4. Air Cursor: punkt dochodzi do czterech brzegów i wraca na środek. Po minucie środek się nie przesunął.
5. Przycisk gra, puszczenie wycisza.
6. Diagnostyka pokazuje każde naciśnięcie. Dioda się zapala i gaśnie. Trzy kliknięcia włączają granie ciągłe, kolejne trzy je wyłączają.
7. Drugi TRIKI łączy się jako prawy.
8. Dual Instrument: obie ręce grają naraz i niezależnie.
9. Do obu kontrolerów dołóż palec na ekranie.
10. W trakcie gry odejdź z jednym kontrolerem albo go wyłącz. Jego dźwięk gaśnie, drugi gra dalej.
11. Obudź go przyciskiem. Wraca sam na tę samą stronę.
12. Nagraj pół minuty, rozłącz kontrolery i odtwórz nagranie. Powtórz z pętlą.
13. Graj 15 minut. Sprawdź „Przerwy”, zacięcia dźwięku i nagrzewanie telefonu.

Dodatkowo: Air Drums z kilkoma ustawieniami progu, schowanie aplikacji w trakcie gry, wyłączenie Bluetooth w trakcie gry.

## Ograniczenia

- Opóźnienia radia i samego kontrolera nie da się zmierzyć w aplikacji. „Radio → aplikacja” to tylko droga od Androida do silnika.
- Pętla zapisuje nuty i ich zmiany, ale nie efekty wspólne sterowane ruchem. Nagranie sesji zapisuje oba.
- Jeden strumień na stronę i dwie strony. Trzecia wymaga wpisu w `SIDES` oraz ustawień w `MOTION_MODES`.
