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

## Motion 2.0

| Plik | Rola |
|---|---|
| `feel.ts` | Przechylenie na położenie punktu: krzywa, zasięg szybkiego ruchu, wygładzanie, limit, wyprzedzanie. Profile |
| `calibrate.ts` | Kalibracja krok po kroku. W jej trakcie ręka nie gra |
| `lab.ts` | Własne gesty: wycinanie ruchu, ślad 32 punktów, porównanie DTW, ochrona przed przypadkiem |

- **Położenie w spoczynku zależy tylko od przechylenia.** Dodatkowy zasięg szybkiego ruchu maleje w ruchu i znika na środku, więc punkt nie dryfuje.
- **Wyprzedzanie jest domyślnie wyłączone.** W teście 20 ms zmniejsza błąd w płynnym ruchu, ale przy zatrzymaniu punkt mija cel. Przesunięcie ogranicza stała `MAX_LEAD`.
- **Własny gest** potrzebuje co najmniej trzech powtórzeń. Próg wynika z różnic między nimi. Gest musi wyraźnie wygrać z drugim najbliższym, a po rozpoznaniu odpoczywa 0,7 s.
- **Ustawienia z 0.10**: nieruszane dostają profil Zrównoważony, zmienione ręcznie zostają co do wartości jako Własny.

## Testy

| Rodzaj | Co obejmuje | Stan |
|---|---|---|
| Automatyczne | `tests/motion.test.mjs`: ramki, zegar, orientacja, gesty, 10 trybów, profile ruchu, kalibracja, własne gesty, akordy, wiszące nuty, łączenie, nagranie | przechodzą |
| Symulowane | Cała aplikacja w Chromium z atrapą modułu Bluetooth i z symulatorem | przechodzą |
| Na sprzęcie | Lista poniżej | Autor potwierdził, że łączność działa. Punktów 14–18 jeszcze nie sprawdzono |

### Procedura na telefonie

Przy każdym kroku zapisz wynik. Jeśli coś nie działa: **Diagnostyka → Nagraj dane czujnika** i wyślij plik razem z raportem z **Ustawień**.

1. **Szukaj** pokazuje pierwszy TRIKI po naciśnięciu jego przycisku.
2. Po połączeniu Diagnostyka pokazuje około 104–110 Hz i zero błędów ramek.
3. **Kalibruj** przechodzi przez cztery kroki bez dotykania ekranu. Leżący kontroler ma żyroskop blisko 0.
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
14. Porównaj profile ruchu: Precyzyjny powinien ułatwiać trafianie w nuty, Dynamiczny sięgać dalej przy szybkim ruchu.
15. Wyprzedzanie: ustaw 20 ms i sprawdź, czy pomaga, czy tylko przeskakuje przy zatrzymaniu.
16. Naucz aplikację zygzaka, koła i ósemki. Powtórz każdy 10 razy i zapisz, ile razy zadziałał, oraz czy któryś włączył się sam podczas gry.
17. Air Chords: przycisk gra pełny akord, skręt dłoni przed naciśnięciem zmienia jego rodzaj.
18. Strefy: przejazd punktem przez granicę zmienia dźwięk bez trzasku i bez wiszących nut.

Dodatkowo: Air Drums z kilkoma ustawieniami progu, schowanie aplikacji w trakcie gry, wyłączenie Bluetooth w trakcie gry.

## Ograniczenia

- Opóźnienia radia i samego kontrolera nie da się zmierzyć w aplikacji. „Radio → aplikacja” to tylko droga od Androida do silnika.
- Pętla zapisuje nuty i ich zmiany, ale nie efekty wspólne sterowane ruchem. Nagranie sesji zapisuje oba.
- Jeden strumień na stronę i dwie strony. Trzecia wymaga wpisu w `SIDES` oraz ustawień w `MOTION_MODES`.
