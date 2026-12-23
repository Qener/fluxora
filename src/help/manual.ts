// Instrukcja obsługi i słownik. Krótkie rozdziały; szczegóły parametrów pochodzą z content.ts.

export const CHAPTERS: { id: string; title: string; text: string[] }[] = [
  {
    id: 'simple',
    title: 'Menu',
    text: [
      'Cztery kwadraty w lewym górnym rogu otwierają menu. Każdy rząd to moduł, a obok są od razu wszystkie jego strony.',
      'Nie wiesz, gdzie coś jest? Wpisz to w wyszukiwarkę na górze menu. Suwaki zmienisz prosto z wyników.',
      'Dolny pasek służy do grania: Brzmienia, Efekty, Motion, Pętla i Nagraj. Dotknięcie otwiera panel, a drugie go chowa. Nad panelem dalej można grać.',
      'Do sąsiedniej strony przejdziesz, przesuwając palcem w bok. Nazwa modułu na górze panelu otwiera menu.',
      'Suwak zmieniasz, przesuwając palcem po całym jego wierszu. Samo dotknięcie niczego nie zmienia, a dotknięcie liczby pozwala ją wpisać.',
      'Panel powiększysz, przeciągając kreskę do góry, a schowasz, przeciągając ją w dół.'
    ]
  },
  {
    id: 'start',
    title: 'Pierwsze kroki',
    text: [
      'Dotknij ekranu i przesuwaj palcem. W bok zmieniasz wysokość, w górę i w dół barwę lub głośność.',
      'Kilka palców gra akord. Kręcenie kółek moduluje dźwięk, a szybki ruch go wzmacnia.'
    ]
  },
  {
    id: 'dock',
    title: 'Podgląd',
    text: [
      'Każda zmiana od razu gra krótką frazę bieżącym brzmieniem.',
      '„Przed” i „Teraz” porównują brzmienie sprzed ostatniej zmiany i po niej. Strzałki cofają i ponawiają zmiany.'
    ]
  },
  {
    id: 'library',
    title: 'Niezależne wybory',
    text: [
      'Instrument to źródło dźwięku. Sposób gry to reakcja na gesty. Efekty to przestrzeń i kolor. Obraz to wygląd.',
      'Obraz wybrany ręcznie zostaje przy zmianie zestawu. Motyw „Automatyczny” znów dobiera go do zestawu.'
    ]
  },
  {
    id: 'values',
    title: 'Dokładne wartości',
    text: [
      'Dotknij wartości obok nazwy parametru, aby ją wpisać. Zrozumiałe są zapisy takie jak 300 ms, 1,5 s, 2 kHz, −12 i 35%.',
      'Po zmianie obok wartości pojawia się strzałka, która przywraca ustawienie domyślne. „Przywróć” w nagłówku robi to z całą sekcją.'
    ]
  },
  {
    id: 'panel',
    title: 'Kreator',
    text: [
      '„Krok po kroku” prowadzi od instrumentu do gotowego brzmienia. Pozostałe zakładki pokazują wszystkie parametry: źródło, warstwy, obwiednie i filtr, modulację, efekty oraz skalę.',
      'Wielkość przycisków i tekstu zmienisz w Ustawieniach.'
    ]
  },
  {
    id: 'motion',
    title: 'Kontrolery ruchu',
    text: [
      'Dotknij Motion na dole ekranu. Obudź TRIKI przyciskiem, dotknij „Szukaj kontrolera” i wybierz go z listy. Drugi dołączysz tak samo.',
      '„Kalibruj” prowadzi przez cztery krótkie kroki. Potem przechylenie przesuwa punkt, a przycisk gra.',
      'Trzy szybkie kliknięcia włączają granie bez trzymania przycisku. Każdy kontroler nagrywa się na własnej ścieżce i działa z pętlą.'
    ]
  },
  {
    id: 'hand',
    title: 'Granie dłonią (beta)',
    text: [
      'Otwórz Motion → Dłoń, dotknij „Włącz aparat” i zezwól na dostęp. Połóż telefon na stole ekranem do góry.',
      'Trzymaj otwartą dłoń 20–40 cm nad ekranem. W bok zmieniasz dźwięk, od siebie robisz głośniej, pięść wycisza.',
      'Dwie dłonie grają naraz i nagrywają się na osobnych ścieżkach.'
    ]
  },
  {
    id: 'layers',
    title: 'Warstwy',
    text: [
      'W Kreator → Warstwy połączysz do czterech instrumentów.',
      'Strefa warstwy przypisuje ją do połowy ekranu albo do kolejnego palca. Pierwszy palec na ekranie to Palec 1.',
      'Zaznacz warstwę, aby zmienić jej instrument lub parametry w Kreator → Źródło.'
    ]
  },
  {
    id: 'random',
    title: 'Losowanie brzmień',
    text: [
      'Wybierz styl, intensywność i zablokuj to, co ma zostać.',
      'Wynik możesz cofnąć, ponowić albo zapisać jako zestaw.'
    ]
  },
  {
    id: 'studio',
    title: 'Nagrywanie i Studio',
    text: [
      'Czerwony przycisk zaczyna i kończy nagranie. Schowanie aplikacji włącza pauzę.',
      'W Studio dograsz warstwy, podmienisz brzmienie ścieżek, ustawisz miks i zapiszesz pliki.'
    ]
  },
  {
    id: 'looper',
    title: 'Pętla',
    text: [
      'Dotknij „Pętla”, zagraj i dotknij ponownie, aby ją zamknąć. Potem ten sam przycisk wyłącza ją i włącza.',
      'Nad przyciskami pojawia się rząd: Dograj dodaje warstwę, Cofnij usuwa ostatnią, a Ścieżki otwierają looper z osią czasu, głośnością, panoramą, wyciszeniem i solo.',
      'Przed nagraniem możesz ustawić długość w taktach, odliczanie i wyrównanie nut. „Zapisz w Studio” robi z pętli sesję do eksportu.'
    ]
  },
  {
    id: 'zones',
    title: 'Strefy na ekranie',
    text: [
      'Motion → Strefy dzieli pole gry na części. Każda może grać innym instrumentem, akordem lub bębnem, zmieniać oktawę, sterować efektem albo obsługiwać looper.',
      'Zacznij od gotowego układu, a potem dotknij strefy na podglądzie i zmień jej zadanie.'
    ]
  },
  {
    id: 'help',
    title: 'Pomoc i odsłuch',
    text: [
      'Ikona ⓘ opisuje parametr, instrument lub funkcję. Okno zamkniesz dotknięciem obok.',
      'Odsłuch porównuje niską, bieżącą i wysoką wartość. Gra obok aplikacji: nie zmienia ustawień i nie trafia do nagrania ani loopera.'
    ]
  },
  {
    id: 'trouble',
    title: 'Gdy coś nie działa',
    text: [
      'Dźwięk trzeszczy: w Ustawieniach wybierz moc Oszczędna albo opóźnienie Stabilne.',
      'Obraz zwalnia: zmniejsz jakość grafiki w Ustawieniach.',
      'Dotyk nic nie gra: sprawdź, czy warstwa nie jest wyciszona i czy jej strefa obejmuje to miejsce.',
      'Duże opóźnienie: odłącz słuchawki Bluetooth.'
    ]
  }
];

export const GLOSSARY: [term: string, text: string][] = [
  ['ADSR', 'Cztery etapy obwiedni: atak, opadanie, podtrzymanie, wybrzmiewanie.'],
  ['Alikwoty', 'Wyższe składowe dźwięku. Ich proporcje decydują o barwie.'],
  ['AM', 'Modulacja amplitudy: szybka zmiana głośności, która dodaje nowe składowe.'],
  ['Arpeggio', 'Akord zagrany nuta po nucie.'],
  ['Bitcrusher', 'Efekt zmniejszający rozdzielczość cyfrową dźwięku.'],
  ['BPM', 'Liczba uderzeń na minutę, czyli tempo.'],
  ['Burdon (drone)', 'Długa, niezmienna nuta pod melodią.'],
  ['Cent', 'Setna część półtonu. Ucho zaczyna słyszeć fałsz od kilku centów.'],
  ['Chorus', 'Dodanie rozstrojonych kopii, które poszerza dźwięk.'],
  ['Cutoff', 'Częstotliwość, przy której filtr zaczyna działać.'],
  ['Decybel (dB)', 'Jednostka poziomu dźwięku. Filtr 24 dB na oktawę tłumi mocniej niż 12 dB.'],
  ['Delay', 'Powtórzenia dźwięku w równych odstępach.'],
  ['Detune', 'Niewielkie rozstrojenie, które daje dudnienie i ciepło.'],
  ['Dudnienie', 'Pulsowanie głośności, gdy grają dwa prawie równe tony.'],
  ['Feedback', 'Sprzężenie zwrotne: część wyjścia efektu wraca na jego wejście.'],
  ['Filtr', 'Układ, który osłabia wybrane częstotliwości.'],
  ['FM', 'Modulacja częstotliwości: jedna fala szybko odchyla wysokość drugiej.'],
  ['Formant', 'Pasmo wzmocnione przez rezonans ust lub korpusu. Formanty tworzą samogłoski.'],
  ['Glissando', 'Szybkie przejście przez kolejne nuty.'],
  ['Kwinta', 'Interwał siedmiu półtonów, bardzo zgodny.'],
  ['LFO', 'Wolny generator, którego nie słychać wprost. Porusza innymi parametrami.'],
  ['Limiter', 'Zabezpieczenie, które nie pozwala przekroczyć ustalonego poziomu.'],
  ['Looper', 'Narzędzie powtarzające zagrany fragment w pętli.'],
  ['Macierz modulacji', 'Tabela połączeń między źródłami ruchu i parametrami.'],
  ['Modulator', 'Fala, która steruje inną falą zwaną nośną.'],
  ['Nośna', 'Fala, którą słychać w syntezie FM.'],
  ['Obwiednia', 'Przebieg parametru w czasie trwania nuty.'],
  ['Oktawa', 'Interwał dwunastu półtonów. Częstotliwość podwaja się.'],
  ['Oscylator', 'Źródło powtarzającej się fali.'],
  ['Overdub', 'Dogranie nowej partii do istniejącego nagrania.'],
  ['Pad', 'Miękkie, długie brzmienie tła.'],
  ['Pentatonika', 'Skala pięciu nut bez ostrych dysonansów.'],
  ['Phaser', 'Efekt ruchomych wcięć w widmie.'],
  ['Pluck', 'Krótki, szarpany dźwięk.'],
  ['Portamento', 'Płynny ślizg między wysokościami.'],
  ['Półton', 'Najmniejszy krok na klawiaturze fortepianu.'],
  ['Pryma', 'Pierwsza nuta skali, jej punkt odniesienia.'],
  ['Quantize (kwantyzacja)', 'Wyrównanie do siatki. W FLUXORA tak działa przyciąganie do skali i pulsy.'],
  ['Reese', 'Bas z mocno rozstrojonych pił, znany z drum and bass.'],
  ['Release', 'Wybrzmiewanie po puszczeniu nuty.'],
  ['Reverb', 'Pogłos, czyli odbicia dźwięku w pomieszczeniu.'],
  ['Rezonans', 'Podbicie wąskiego pasma, np. przy granicy filtra.'],
  ['Ring Modulation', 'Mnożenie dwóch sygnałów, które zostawia tylko sumy i różnice częstotliwości.'],
  ['Sesja', 'Nagranie w FLUXORA: ścieżki gestów i dźwięk.'],
  ['Stem', 'Osobny plik z jedną ścieżką utworu.'],
  ['Subbas', 'Najniższe tony, bardziej odczuwalne niż słyszalne.'],
  ['Supersaw', 'Wiele rozstrojonych pił granych naraz.'],
  ['Sustain', 'Poziom trzymanej nuty.'],
  ['Theremin', 'Instrument z 1920 roku, na którym gra się ruchem rąk bez dotykania.'],
  ['Tremolo', 'Szybkie falowanie głośności.'],
  ['Unison', 'Kilka kopii tego samego głosu granych jednocześnie.'],
  ['Vibrato', 'Szybkie falowanie wysokości.'],
  ['Wavetable', 'Zestaw widm, między którymi można płynnie przechodzić.'],
  ['Widmo', 'Rozkład energii dźwięku między niskie i wysokie częstotliwości.']
];
