# Sonic Flow: stan i plan

## Działa w wersji 0.3

- Instrument XY: wielodotyk, prędkość, kręcenie kółek, nacisk (gdy ekran go podaje), podtrzymanie nut.
- Synteza, wszystkie efekty, 8 trybów, 14 skal, 13 presetów, własne presety, losowanie brzmienia.
- Symulacja płynu, fale, cząsteczki, poświata, widoczne echo, cztery poziomy jakości i dobór automatyczny.
- Studio: nagrywanie dźwięku, gestów i filmu, pauza, pętla, warstwy, zmiana brzmienia po nagraniu, cofanie.
- Zapis do pamięci telefonu: WAV, plik skompresowany, osobne ścieżki, film, plik sesji. Udostępnianie.
- Looper na żywo, metronom, Auto, tryb relaksacyjny, sam dźwięk, sam obraz.

## Wymaga sprawdzenia na telefonie

Interfejs i silnik przetestowano w Chromium z emulacją ekranu telefonu. Na fizycznych urządzeniach trzeba zmierzyć:

1. Czas od dotyku do dźwięku. Najprościej nagrać stuknięcie i dźwięk drugim telefonem.
2. Płynność obrazu oraz nagrzewanie po 10 minutach grania.
3. Nagrywanie filmu: dostępność i format zależą od wersji WebView.

## Dalsze kroki

1. **Natywny silnik audio**, jeśli opóźnienie przekracza ok. 40 ms. `audio.ts` i `effects.ts` przechodzą do C++ z biblioteką Oboe jako wtyczka Capacitora. Metody `on`, `move`, `off`, `step` i `apply` zostają, więc reszta aplikacji się nie zmienia.
2. **Edytor wielościeżkowy** na osi czasu. Model danych jest gotowy: patrz `NAGRYWANIE.md`.
3. **MIDI**: wejście z klawiatury i wyjście gestów.
4. **Film zawsze w MP4**, kodowany natywnie klatka po klatce.
5. **Google Play**: wersja AAB, osobny klucz, polityka prywatności, testy zamknięte.
