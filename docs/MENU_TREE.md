# Drzewo menu

Źródłem prawdy jest `src/ui/nav.ts`. Test `tests/nav.test.mjs` pilnuje, żeby ten plik wymieniał każdą stronę.

## Ekran główny

| Miejsce | Co robi |
| --- | --- |
| Menu (cztery kwadraty) | Wyszukiwarka i lista modułów: przy każdym od razu wszystkie jego strony |
| Nazwa brzmienia | Brzmienia → Biblioteka |
| Stan TRIKI (dwie kropki) | Motion → Kontrolery |
| Ustawienia (zębatka) | Ustawienia → Granie |
| Brzmienia, Efekty, Motion | Panel nad instrumentem; drugie dotknięcie go chowa. Motion wraca do ostatniej strony |
| Pętla | Nagraj, zamknij, wyłącz, włącz. Rząd nad paskiem: Dograj, Cofnij, Ścieżki |
| Nagraj | Początek i koniec nagrania |

Panel zajmuje dolną część ekranu. Na cały ekran powiększa go tylko użytkownik (strzałki albo przeciągnięcie kreski w górę). Na telewizorze od razu jest duży.

## Moduły

- **Brzmienia**: Biblioteka, Ulubione, Ostatnie, Moje, Generator
- **Kreator**: Krok po kroku, Źródło, Warstwy, ADSR i filtr, Modulacja, Efekty, Gra i skala
- **Motion**: Kontrolery, Tryb gry, Ruch i kalibracja, Przypisania, Gesty, Strefy, Diagnostyka, Dłoń (beta)
- **Wizualizacje**: Motywy, Płyn i kolory
- **Studio**: Nagrania (lista, sesja z mikserem, eksport), Looper
- **Ustawienia**: Granie, Dźwięk i obraz, Aplikacja (wielkość, pomoc, aktualizacja, to urządzenie)
- **Pole gry**: strzałki oktaw po bokach; nad paskiem: sposób gry palcem, liczba oktaw −/+, układanie stref (edytor na całym polu gry)

Ostatni rząd menu: Trzymaj nuty, Gra sama, Schowaj przyciski, Relaks.

## Ile dotknięć

| Cel | Dotknięcia |
| --- | --- |
| Zmiana brzmienia, efekty, stan TRIKI, ustawienia, pętla, nagranie | 1 |
| Każda inna strona | 2 |
| Sąsiednia strona | przesunięcie palcem w bok |
| Dowolny suwak, funkcja albo brzmienie | menu i kilka liter w wyszukiwarce |

## Skąd się to wzięło

| Wersja 0.10 | Teraz |
| --- | --- |
| Brzmienia (dwie listy) | Brzmienia → Biblioteka z filtrami, Ulubione, Ostatnie, Moje |
| Stwórz + tryb zaawansowany | Kreator, wszystkie strony zawsze widoczne |
| Obraz | Wizualizacje |
| Więcej | Rozdzielone: Studio, Motion, Ustawienia i funkcje grania w menu |
| Mała ikona Motion | Klawisz na dolnym pasku i osobny moduł |
