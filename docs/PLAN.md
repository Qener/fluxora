# FLUXORA: stan i plan

## Działa w wersji 0.11.0

- Instrument XY: wielodotyk, prędkość, kręcenie kółek, nacisk (gdy ekran go podaje), podtrzymanie nut.
- Dziewięć technik syntezy, 140 instrumentów, do 4 warstw ze strefami, macierz modulacji, 9 trybów, 14 skal.
- Ekran startowy FLUXORA z własnym motywem dźwiękowym; oba elementy można wyłączyć.
- Kreator brzmienia w sześciu krokach. Własne sample z pliku albo z mikrofonu: wycinek, pętla, kierunek, strojenie, ziarna sterowane palcem.
- Trzymana nuta idzie za zmianą filtra, obwiedni, poziomu i transpozycji.
- Jedno menu z czterema stronami, podgląd dźwięku i obrazu po każdej zmianie, samouczek. Szczegóły w trybie zaawansowanym.
- Generator kombinacji z blokadami i cofaniem, własne zestawy.
- Pomoc kontekstowa z odsłuchem A/B, instrukcja i słownik.
- Symulacja płynu, fale, cząsteczki, poświata, widoczne echo, cztery poziomy jakości i dobór automatyczny.
- Studio: nagrywanie dźwięku, gestów i filmu, pauza, pętla, warstwy, zmiana brzmienia po nagraniu, cofanie.
- Zapis do pamięci telefonu: WAV, plik skompresowany, osobne ścieżki, film, plik sesji. Udostępnianie.
- FLUXORA Motion: dwa kontrolery TRIKI, 9 trybów, przypisania, profile, nagrywanie, symulator. Sprawdzone bez sprzętu.
- Granie dłonią (beta): jedna lub dwie dłonie przed przednim aparatem. Sprawdzone na nagraniach, bez telefonu.
- Looper na żywo z włączaniem i wyłączaniem jednym przyciskiem, dogrywaniem i cofaniem warstw, metronom, Auto, tryb relaksacyjny, sam dźwięk, sam obraz.

## Wymaga sprawdzenia na telefonie

Interfejs i silnik przetestowano w Chromium z emulacją ekranu telefonu. Na fizycznych urządzeniach trzeba zmierzyć:

1. Redmi Note 13 Pro 5G: czy poprawki z 0.9.1 usunęły zacięcia dźwięku i awarie zgłoszone w 0.9.0. Przyczyny awarii nie znamy, dopóki nie będzie raportu z telefonu.
2. Huawei P30 Pro: czy układ z 0.9.2 jest poprawny przy powiększonej czcionce systemowej.
3. Czas od dotyku do dźwięku. Najprościej nagrać stuknięcie i dźwięk drugim telefonem.
4. Płynność obrazu oraz nagrzewanie po 10 minutach grania.
5. Nagrywanie filmu: dostępność i format zależą od wersji WebView.
6. Obciążenie czterema warstwami i czas losowania.
7. Motyw powitalny: zimny start, telefon wyciszony, muzyka z innej aplikacji, powrót z tła.
8. Nagrywanie mikrofonem i okno zgody Androida.
9. Brzmienie na słuch: instrumenty zmierzono, ale nikt ich jeszcze nie ocenił muzycznie.
10. Kontrolery TRIKI: cała procedura z `MOTION.md`. Próg uderzenia i czułość dobrano na symulatorze.
11. Granie dłonią: cała procedura z `DLON.md`.

## Przy każdym wydaniu

1. Podnieś wersję w `package.json` i dopisz rozdział w `CHANGELOG.md`. Test pilnuje, żeby się zgadzały.
2. Zaktualizuj opis i liczby w `README.md` oraz `docs/`.
3. Po zbudowaniu APK odśwież zrzuty: `python3 tools/zrzuty.py plik.apk`. Powstają z wydanej wersji.

## Dalsze kroki

1. **Natywny silnik audio**, jeśli opóźnienie przekracza ok. 40 ms. `audio.ts` i `effects.ts` przechodzą do C++ z biblioteką Oboe jako wtyczka Capacitora. Metody `on`, `move`, `off`, `step` i `apply` zostają, więc reszta aplikacji się nie zmienia.
2. **Edytor wielościeżkowy** na osi czasu. Model danych jest gotowy: patrz `NAGRYWANIE.md`.
3. **Zmiany suwaków w trakcie nuty** zapisywane w gestach: dziś są w nagranym dźwięku, ale nie w ponownym odtworzeniu ścieżki ani w pętli.
4. **FLUXORA JAM**: wspólna gra wielu osób. Liczba kontrolerów wynika z listy `SIDES` i nie jest zaszyta w silniku.
5. **MIDI**: wejście z klawiatury i wyjście gestów.
6. **Film zawsze w MP4**, kodowany natywnie klatka po klatce.
7. **Google Play**: wersja AAB, osobny klucz, polityka prywatności, testy zamknięte.
