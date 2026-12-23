# Historia zmian

## 0.12.0 (23.12.2026)

- Menu, panele i listy nie zasłaniają już całego ekranu. Zajmują dolną część, a nad nimi widać obraz i można dalej grać.
- Nowe menu: lista modułów, a przy każdym od razu wszystkie jego strony. Do każdej są najwyżej dwa dotknięcia.
- Wyszukiwarka w menu: wpisz „pogłos”, „tempo” albo „harfa”. Suwaki i brzmienia działają prosto z wyników.
- Jedna funkcja to jeden wiersz. Suwak zajmuje cały wiersz i reaguje na przesunięcie, więc przewijanie nic nie przestawia. Krótkie wybory są w przesuwanym rzędzie zamiast w osobnym oknie.
- Przesunięcie palcem w bok przechodzi do sąsiedniej strony, a długie listy mają wyszukiwarkę.
- Ustawienia podzielone na Granie, Dźwięk i obraz oraz Aplikację.
- Graj dłonią (beta) w Motion → Dłoń: przedni aparat śledzi jedną lub dwie dłonie nad telefonem. W bok zmieniasz dźwięk, od siebie głośność, a pięść wycisza. Obraz z aparatu zostaje w telefonie. Plik APK jest większy o kilkanaście megabajtów.
- Wersja testowa. Sprawdzona w przeglądarce, jeszcze nie na telefonie.

## 0.11.3 (20.12.2026)

- Telefony z tanią grafiką, np. Redmi Note 9 (Mali-G52 MC2): aplikacja rozpoznaje układ graficzny i od pierwszego uruchomienia rysuje lżejszy obraz, zamiast czekać, aż klatki zaczną się spóźniać. Dźwięk dalej dobiera pomiar procesora.
- Telefony, które zgłaszają 2 GB pamięci lub mniej (także modele z 3 GB), dostają lżejszy obraz, bo system szybciej zamyka na nich aplikacje.
- Raport dla twórcy zawiera pamięć telefonu i limit obrazu.
- Wersja testowa. Na Redmi Note 9 jeszcze nie sprawdzona.

## 0.11.2 (20.12.2026)

- Aktualizacja z poziomu aplikacji: Ustawienia → Aktualizacja sprawdza wydania na GitHubie, pobiera APK, sprawdza sumę kontrolną i wersję, a Android pyta o zgodę na instalację. Można wyłączyć samo sprawdzanie i wybrać, czy proponować wersje próbne.
- Mniejsze przyciski i odstępy we wszystkich rozmiarach. Ustawienia i karty kontrolerów mieszczą się na jednym ekranie bez przewijania.
- Małe przezroczyste przyciski na polu gry: strzałki po bokach zmieniają oktawę, minus i plus zmieniają liczbę oktaw na ekranie, palec wybiera sposób gry, siatka otwiera układanie stref.
- Sposób gry palcem: Płynnie, Każda nuta (przesuwając palcem, słychać każdą nutę osobno) i Do dotknięcia (nuta gra, aż dotkniesz ekranu ponownie).
- Układanie stref wprost na polu gry: dotknij strefę i wybierz instrument, akord, oktawę, bęben, efekt albo przycisk loopera.
- Przełącznik „Uderzaj każdą nutę” w trybie gry brzmienia wreszcie działa.
- Wersja testowa. Aktualizację sprawdzono na atrapie Androida, jeszcze nie na telefonie.

## 0.11.1 (17.12.2026)

- Telewizory z Androidem TV i Google TV: ikona na ekranie głównym i pełna obsługa pilotem.
- Granie pilotem: strzałki przesuwają punkt po nutach, OK włącza i wyłącza dźwięk, Wstecz otwiera przyciski.
- Nowy, najlżejszy obraz dla starszych telefonów i telewizorów, włączany sam, gdy sprzęt nie nadąża.
- Obraz nie pracuje pod otwartym menu i zwalnia, gdy nic nie gra. Mniej ciepła i zużytej baterii.
- Lżejszy dźwięk na najsłabszym sprzęcie.
- Działa ze starszym Android System WebView (od wersji 87), a przy jeszcze starszym mówi, co zaktualizować.
- Wersja testowa. Na prawdziwym telewizorze jeszcze nie sprawdzona.

## 0.11.0 (17.12.2026)

- Nowy układ: menu z sześcioma modułami, pasek z nazwą brzmienia i stanem kontrolerów, większe przyciski i czytelniejszy tekst.
- Brzmienia: ulubione, ostatnio używane, filtry i opis przy każdym instrumencie.
- Kreator: wszystkie parametry w działach, przywracanie pojedynczej wartości i całej sekcji.
- Kontrolery TRIKI: kalibracja krok po kroku, cztery charaktery ruchu, tryb Air Chords, własna tonacja i zakres dla każdej ręki.
- Własne gesty: nagraj ruch, nazwij go i wybierz, co ma robić.
- Strefy: pole gry podzielone na instrumenty, akordy, bębny, efekty i przyciski loopera.
- Looper: ścieżki na osi czasu, głośność, panorama, wyciszenie, solo, odliczanie, długość w taktach, wyrównanie nut i zapis do Studia.
- Wersja testowa. Nowe funkcje ruchu sprawdzono na symulatorze, jeszcze nie na prawdziwych TRIKI.

## 0.10.1 (17.12.2026)

- Trzy szybkie kliknięcia na kontrolerze włączają granie bez trzymania przycisku, następne trzy je wyłączają.
- Blokady ruchów: obrót, boki, przód–tył, szybkość i gesty. „Samo przechylanie” ustawia najprostsze sterowanie jednym dotknięciem.
- Ustawienia domyślne osobno dla każdego kontrolera, z możliwością cofnięcia.

## 0.10.0 (17.12.2026)

- FLUXORA Motion: granie kontrolerami ruchu TRIKI przez Bluetooth, także dwoma naraz i razem z ekranem.
- Dziewięć trybów: od punktu sterowanego przechyłem, przez bębny w powietrzu, po harmonię na dwie ręce.
- Własne przypisania ruchów, gestów i przycisku oraz zapisywane profile.
- Każdy kontroler nagrywa się na osobnej ścieżce i działa z pętlą.
- Symulator kontrolerów i diagnostyka połączenia.
- Wersja próbna: kod sprawdzono na symulatorze, a nie na prawdziwych TRIKI.

## 0.9.2 (16.12.2026)

- Układ nie rozjeżdża się już na telefonach z powiększoną czcionką systemową.
- Nazwy mieszczą się w jednym wierszu i nie nachodzą na ikony, także na wąskich ekranach.
- Jednolite nazwy parametrów: Attack, Decay, Sustain, Release, Cutoff.

## 0.9.1 (16.12.2026)

- Aplikacja mierzy moc telefonu i sama dobiera dźwięk, obraz i bufor.
- Znacznie mniejsze obciążenie na średnich i słabszych telefonach.
- Gdy dźwięk zaczyna się zacinać, aplikacja od razu przechodzi na lżejsze ustawienia.
- Po awarii silnika grafiki aplikacja wraca sama, z lżejszym obrazem.
- Raport techniczny do skopiowania w Więcej → System.

## 0.9.0 (15.12.2026)

- Pierwsza wersja przygotowana do publicznego udostępnienia.
- Nowy identyfikator aplikacji i nowy, chroniony klucz podpisu.
- Instaluje się obok wcześniejszych wersji testowych. Nagrania przeniesiesz jako pliki sesji.

## 0.8.2 (15.12.2026)

- Uporządkowany kod, pliki projektu i teksty pomocy.
- Nowy opis aplikacji i czytelniejsza historia zmian.

## 0.8.1 (15.12.2026)

- Nowy, bogatszy dźwięk otwarcia: krople, narastający powiew i rozkwit akordu.
- Falujące wstęgi krążą wokół przycisku Play i reagują na dźwięk.
- „BY KARLBYTE” na samym dole ekranu startowego.
- Strona projektu: logo, instrukcja i lista zmian.

## 0.8.0 (15.12.2026)

- Nowa nazwa: FLUXORA. Nagrania, brzmienia i sample zostają.
- Ekran startowy z nowym znakiem, nowa ikona.
- Pętla: ten sam przycisk ją wyłącza i włącza. Do tego „Dograj”, „Cofnij” i „Usuń”.
- Trzymana nuta od razu reaguje na filtr, obwiednię, poziom i transpozycję.
- Sample z mikrofonu i tryb „Ziarna”, w którym palec wybiera miejsce w nagraniu.
- Więcej parametrów na ekranie, lepszy układ na małych telefonach i tabletach.
- Wyrównana głośność ośmiu najcichszych brzmień.

## 0.7

- Kreator brzmienia w sześciu krokach.
- Własne sample: wycinek, pętla, kierunek, strojenie.
- Podgląd dźwięku po każdej zmianie i porównanie „Przed / Teraz”.
- Muzyczne nazwy parametrów i jednoliniowe etykiety.

## 0.6

- Prosty widok dla początkujących i samouczek. Szczegóły w trybie zaawansowanym.

## 0.4–0.5

- 140 instrumentów, warstwy ze strefami, dziewięć technik syntezy, generator brzmień.
- Pomoc kontekstowa ⓘ z odsłuchem, instrukcja i słownik.

## 0.1–0.3

- Instrument XY z symulacją płynu, efekty, skale, looper.
- Studio: nagrywanie dźwięku, gestów i filmu, warstwy, eksport.
- Projekt aplikacji na Androida i automatyczne budowanie APK.
