# Drzewo menu

Źródłem prawdy jest `src/ui/nav.ts`. Test `tests/nav.test.mjs` pilnuje, żeby ten plik wymieniał każdą stronę.

## Ekran główny

| Miejsce | Co robi |
| --- | --- |
| Menu (cztery kwadraty) | Centrum nawigacji: sześć modułów, skróty i funkcje do grania |
| Nazwa brzmienia | Szybki panel Biblioteka |
| Stan TRIKI (dwie kropki) | Motion → Kontrolery |
| Ustawienia (zębatka) | Ustawienia |
| Brzmienia, Efekty, Motion | Szybki panel nad instrumentem; drugie dotknięcie go chowa |
| Pętla | Nagraj, zamknij, wyłącz, włącz. Rząd nad paskiem: Dograj, Cofnij, Ścieżki |
| Nagraj | Początek i koniec nagrania |

Szybkie panele: **Biblioteka**, **Szybkie efekty**, **Motion**, **Looper**. Przeciągnięcie kreski w górę albo ikona strzałek otwiera pełną stronę.

## Moduły

- **Brzmienia**: Biblioteka, Ulubione, Ostatnie, Moje, Generator
- **Kreator**: Krok po kroku, Źródło, Warstwy, ADSR i filtr, Modulacja, Efekty, Gra i skala
- **Motion**: Kontrolery, Tryb gry, Ruch i kalibracja, Przypisania, Gesty, Strefy, Diagnostyka
- **Wizualizacje**: Motywy, Płyn i kolory
- **Studio**: Nagrania (lista, sesja z mikserem, eksport), Looper
- **Ustawienia**: Pomoc, Samouczek, Raport (jeden rząd), Aktualizacja (tylko w aplikacji na Androida), Gra (palec, trzymanie nut, linie, przyciski gry, metronom), Dźwięk i obraz, Wielkość przycisków, Pamięć i to urządzenie (zwinięte)
- **Pole gry**: strzałki oktaw po bokach; nad paskiem: sposób gry palcem, liczba oktaw −/+, układanie stref (edytor na całym polu gry)

## Skróty w centrum nawigacji

Połącz TRIKI, Kalibracja, Efekty, Looper, Nagrania, Strefy. Niżej: Schowaj przyciski (Performance), Niech gra samo, Podtrzymaj nuty, Relaks.

## Ile dotknięć

| Cel | Dotknięcia |
| --- | --- |
| Zmiana brzmienia, efekty, stan TRIKI, pętla, nagranie | 1 |
| Połączenie TRIKI, kalibracja, looper, nagrania, kreator, motywy, ustawienia | 2 |

## Skąd się to wzięło

| Wersja 0.10 | Teraz |
| --- | --- |
| Brzmienia (dwie listy) | Brzmienia → Biblioteka z filtrami, Ulubione, Ostatnie, Moje |
| Stwórz + tryb zaawansowany | Kreator, wszystkie strony zawsze widoczne |
| Obraz | Wizualizacje |
| Więcej | Rozdzielone: Studio, Motion, Ustawienia i funkcje grania w menu |
| Mała ikona Motion | Klawisz na dolnym pasku i osobny moduł |
