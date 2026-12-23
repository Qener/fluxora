<p align="center"><img src="docs/img/fluxora.webp" alt="FLUXORA" width="320"></p>
<h1 align="center">FLUXORA</h1>
<p align="center">Zamień telefon w instrument. Dotknij ekranu, a pod palcami popłyną dźwięk i kolory.</p>
<p align="center"><a href="../../releases/latest"><b>Pobierz APK</b></a> · <a href="docs/INSTRUKCJA.md">Instrukcja</a> · <a href="CHANGELOG.md">Historia zmian</a></p>

<p align="center">
  <img src="docs/img/start.webp" alt="Ekran startowy" width="220">
  <img src="docs/img/granie.webp" alt="Gra trzema palcami" width="220">
  <img src="docs/img/menu.webp" alt="Menu z modułami" width="220">
  <br>
  <img src="docs/img/brzmienia.webp" alt="Gotowe brzmienia" width="220">
  <img src="docs/img/kreator.webp" alt="Kreator brzmienia" width="220">
  <img src="docs/img/looper.webp" alt="Looper ze ścieżkami" width="220">
  <br>
  <img src="docs/img/telewizor.webp" alt="FLUXORA na telewizorze, sterowana pilotem" width="664">
  <br><sub>Zrzuty z wersji 0.11.1</sub>
</p>

## O aplikacji

<!-- opis -->
FLUXORA to instrument muzyczny na telefony i tablety z Androidem. Łączy syntezator, studio nagrań i żywy obraz w jednej aplikacji, w której gra się po prostu palcami. Przesuwasz palec w bok, aby zmienić wysokość dźwięku, i w górę, aby zmienić jego barwę lub głośność. Każdemu ruchowi towarzyszą barwy, które płyną po ekranie w takt muzyki.

Nie musisz znać nut. Dźwięki dopasowują się do wybranej skali, samouczek prowadzi przez pierwsze kroki, a każda funkcja ma krótkie objaśnienie. Doświadczeni muzycy znajdą w Kreatorze dziewięć technik syntezy, warstwy, modulację i pełną kontrolę nad efektami.
<!-- /opis -->

## Najważniejsze możliwości

| | |
|---|---|
| **Brzmienia** | 140 instrumentów i 30 gotowych zestawów, do 4 warstw jednocześnie |
| **Gra** | 9 trybów gry, 14 skal, akordy grane kilkoma palcami |
| **Tworzenie** | Kreator własnego brzmienia w sześciu krokach, z podglądem każdej zmiany |
| **Sample** | Własne dźwięki z pliku albo nagrane mikrofonem |
| **Looper** | Do 8 ścieżek z głośnością, panoramą, wyciszeniem i solo, zależnie od telefonu |
| **Nagrania** | Dogrywanie kolejnych warstw, mikser, zapis do WAV i filmu |
| **Obraz** | 21 motywów, które reagują na dźwięk i ruch palców |
| **Kontrolery ruchu** | Jeden lub dwa TRIKI przez Bluetooth, 10 trybów, własne gesty i strefy |
| **Granie dłonią** | Przedni aparat śledzi jedną lub dwie dłonie nad telefonem (wersja beta) |
| **Prywatność** | Gra bez internetu. Łączy się tylko z GitHubem, żeby sprawdzić nową wersję (można wyłączyć). Nie wysyła żadnych danych |

## Co nowego

### 0.12.0

- Menu, panele i listy nie zasłaniają już całego ekranu. Zajmują dolną część, a nad nimi widać obraz i można dalej grać.
- Nowe menu: lista modułów, a przy każdym od razu wszystkie jego strony. Do każdej są najwyżej dwa dotknięcia.
- Wyszukiwarka w menu: wpisz „pogłos”, „tempo” albo „harfa”. Suwaki i brzmienia działają prosto z wyników.
- Jedna funkcja to jeden wiersz. Suwak zajmuje cały wiersz i reaguje na przesunięcie, więc przewijanie nic nie przestawia. Krótkie wybory są w przesuwanym rzędzie zamiast w osobnym oknie.
- Przesunięcie palcem w bok przechodzi do sąsiedniej strony, a długie listy mają wyszukiwarkę.
- Ustawienia podzielone na Granie, Dźwięk i obraz oraz Aplikację.
- Graj dłonią (beta) w Motion → Dłoń: przedni aparat śledzi jedną lub dwie dłonie nad telefonem. W bok zmieniasz dźwięk, od siebie głośność, a pięść wycisza. Obraz z aparatu zostaje w telefonie. Plik APK jest większy o kilkanaście megabajtów.

### 0.11.3

- Telefony z tanią grafiką, np. Redmi Note 9 (Mali-G52 MC2): aplikacja rozpoznaje układ graficzny i od pierwszego uruchomienia rysuje lżejszy obraz, zamiast czekać, aż klatki zaczną się spóźniać. Dźwięk dalej dobiera pomiar procesora.
- Telefony, które zgłaszają 2 GB pamięci lub mniej (także modele z 3 GB), dostają lżejszy obraz, bo system szybciej zamyka na nich aplikacje.
- Raport dla twórcy zawiera pamięć telefonu i limit obrazu.

### 0.11.2

- Aktualizacja z poziomu aplikacji: Ustawienia → Aktualizacja sprawdza wydania na GitHubie, pobiera APK, sprawdza sumę kontrolną i wersję, a Android pyta o zgodę na instalację. Można wyłączyć samo sprawdzanie i wybrać, czy proponować wersje próbne.
- Mniejsze przyciski i odstępy we wszystkich rozmiarach. Ustawienia i karty kontrolerów mieszczą się na jednym ekranie bez przewijania.
- Małe przezroczyste przyciski na polu gry: strzałki po bokach zmieniają oktawę, minus i plus zmieniają liczbę oktaw na ekranie, palec wybiera sposób gry, siatka otwiera układanie stref.
- Sposób gry palcem: Płynnie, Każda nuta (przesuwając palcem, słychać każdą nutę osobno) i Do dotknięcia (nuta gra, aż dotkniesz ekranu ponownie).
- Układanie stref wprost na polu gry: dotknij strefę i wybierz instrument, akord, oktawę, bęben, efekt albo przycisk loopera.
- Przełącznik „Uderzaj każdą nutę” w trybie gry brzmienia wreszcie działa.

### 0.11.1

- Telewizory z Androidem TV i Google TV: ikona na ekranie głównym i pełna obsługa pilotem.
- Granie pilotem: strzałki przesuwają punkt po nutach, OK włącza i wyłącza dźwięk, Wstecz otwiera przyciski.
- Nowy, najlżejszy obraz dla starszych telefonów i telewizorów, włączany sam, gdy sprzęt nie nadąża.
- Obraz nie pracuje pod otwartym menu i zwalnia, gdy nic nie gra. Mniej ciepła i zużytej baterii.
- Lżejszy dźwięk na najsłabszym sprzęcie.
- Działa ze starszym Android System WebView (od wersji 87), a przy jeszcze starszym mówi, co zaktualizować.

### 0.11.0

- Nowy układ: menu z sześcioma modułami, pasek z nazwą brzmienia i stanem kontrolerów, większe przyciski i czytelniejszy tekst.
- Brzmienia: ulubione, ostatnio używane, filtry i opis przy każdym instrumencie.
- Kreator: wszystkie parametry w działach, przywracanie pojedynczej wartości i całej sekcji.
- Kontrolery TRIKI: kalibracja krok po kroku, cztery charaktery ruchu, tryb Air Chords, własna tonacja i zakres dla każdej ręki.
- Własne gesty: nagraj ruch, nazwij go i wybierz, co ma robić.
- Strefy: pole gry podzielone na instrumenty, akordy, bębny, efekty i przyciski loopera.
- Looper: ścieżki na osi czasu, głośność, panorama, wyciszenie, solo, odliczanie, długość w taktach, wyrównanie nut i zapis do Studia.

### 0.10.1

- Trzy szybkie kliknięcia na kontrolerze włączają granie bez trzymania przycisku, następne trzy je wyłączają.
- Blokady ruchów: obrót, boki, przód–tył, szybkość i gesty. „Samo przechylanie” ustawia najprostsze sterowanie jednym dotknięciem.
- Ustawienia domyślne osobno dla każdego kontrolera, z możliwością cofnięcia.

### 0.10.0

- FLUXORA Motion: granie kontrolerami ruchu TRIKI przez Bluetooth, także dwoma naraz i razem z ekranem.
- Dziewięć trybów: od punktu sterowanego przechyłem, przez bębny w powietrzu, po harmonię na dwie ręce.
- Własne przypisania ruchów, gestów i przycisku oraz zapisywane profile.
- Każdy kontroler nagrywa się na osobnej ścieżce i działa z pętlą.
- Symulator kontrolerów i diagnostyka połączenia.
- Wersja próbna: kod sprawdzono na symulatorze, a nie na prawdziwych TRIKI.

### 0.9.2

- Układ nie rozjeżdża się już na telefonach z powiększoną czcionką systemową.
- Nazwy mieszczą się w jednym wierszu i nie nachodzą na ikony, także na wąskich ekranach.
- Jednolite nazwy parametrów: Attack, Decay, Sustain, Release, Cutoff.

### 0.9.1

- Aplikacja mierzy moc telefonu i sama dobiera dźwięk, obraz i bufor.
- Znacznie mniejsze obciążenie na średnich i słabszych telefonach.
- Gdy dźwięk zaczyna się zacinać, aplikacja od razu przechodzi na lżejsze ustawienia.
- Po awarii silnika grafiki aplikacja wraca sama, z lżejszym obrazem.
- Raport techniczny do skopiowania w Więcej → System.

### 0.9.0

- Pierwsza wersja przygotowana do publicznego udostępnienia.
- Nowy identyfikator aplikacji i nowy, chroniony klucz podpisu.
- Instaluje się obok wcześniejszych wersji testowych. Nagrania przeniesiesz jako pliki sesji.

### 0.8.2

- Uporządkowany kod, pliki projektu i teksty pomocy.
- Nowy opis aplikacji i czytelniejsza historia zmian.

### 0.8.1

- Nowy, bogatszy dźwięk otwarcia.
- Falujące wstęgi wokół przycisku Play, które reagują na dźwięk.

### 0.8.0

- Nowa nazwa, znak i ikona: FLUXORA.
- Pętla włączana i wyłączana jednym przyciskiem.
- Nagrywanie sampli mikrofonem i tryb „Ziarna”.
- Więcej parametrów na ekranie i lepszy układ na małych telefonach oraz tabletach.

[Pełna historia zmian](CHANGELOG.md)

## Instalacja

1. Otwórz na telefonie [najnowsze wydanie](../../releases/latest) i dotknij pliku `.apk`.
2. Otwórz pobrany plik i zgódź się na instalowanie aplikacji z przeglądarki.
3. Play Protect może ostrzec, że nie zna twórcy, ponieważ aplikacja nie pochodzi ze sklepu.

**Wymagania:** Android 8.0 lub nowszy, telefon, tablet albo telewizor, i składnik Android System WebView w wersji 87 lub nowszej. Nowsza wersja instaluje się jako aktualizacja i zachowuje nagrania.

FLUXORA jest w fazie testów. Mikrofonu używa tylko wtedy, gdy nagrywasz własny sampel, Bluetooth tylko do kontrolerów ruchu, a aparatu tylko po włączeniu grania dłonią. Obraz z aparatu nie jest zapisywany ani wysyłany.

## Dla programistów

Śledzenie dłoni: [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0). Szczegóły: [docs/DLON.md](docs/DLON.md).

Obsługa TRIKI korzysta z ustaleń projektu [TrikiScope](https://github.com/Maku-hub/TrikiScope) (licencja MIT). Szczegóły: [docs/MOTION.md](docs/MOTION.md) i [docs/LICENCJE.md](docs/LICENCJE.md). FLUXORA nie jest powiązana z firmą Żabka.

React, TypeScript, Vite i Capacitor. Dźwięk: Web Audio. Obraz: WebGL2. Część natywna: Java. Każda zmiana na gałęzi `main` buduje APK w GitHub Actions i publikuje go w zakładce Releases. Gałęzie `feature/*` dają osobne wydania próbne (Pre-release).

```
npm install
npm run dev          # wersja w przeglądarce
npm test             # testy logiki
npm run typecheck    # kontrola typów
npm run android:apk  # APK, wymaga JDK 21 i Android SDK
```

Folder `android/` powstaje z szablonu Capacitora przy każdej kompilacji. Własny kod natywny, ikona i style są w `native/android/`.

- [Telewizor i starsze urządzenia](docs/TV.md)
- [Budowanie APK z telefonu](docs/INSTALACJA.md)
- [Architektura](docs/ARCHITEKTURA.md), [decyzje](docs/DECYZJE.md), [menu](docs/MENU_TREE.md), [system projektowy](docs/DESIGN_SYSTEM.md)
- [System nagrywania](docs/NAGRYWANIE.md)
- [Stan i plan rozwoju](docs/PLAN.md)

<p align="center"><br><img src="docs/img/karlbyte.svg" alt="karlbyte" width="240"><br>Producent: karlbyte</p>
