import type { ChoiceId, FeatureId, ParamId } from '../ui/params.ts';

// Centralna baza opisów. Klucz = identyfikator parametru lub funkcji z src/ui/params.ts.
// Brak opisu dla nowego identyfikatora to błąd typów i błąd testu tests/help.test.mjs.

export interface HelpEntry {
  /** Co to jest. */
  d: string;
  /** Wpływ na dźwięk lub obraz. */
  fx: string;
  lo?: string;
  hi?: string;
  /** Przykład użycia. */
  ex: string;
  /** Sugerowane zakresy dla różnych brzmień. */
  range?: string;
  /** Współdziałanie z innymi parametrami. */
  with?: string;
}
export type HelpId = ParamId | ChoiceId | FeatureId;
export type HelpBase = Record<HelpId, HelpEntry>;

const h = (d: string, fx: string, lo: string, hi: string, ex: string, range?: string, w?: string): HelpEntry => ({
  d,
  fx,
  lo,
  hi,
  ex,
  range,
  with: w
});
const c = (d: string, fx: string, ex: string, w?: string): HelpEntry => ({ d, fx, ex, with: w });

export const HELP: HelpBase = {
  'patch.eng': c(
    'Sposób powstawania dźwięku w zaznaczonej warstwie.',
    'Dziewięć technik o różnej konstrukcji: od filtrowania fal, przez sumę sinusów, FM i mnożenie, po ziarna, model struny, perkusję i szum.',
    'Zmień technikę, a poniżej pojawią się jej własne parametry.',
    'Filtr, obwiednie, rezonans i modulacja działają z każdą techniką. Opis każdej z nich jest w instrukcji.'
  ),
  // --- oscylatory ---
  'patch.l1': h(
    'Poziom pierwszego oscylatora, głównego źródła dźwięku.',
    'Decyduje o sile podstawowej barwy.',
    'Słychać głównie pozostałe oscylatory i szum.',
    'Pierwsza fala dominuje.',
    'Ustaw 0%, aby usłyszeć, co wnoszą pozostałe fale.',
    'Zwykle 60–100%.',
    'Unison działa tylko na ten oscylator.'
  ),
  'patch.l2': h(
    'Poziom drugiego oscylatora.',
    'Dodaje warstwę w tej samej lub innej wysokości.',
    'Barwa jest prostsza.',
    'Brzmienie gęstnieje, a przy innym interwale robi się dwugłosowe.',
    'Dodaj falę oktawę niżej, aby pogrubić bas.',
    'Pogrubienie 20–40%, dwugłos 50–80%.',
    'Wysokość ustawiają Interwał i Detune osc. 2.'
  ),
  'patch.l3': h(
    'Poziom trzeciego oscylatora.',
    'Kolejna warstwa barwy, często suboktawa albo kwinta.',
    'Nie bierze udziału w brzmieniu.',
    'Wyraźnie słyszalny trzeci głos.',
    'Kwadrat oktawę niżej dodaje ciężaru leadowi.',
    'Suboktawa 30–60%.',
    'Wysokość ustawiają Interwał i Detune osc. 3.'
  ),
  'patch.o1': c(
    'Kształt fali pierwszego oscylatora.',
    'Sinus jest czysty, trójkąt miękki, piła jasna i pełna alikwotów, prostokąt pusty jak klarnet.',
    'Piła do smyczków i leadów, sinus do subbasu.',
    'Im jaśniejsza fala, tym więcej ma do zrobienia filtr.'
  ),
  'patch.o2': c(
    'Kształt fali drugiego oscylatora.',
    'Inna fala niż w pierwszym oscylatorze daje bogatszą mieszankę.',
    'Połącz piłę z prostokątem oktawę niżej.',
    'Słychać go dopiero, gdy Oscylator 2 ma poziom powyżej zera.'
  ),
  'patch.o3': c(
    'Kształt fali trzeciego oscylatora.',
    'Uzupełnia mieszankę, najczęściej dołem lub iskrą w górze.',
    'Sinus dwie oktawy wyżej imituje dzwoneczek.',
    'Słychać go dopiero, gdy Oscylator 3 ma poziom powyżej zera.'
  ),
  'patch.s2': h(
    'Odległość drugiego oscylatora od granej nuty, w półtonach (pt).',
    'Zamienia jedną nutę w interwał.',
    'Ujemne wartości dodają dół.',
    'Dodatnie wartości dodają górę.',
    '+7 daje kwintę, +12 oktawę, −12 suboktawę.',
    'Bas −12, power chord +7, organy +12 lub +19.',
    'Delikatne odchylenie ustawia Detune osc. 2.'
  ),
  'patch.s3': h(
    'Odległość trzeciego oscylatora od granej nuty, w półtonach (pt).',
    'Dodaje drugi interwał.',
    'Ujemne wartości dodają dół.',
    'Dodatnie wartości dodają górę.',
    'Ustaw osc. 2 na +4 i osc. 3 na +7: jeden palec zagra akord durowy.',
    'Najczęściej −12, 0, +7, +12.',
    'Nie zmienia się wraz ze skalą: interwał jest stały.'
  ),
  'patch.d2': h(
    'Bardzo małe odstrojenie drugiego oscylatora, w centach. 100 c to półton.',
    'Dwie prawie równe fale dudnią, co brzmi jak chór.',
    'Blisko zera dźwięk jest nieruchomy.',
    'Powyżej 20 c w obie strony słychać fałsz.',
    'Ustaw 7 c przy dwóch piłach.',
    'Ciepło 4–10 c, szeroko 12–20 c, honky-tonk 25 c i więcej.',
    'Działa razem z interwałem osc. 2.'
  ),
  'patch.d3': h(
    'Bardzo małe odstrojenie trzeciego oscylatora, w centach.',
    'Dodaje dudnienie i szerokość.',
    'Blisko zera dźwięk jest nieruchomy.',
    'Duże wartości brzmią fałszywie.',
    'Daj wartość przeciwną do osc. 2, np. +7 i −7.',
    'Zwykle od −15 do +15 c.',
    'Symetria z osc. 2 utrzymuje środek stroju.'
  ),
  'patch.uni': h(
    'Liczba kopii głównej fali granych naraz (Unison).',
    'Więcej kopii daje szeroki, gęsty dźwięk.',
    '1: pojedynczy, wyraźny głos.',
    '5–7: ściana dźwięku.',
    'Ustaw 7 i rozstrojenie 22 c, aby uzyskać supersaw.',
    'Bas 1–3, lead 3–7, pad 4–7.',
    'Wymaga Rozstrojenia. Każda kopia obciąża procesor, więc przy mocy Oszczędna jest ich mniej.'
  ),
  'patch.spr': h(
    'Odległość między skrajnymi kopiami Unison, w centach.',
    'Steruje siłą dudnienia.',
    'Kopie zlewają się w jeden ton.',
    'Dźwięk się rozjeżdża i traci dokładną wysokość.',
    'Zmień od 5 do 30 c, trzymając długą nutę.',
    'Pad 8–15 c, supersaw 18–28 c, Reese 30–40 c.',
    'Działa tylko, gdy Unison jest większy niż 1.'
  ),
  'patch.wid': h(
    'Rozłożenie kopii Unison lub ziaren między lewym i prawym kanałem.',
    'Poszerza obraz stereo.',
    'Wszystko gra ze środka.',
    'Kopie rozchodzą się na boki.',
    'Najlepiej słychać w słuchawkach.',
    'Bas 0–30%, pady 80–100%.',
    'Przy technice subtraktywnej wymaga Unison powyżej 1.'
  ),
  // --- addytywna ---
  'patch.set': c(
    'Zestaw proporcji, w jakich nastrojone są sinusy składowe.',
    'Decyduje, czy dźwięk przypomina strunę, piszczałkę, dzwon, sztabkę czy membranę. Proporcje niecałkowite brzmią metalicznie.',
    'Dzwon ma tercję molową, Nieparzyste brzmią pusto, Klaster zgrzyta.',
    'Liczbę składowych i ich wygaszanie ustawiają parametry obok.'
  ),
  'patch.aN': h(
    'Ile sinusów składa się na dźwięk.',
    'Więcej składowych to jaśniejsza i pełniejsza barwa.',
    '1–2: prawie czysty ton.',
    '9–12: pełna barwa układu.',
    'Dodawaj składowe po jednej, aby usłyszeć budowę dźwięku.',
    'Flet 2–3, kalimba 2, organy 9, dzwon 10.',
    'Układ może mieć mniej składowych niż ustawiona liczba.'
  ),
  'patch.aT': h(
    'Jak szybko wyższe składowe stają się cichsze.',
    'Działa jak regulacja jasności bez filtra.',
    'Wartości ujemne wzmacniają górę: szklisto.',
    'Góra znika, zostaje miękki ton.',
    'Ustaw 1,5 dla murmurando, −0,3 dla gongu.',
    'Dzwonki od −0,3 do 0,2, organy 0–0,5, łagodne pady 1–2.',
    'W trybie Barwa (oś Y) palec zmienia tę wartość na żywo.'
  ),
  'patch.aS': h(
    'Odsuwa wysokie składowe od równych proporcji.',
    'Dodaje nieharmoniczności znanej ze sztywnych strun.',
    'Czysty, równy strój.',
    'Dźwięk staje się metaliczny i lekko rozstrojony.',
    'Niewielka wartość ożywia fortepianopodobne brzmienia.',
    'Struny 0–0,4, efekty 1–2.',
    'Najsilniej działa przy dużej liczbie składowych.'
  ),
  'patch.aD': h(
    'O ile szybciej gasną wyższe składowe.',
    'Powyżej zera każda składowa dostaje własne wybrzmiewanie: atak jest jasny, a ogon ciemny.',
    '0: wszystkie trwają tak długo, jak trzymasz nutę.',
    'Góra znika w ułamku sekundy.',
    'Porównaj 0 i 0,5 na układzie Sztabka.',
    'Gong 0,05–0,1, dzwon 0,3, fortepian 0,5, marimba ponad 1.',
    'Czas bazowy ustawia Opadanie w obwiedni ADSR.'
  ),
  'patch.aB': h(
    'Dubluje pierwszych pięć składowych lekko odstrojoną kopią.',
    'Daje powolne pulsowanie głośności, jak w misie tybetańskiej.',
    '0: brak dubli.',
    'Szybkie, nerwowe dudnienie.',
    'Przytrzymaj niską nutę i ustaw 2 c.',
    'Misy 1–3 c, fortepian 1 c, chór 5–8 c.',
    'Im wyższa nuta, tym szybciej pulsuje.'
  ),
  // --- FM ---
  'patch.alg': c(
    'Sposób połączenia dwóch modulatorów (M) z nośnymi (N).',
    'M1 + M2 → N sumuje modulacje. M2 → M1 → N tworzy kaskadę o ostrej barwie. Dwie pary grają dwa niezależne dźwięki.',
    'Elektryczne pianino to Dwie pary, szklany pluck to kaskada.',
    'Bez głębokości FM 2 algorytm nie ma znaczenia.'
  ),
  'patch.fmI': h(
    'Jak mocno pierwszy modulator odchyla częstotliwość nośnej.',
    'Więcej głębokości to więcej alikwotów.',
    'Prawie czysty sinus.',
    'Ostro, metalicznie, na końcu hałas.',
    'Przesuń od 0 do 3, trzymając nutę.',
    'Pianino 0,4–0,8, dzwon 1–2, bas 2–3, hałas powyżej 4.',
    'Charakter zależy od Proporcji FM 1. W trybie Barwa steruje nią też oś Y.'
  ),
  'patch.fmR': h(
    'Częstotliwość modulatora względem granej nuty.',
    'Liczby całkowite brzmią harmonicznie, ułamkowe metalicznie.',
    'Poniżej 1 pojawia się ton niższy od granej nuty.',
    'Wysokie wartości dają dzwoniącą górę.',
    '1 = bas, 2 = klarnet, 3,5 = dzwon rurowy, 14 = iskra pianina.',
    'Harmonicznie 1, 2, 3, 4. Metalicznie 1,41, 2,76, 3,5.',
    'Bez Głębokości FM 1 zmiana nie jest słyszalna.'
  ),
  'patch.fm2I': h(
    'Głębokość drugiego modulatora.',
    'Dodaje drugą warstwę modulacji.',
    'Działa tylko pierwszy modulator.',
    'Barwa robi się złożona i agresywna.',
    'Niewielka wartość przy proporcji 14 dodaje dzwoneczek do ataku.',
    'Detal 0,1–0,4, barwa 0,5–1,5.',
    'Rola zależy od Algorytmu FM.'
  ),
  'patch.fm2R': h(
    'Częstotliwość drugiego modulatora względem granej nuty.',
    'Zmienia rodzaj dodanych alikwotów.',
    'Niskie wartości dodają chropowatość.',
    'Wysokie wartości dodają iskry.',
    'Połącz 1 w pierwszym i 14 w drugim modulatorze.',
    'Całkowite do melodii, ułamkowe do efektów.',
    'Wymaga Głębokości FM 2 powyżej zera.'
  ),
  'patch.c2R': h(
    'Wysokość drugiej nośnej w algorytmie Dwie pary.',
    'Dodaje drugi ton, np. oktawę.',
    'Poniżej 1: ton niższy.',
    'Powyżej 1: ton wyższy.',
    'Ustaw 2, aby dodać oktawę.',
    'Najczęściej 0,5, 1, 2 lub 3.',
    'Działa tylko w algorytmie Dwie pary.'
  ),
  'patch.fmE': h(
    'Jaka część modulacji FM zanika po uderzeniu.',
    'Tworzy jasny atak i czysty ogon.',
    'Barwa jest stała przez całą nutę.',
    'Po chwili zostaje prawie czysty sinus.',
    'Bas FM: 90% i Opadanie modulacji 0,2 s.',
    'Pady 0–30%, pianino 80%, pluck 100%.',
    'Tempo ustawia Opadanie modulacji, poziom końcowy Podtrzymanie modulacji.'
  ),
  // --- ring ---
  'patch.rmM': c(
    'Sposób mnożenia fali przez modulator.',
    'Ring Modulation usuwa oryginalny ton i zostawia sumy oraz różnice częstotliwości. AM zachowuje ton i dodaje do niego wstęgi boczne.',
    'Ring do dzwonów i robotów, AM do chropowatych smyczków i głosów.',
    'Siłę ustawia Głębokość mnożenia.'
  ),
  'patch.rmR': h(
    'Częstotliwość modulatora względem granej nuty.',
    'Przy bardzo małych wartościach słychać pulsowanie, przy większych nową barwę.',
    'Poniżej 0,1: tremolo i warkot.',
    'Powyżej 2: wysokie, metaliczne składowe.',
    'Ustaw 0,5 dla gardłowej chropowatości, 1,41 dla zgrzytu.',
    'Silnik 0,05–0,2, głos 0,5, dzwon 1,4–2,5.',
    'Liczby całkowite dają dźwięk w stroju.'
  ),
  'patch.rmD': h(
    'Siła mnożenia.',
    'Im więcej, tym dalej od oryginalnej fali.',
    'Słychać zwykły oscylator.',
    'Przy Ring Modulation oryginalny ton znika.',
    'Porównaj 30% i 100%.',
    'Subtelnie 20–40%, efekt 80–100%.',
    'Zależy od Rodzaju mnożenia.'
  ),
  // --- wavetable ---
  'patch.wt': c(
    'Zestaw czterech widm, między którymi płynnie przechodzi pozycja.',
    'Każda tablica ma własny charakter: od zmiennego prostokąta po samogłoski i rzadkie, cyfrowe harmoniczne.',
    'PWM do klasycznych strun, Wokalna do mówiących basów.',
    'Ruch zapewnia Pozycja, LFO albo obwiednia w macierzy modulacji.'
  ),
  'patch.pos': h(
    'Miejsce odczytu w tablicy fal albo w nagraniu ziaren.',
    'Zmienia widmo lub fragment materiału.',
    'Pierwsze widmo lub początek materiału.',
    'Ostatnie widmo lub koniec materiału.',
    'W macierzy połącz LFO 1 z Pozycją.',
    'Cały zakres jest użyteczny.',
    'W trybie Barwa palec przesuwa pozycję po osi Y.'
  ),
  // --- granularna ---
  'patch.gs': c(
    'Materiał pocięty na ziarna. Powstaje w aplikacji, nie z nagrań.',
    'Chór i Smyczki trzymają wysokość, Szkło dzwoni, Powietrze szumi, Sygnały piszczą jak krótkofalówka.',
    'Szkło z krótkim ziarnem daje iskry, Smyczki z długim dają klawisze taśmowe.',
    'Charakter zależy od długości i gęstości ziaren.'
  ),
  'patch.gD': h(
    'Liczba ziaren na sekundę.',
    'Decyduje, czy słychać pojedyncze drobiny, czy ciągły dźwięk.',
    'Rozsypane, osobne ziarna.',
    'Gładka, gęsta tekstura.',
    'Zejdź do 5, aby usłyszeć krople.',
    'Krople 4–8, chmura 15–25, ciągły ton 30 i więcej.',
    'Pomnóż przez Długość ziarna: powyżej 1 ziarna się zachodzą. Duża gęstość obciąża telefon.'
  ),
  'patch.gS': h(
    'Czas trwania pojedynczego ziarna.',
    'Krótkie ziarna brzmią jak iskry, długie zachowują barwę materiału.',
    'Trzaski i iskry.',
    'Rozmyty, płynny dźwięk.',
    'Porównaj 30 ms i 300 ms na źródle Szkło.',
    'Iskry 20–50 ms, chmura 100–200 ms, pad 250 ms i więcej.',
    'Przy małej gęstości krótkie ziarna zostawiają ciszę.'
  ),
  'patch.gJ': h(
    'Jak losowo wybierane jest miejsce w materiale.',
    'Dodaje zmienności.',
    'Powtarza się ten sam fragment.',
    'Każde ziarno pochodzi z innego miejsca.',
    'Mała wartość daje efekt zamrożenia dźwięku.',
    'Zamrożenie 0–15%, ruch 40–80%.',
    'Środek wyznacza Pozycja.'
  ),
  'patch.gO': h(
    'Szansa, że ziarno zagra oktawę lub kwintę dalej.',
    'Dodaje migotania w innych rejestrach.',
    'Wszystkie ziarna w granej wysokości.',
    'Dźwięk rozsypuje się po oktawach.',
    'Dodaj 40% do źródła Chór.',
    'Subtelnie 10–25%, deszcz 60–100%.',
    'Skoki nie wychodzą poza oktawę i kwintę, więc pasują do skali.'
  ),
  // --- struna ---
  'patch.sB': h(
    'Jasność modelu struny.',
    'Określa, ile wysokich składowych ma szarpnięcie i jak szybko gasną.',
    'Nylon, palec, stłumienie.',
    'Stal, kostka, brzęk.',
    'Zmień z 35% na 90% przy tym samym instrumencie.',
    'Bas 25–40%, nylon 40%, stal 80–90%, klawesyn 100%.',
    'W trybie Barwa steruje nią też oś Y.'
  ),
  'patch.sD': h(
    'Jak długo drga struna.',
    'Steruje stratami w pętli modelu.',
    'Krótkie pizzicato.',
    'Kilkusekundowe wybrzmienie.',
    '20% dla pizzicato, 85% dla harfy.',
    'Pizzicato 15–30%, gitara 60–80%, tanpura 100%.',
    'Puszczenie palca i tak kończy dźwięk według Wybrzmiewania.'
  ),
  'patch.sP': h(
    'Punkt, w którym struna jest szarpana, jako część jej długości.',
    'Wycina część alikwotów.',
    'Przy mostku: cienko i ostro.',
    'Pośrodku: okrągło, jak harfa.',
    'Porównaj 5% i 50%.',
    'Klawesyn 7%, gitara 15–25%, harfa 40–50%.',
    'Najlepiej słychać przy dużej Jasności struny.'
  ),
  // --- perkusyjna ---
  'patch.pD': h(
    'O ile oktaw wysokość opada po uderzeniu.',
    'Daje charakterystyczny cios bębna.',
    'Ujemne wartości: wysokość skacze w górę, jak kropla.',
    'Laserowy zjazd.',
    'Stopa 2,4 okt. w 70 ms, kropla −1,3 okt.',
    'Werbel 0,5–1, stopa 2–3, laser 4.',
    'Tempo ustawia Czas spadku.'
  ),
  'patch.pT': h(
    'Jak szybko wysokość dochodzi do granej nuty.',
    'Krótki czas to klik, długi to zjazd.',
    'Suche kliknięcie.',
    'Słyszalne glissando.',
    'Ustaw 0,5 s dla filmowego uderzenia.',
    'Stopa 40–90 ms, tom 120 ms, efekt 300–600 ms.',
    'Bez Spadku wysokości nie ma efektu.'
  ),
  'patch.pN': h(
    'Ilość szumu w uderzeniu.',
    'Dodaje sprężyny werbla, pałkę lub szelest talerza.',
    'Sam ton.',
    'Szum dominuje.',
    'Werbel: 95% i Opadanie modulacji 0,3 s.',
    'Stopa 5–15%, tom 20%, werbel 80–100%.',
    'Długość szumu ustawia Opadanie modulacji.'
  ),
  'patch.pC': h(
    'Środek pasma szumu uderzenia.',
    'Niski szum dudni, wysoki syczy.',
    'Głuche tąpnięcie.',
    'Syk talerza.',
    'Ustaw 8 kHz dla hi-hatu.',
    'Stopa 1–3 kHz, werbel 2 kHz, talerz 7–9 kHz.',
    'Wymaga Szumu uderzenia powyżej zera.'
  ),
  'patch.pM': h(
    'Poziom sześciu nieharmonicznych prostokątów.',
    'Dodaje blaszany dźwięk talerza.',
    'Brak metalu.',
    'Wyraźny talerz lub krowi dzwonek.',
    'Połącz ze szumem 8 kHz.',
    'Talerz 80–100%, zgrzyt 20–40%.',
    'Sześć oscylatorów obciąża procesor.'
  ),
  // --- szum ---
  'patch.smS': h(
    'Miejsce, od którego gra sampel.',
    'Odcina początek nagrania.',
    'Od samego początku.',
    'Zostaje tylko końcówka.',
    'Odetnij wdech przed słowem.',
    'Ustaw tuż przed uderzeniem.',
    'Możesz przeciągnąć lewą krawędź na wykresie. Przy osi Y ustawionej na Barwę palec przesuwa start.'
  ),
  'patch.smE': h(
    'Miejsce, w którym sampel się kończy.',
    'Skraca nagranie.',
    'Krótki wycinek.',
    'Cały sampel.',
    'Zostaw samą samogłoskę i włącz pętlę.',
    'Uderzenia 0,1–0,5 s, pętle od 0,2 s.',
    'Możesz przeciągnąć prawą krawędź na wykresie.'
  ),
  'patch.smT': h(
    'Przesunięcie wysokości sampla w półtonach.',
    'Dopasowuje sampel do nut na ekranie.',
    'Niżej i wolniej.',
    'Wyżej i szybciej.',
    'Jeśli sampel gra nie tę nutę, przesuwaj po jednym półtonie.',
    'Zwykle od −12 do +12.',
    'Aplikacja sama próbuje rozpoznać nutę przy wczytaniu.'
  ),
  'patch.smC': h(
    'Drobne dostrojenie sampla w centach.',
    'Usuwa lekki fałsz.',
    'Trochę niżej.',
    'Trochę wyżej.',
    'Porównaj z metronomem albo drugą warstwą.',
    'Zwykle od −30 do +30 c.',
    'Większe zmiany ustawia Strojenie sampla.'
  ),
  'patch.smM': c(
    'Jak palec odtwarza sampel.',
    '„Od początku” uderza wycinek jak klawisz. „Ziarna” składają dźwięk z krótkich okruchów: wysokość palca na ekranie wybiera miejsce w nagraniu.',
    'Włącz ziarna, przytrzymaj palec i powoli przesuwaj go w górę: nagranie rozciąga się w czasie.',
    'Rozmiar, gęstość i rozrzut ziaren działają tylko w trybie „Ziarna”.'
  ),
  'patch.smL': c(
    'Czy sampel gra raz, czy w kółko.',
    'Pętla trwa, dopóki trzymasz palec. Złącze jest wygładzone, żeby nie trzaskało.',
    'Pętla z krótkiej samogłoski daje chór.',
    'Długość pętli wyznaczają Początek i Koniec sampla.'
  ),
  'patch.smV': c(
    'Kierunek odtwarzania.',
    'Od tyłu dźwięk narasta i urywa się.',
    'Talerz od tyłu buduje napięcie przed akcentem.',
    'Odwracany jest tylko wybrany wycinek.'
  ),
  'patch.smK': c(
    'Czy ruch palca zmienia wysokość sampla.',
    'Za palcem gra melodie. Stała odtwarza nagranie zawsze tak samo.',
    'Stała pasuje do perkusji i mowy.',
    'Gdy aplikacja nie rozpozna nuty, wybiera Stałą.'
  ),
  'patch.noise': h(
    'Szum dodany do instrumentu, strojony do granej nuty.',
    'Daje oddech, smyczek lub powietrze.',
    'Czysty dźwięk.',
    'Szum zagłusza ton.',
    '5% dodaje realizmu smyczkom, 16% zamienia falę w dmuchany flet.',
    'Smyczki 3–8%, flet 10–20%, efekty powyżej 30%.',
    'Szybki ruch palca go wzmacnia. Barwę ustawiają Rodzaj i Skupienie szumu.'
  ),
  'patch.nk': c(
    'Charakter źródła szumu.',
    'Biały syczy, różowy jest zrównoważony, brązowy dudni. Iskry i Trzaski są przerywane, Radiowy waha się jak stacja.',
    'Różowy do wiatru, Trzaski do ognia, Radiowy do krótkofalówki.',
    'W innych technikach działa przez Domieszkę szumu.'
  ),
  'patch.nQ': h(
    'Szerokość pasma przepuszczanego szumu.',
    'Im węższe pasmo, tym wyraźniejsza wysokość.',
    'Szeroki szum bez wysokości.',
    'Prawie czysty, rozedrgany ton.',
    'Ustaw 25 i zagraj melodię szumem.',
    'Wiatr 1–7, flet 20–30, pad 40–50.',
    'Pasmo podąża za palcem.'
  ),
  'patch.nR': h(
    'Nieprzefiltrowany szum dodany do strojonego.',
    'Dodaje szelest w całym paśmie.',
    'Słychać tylko strojony szum.',
    'Wysokość nuty znika.',
    'Ustaw 90% dla ognia.',
    'Melodie 0–10%, efekty 50–100%.',
    'Dotyczy tylko techniki Szum.'
  ),
  // --- obwiednie ---
  'patch.a': h(
    'Czas narastania głośności po dotknięciu (Attack).',
    'Decyduje, czy dźwięk uderza, czy wpływa.',
    'Natychmiastowe uderzenie.',
    'Powolne wejście.',
    'Ustaw 0,5 s na dowolnej pile, a zamieni się w pad.',
    'Perkusja i pluck 2–5 ms, lead 5–30 ms, smyczki 0,1–0,3 s, pad 0,5–2 s.',
    'Warstwa może go pomnożyć, a tryb gry wydłużyć.'
  ),
  'patch.d': h(
    'Czas opadania od szczytu do poziomu podtrzymania (Decay).',
    'Kształtuje początek nuty.',
    'Krótki, suchy akcent.',
    'Dźwięk długo cichnie.',
    'Przy podtrzymaniu 0% to cała długość dźwięku.',
    'Pluck 0,1–0,5 s, marimba 0,5 s, fortepian 1,5–2 s, dzwon 3 s i więcej.',
    'Przy podtrzymaniu 100% nie ma znaczenia.'
  ),
  'patch.s': h(
    'Głośność trzymanej nuty po opadnięciu (Sustain).',
    'Rozróżnia dźwięki uderzane od ciągłych.',
    '0%: dźwięk sam gaśnie, mimo że trzymasz palec.',
    '100%: trwa z pełną siłą.',
    'Porównaj organy (100%) i marimbę (0%).',
    'Uderzane 0%, klawisze 10–50%, ciągłe 80–100%.',
    'Czas dojścia ustawia Opadanie.'
  ),
  'patch.r': h(
    'Czas cichnięcia po oderwaniu palca (Release).',
    'Łączy lub rozdziela kolejne nuty.',
    'Dźwięk urywa się.',
    'Nuty zachodzą na siebie.',
    'Krótkie wartości pomagają w szybkich melodiach.',
    'Bas 0,1–0,2 s, klawisze 0,3 s, pady 1,5–4 s.',
    'Długie wybrzmiewanie zwiększa liczbę grających głosów.'
  ),
  'patch.ma': h(
    'Czas narastania obwiedni modulacji.',
    'Opóźnia wejście FM i połączeń z macierzy.',
    'Modulacja od razu na maksimum.',
    'Narasta nawet kilka sekund.',
    '5 s z połączeniem Obwiednia → Pozycja buduje napięcie.',
    'Uderzenia 2–10 ms, narastania 1–6 s.',
    'Działa tylko z Obwiednią FM, macierzą modulacji albo szumem uderzenia.'
  ),
  'patch.md': h(
    'Czas opadania obwiedni modulacji.',
    'Określa, jak długo trwa jasny atak FM, ruch z macierzy i szum uderzenia.',
    'Krótkie kliknięcie barwy.',
    'Powolna zmiana barwy.',
    'Bas FM 0,2 s, dzwon 2,4 s.',
    'Pluck 0,1 s, pianino 0,5 s, dzwon 2 s i więcej.',
    'Zobacz Obwiednia FM i Macierz modulacji.'
  ),
  'patch.ms': h(
    'Poziom, na którym zatrzymuje się obwiednia modulacji.',
    'Ustala barwę trzymanej nuty.',
    'Modulacja znika zupełnie.',
    'Zostaje pełna.',
    'Ustaw 100% przy długim ataku, aby zmiana się utrzymała.',
    'Uderzenia 0–10%, narastania 100%.',
    'Działa razem z Atakiem i Opadaniem modulacji.'
  ),
  // --- filtr ---
  'patch.ft': c(
    'Rodzaj filtra w głosie.',
    'Dolnoprzepustowy usuwa górę, górnoprzepustowy dół, pasmowy zostawia środek.',
    'Dolnoprzepustowy do większości brzmień, górnoprzepustowy do klawesynu i iskier, pasmowy do efektu telefonu.',
    'Punkt działania wyznacza Częstotliwość filtra.'
  ),
  'patch.f24': c(
    'Stromość filtra.',
    '12 dB działa łagodnie, 24 dB odcina mocniej i brzmi bardziej analogowo.',
    '24 dB do basów i pluck, 12 dB do padów.',
    'Przy 24 dB rezonans jest wyraźniejszy.'
  ),
  'patch.cut': h(
    'Częstotliwość, od której filtr zaczyna działać (Cutoff).',
    'Najważniejsza regulacja jasności.',
    'Przy filtrze dolnoprzepustowym ciemno i głucho.',
    'Jasno, pełne widmo.',
    'Przesuń od 200 Hz do 5 kHz na pile.',
    'Bas 200–800 Hz, pad 600–2500 Hz, lead 2–6 kHz.',
    'Przesuwają ją też oś Y, obwiednia filtra, LFO i Filtr warstwy.'
  ),
  'patch.res': h(
    'Podbicie tuż przy częstotliwości filtra.',
    'Dodaje gwizdu i charakteru.',
    'Neutralnie.',
    'Filtr śpiewa własnym tonem.',
    'Ustaw 14 i poruszaj palcem w górę i w dół.',
    'Naturalnie 0,5–2, analogowo 3–8, acid 12–17.',
    'Z przesterem szybko robi się ostry.'
  ),
  'patch.track': h(
    'Jak mocno filtr podąża za wysokością nuty.',
    'Wyrównuje jasność niskich i wysokich nut.',
    'Filtr stoi: wysokie nuty brzmią ciemniej.',
    'Każda nuta ma podobną jasność.',
    'Ustaw 0% dla talerzy i szumów.',
    'Melodie 40–80%, perkusja 0%.',
    'Działa razem z Częstotliwością filtra.'
  ),
  'patch.fenv': h(
    'O ile oktaw filtr otwiera się po dotknięciu.',
    'Daje akcent „bow” lub „plum”.',
    'Filtr się nie rusza.',
    'Mocne, jasne uderzenie.',
    '4 oktawy i krótkie opadanie dają elektroniczny pluck.',
    'Pad 0–1, dęte 2, pluck 3–4,5.',
    'Czas ustawiają Atak i Opadanie filtra.'
  ),
  'patch.fa': h(
    'Jak szybko otwiera się filtr.',
    'Wolny atak przypomina zadęcie.',
    'Natychmiastowe otwarcie.',
    'Barwa rozjaśnia się stopniowo.',
    '90 ms dla syntezatorowej blachy.',
    'Pluck 2–5 ms, dęte 60–120 ms, gong 0,5 s.',
    'Wymaga Obwiedni filtra powyżej zera.'
  ),
  'patch.fd': h(
    'Jak szybko filtr się zamyka. Zero oznacza czas taki jak w ADSR.',
    'Kształtuje długość akcentu.',
    'Używa Opadania z obwiedni głośności.',
    'Filtr zamyka się kilka sekund.',
    '0,13 s dla gumowego basu.',
    'Pluck 0,1–0,2 s, bas 0,2–0,5 s, pad 1 s i więcej.',
    'Wymaga Obwiedni filtra powyżej zera.'
  ),
  'patch.fs': h(
    'Jak otwarty zostaje filtr przy trzymanej nucie.',
    'Decyduje o jasności po ataku.',
    'Wraca do Częstotliwości filtra.',
    'Pozostaje w pełni otwarty.',
    '55% utrzymuje blask sekcji dętej.',
    'Pluck 0%, dęte 50%, lead 20–40%.',
    'Wymaga Obwiedni filtra powyżej zera.'
  ),
  // --- korpus ---
  'patch.body': c(
    'Zestaw rezonansów, przez które przechodzi warstwa.',
    'Naśladuje ogólne cechy pudła, rury, blachy, czary albo ust. To uproszczone modele, a nie wierne kopie instrumentów.',
    'Skrzypce na pile dają smyczek, Głos daje chór, Głośniczek daje radio.',
    'Proporcję ustawia Udział rezonansu.'
  ),
  'patch.bm': h(
    'Proporcja sygnału przez rezonans do sygnału bezpośredniego.',
    'Wzmacnia charakter korpusu.',
    'Słychać samo źródło.',
    'Słychać prawie wyłącznie rezonans.',
    'Przy korpusie Głos ustaw 100%, aby usłyszeć samogłoskę.',
    'Delikatnie 20–40%, chór i radio 90–100%.',
    'Bez wybranego korpusu nie działa.'
  ),
  'patch.vow': h(
    'Samogłoska formowana przez korpus Głos.',
    'Przesuwa trzy formanty od A przez E, I, O do U.',
    'Otwarte A.',
    'Zamknięte U.',
    'W trybie gry z osią Y na Barwie palec sam zmienia samogłoskę.',
    'A 0, E 1, I 2, O 3, U 4.',
    'Działa tylko przy korpusie Głos.'
  ),
  'patch.drv': h(
    'Przesterowanie samej warstwy, przed efektami.',
    'Dodaje alikwotów i zagęszcza.',
    'Czysto.',
    'Mocny przester, jak wzmacniacz gitarowy.',
    'Ustaw 100% na instrumencie Gitara elektr..',
    'Ciepło 10–25%, organy 30%, gitara 80–100%.',
    'Każda warstwa przesterowuje się osobno. Przester w efektach obejmuje wszystkie naraz.'
  ),
  'patch.shift': h(
    'Rejestr instrumentu w oktawach.',
    'Przenosi instrument niżej lub wyżej bez zmiany skali.',
    'Głęboki dół.',
    'Wysoka góra.',
    'Basy mają −2, dzwonki +1.',
    'Bas −2, melodia 0, ozdobniki +1 lub +2.',
    'Transpozycja warstwy dodaje się do tej wartości.'
  ),
  // --- modulacja ---
  'patch.vibD': h(
    'Głębokość okresowego falowania wysokości, w centach.',
    'Ożywia trzymaną nutę.',
    'Wysokość nieruchoma.',
    'Wyraźne, operowe falowanie.',
    '24 c na smyczkach, 14 c na flecie.',
    'Subtelnie 4–10 c, solo 12–25 c, efekt powyżej 40 c.',
    'Kręcenie palcem dodaje vibrato niezależnie od tej wartości.'
  ),
  'patch.vibR': h(
    'Szybkość vibrata.',
    'Wolne brzmi jak fala, szybkie nerwowo.',
    'Powolne kołysanie.',
    'Drżenie.',
    'Ustaw 5,5 Hz, aby zabrzmiało naturalnie.',
    'Głos i smyczki 5–6 Hz, theremin 5,8 Hz.',
    'Bez głębokości Vibrato nie słychać zmiany.'
  ),
  'patch.lfoT': c(
    'Kształt pierwszego generatora wolnych zmian (LFO).',
    'Sinus i trójkąt płyną, piła narasta i spada, prostokąt przeskakuje między dwiema wartościami.',
    'Prostokąt na wysokość daje udawany akord jak w starych grach.',
    'Cele ustawiasz suwakami LFO 1 i w macierzy.'
  ),
  'patch.lfoR': h(
    'Tempo LFO 1.',
    'Określa szybkość wszystkich jego modulacji.',
    'Zmiana trwa kilkanaście sekund.',
    'Szybkie drżenie.',
    '0,2 Hz na filtr daje oddech, 11 Hz na głośność daje tremolo.',
    'Oddech 0,1–0,4 Hz, wobble 2–5 Hz, tremolo 5–12 Hz.',
    'Nie jest zsynchronizowane z BPM.'
  ),
  'patch.lfoF': h(
    'O ile oktaw LFO 1 porusza filtrem.',
    'Barwa faluje.',
    'Filtr stoi.',
    'Mocne „wow-wow”.',
    '1,5 okt. przy 3 Hz dla psychodelii.',
    'Pad 0,3–0,8, wobble 1,5–3.',
    'Najlepiej słychać przy filtrze ustawionym w środku pasma.'
  ),
  'patch.lfoA': h(
    'Jak głęboko LFO 1 ścisza dźwięk (tremolo).',
    'Głośność pulsuje.',
    'Stała głośność.',
    'Dźwięk prawie znika w dołkach.',
    '85% przy 11,5 Hz dla smyczków tremolo.',
    'Pianino elektryczne 15–30%, tremolo 60–90%.',
    'Kształt prostokątny daje bramkowanie.'
  ),
  'patch.lfoP': h(
    'Jak mocno LFO 1 odchyla wysokość, w centach.',
    'Od pływania taśmy po syrenę.',
    'Stabilny strój.',
    'Wysokość wyraźnie wędruje.',
    '18 c przy 0,7 Hz dla kasety.',
    'Taśma 8–25 c, efekt powyżej 100 c.',
    'Do większych zmian użyj macierzy: LFO → Wysokość.'
  ),
  'patch.l2T': c(
    'Kształt drugiego generatora wolnych zmian.',
    'Działa jak LFO 1, ale steruje wyłącznie przez macierz modulacji.',
    'Piła daje powtarzające się narastanie.',
    'Bez połączenia w macierzy LFO 2 nie robi nic.'
  ),
  'patch.l2R': h(
    'Tempo LFO 2.',
    'Drugi, niezależny rytm zmian.',
    'Zmiana trwa nawet minutę.',
    'Szybkie drżenie.',
    'Ustaw wolniej niż LFO 1, aby ruch się nie powtarzał.',
    'Ambient 0,05–0,2 Hz, efekty 3–8 Hz.',
    'Wymaga połączenia w macierzy modulacji.'
  ),
  // --- warstwa ---
  'layer.zone': c(
    'Miejsce na ekranie lub palec, który uruchamia warstwę.',
    'Decyduje o tym chwila dotknięcia. Przesuwanie palca nie zmienia warstw.',
    'Bas na lewej połowie, pianino na prawej. Albo palec 1 gra burdon, palec 2 melodię.',
    'Jeśli żadna warstwa nie obejmuje miejsca dotyku, nie usłyszysz dźwięku.'
  ),
  'layer.gain': h(
    'Poziom warstwy w miksie.',
    'Ustala proporcje między instrumentami.',
    'Warstwa w tle lub cisza.',
    'Warstwa na pierwszym planie.',
    'Dzwon nad padem ustaw na 40%.',
    'Główna 100%, tło 30–60%.',
    'Limiter pilnuje sumy, ale zbyt głośne warstwy będą się zagłuszać.'
  ),
  'layer.pan': h(
    'Położenie warstwy między lewym i prawym kanałem.',
    'Rozdziela instrumenty w przestrzeni.',
    'Lewa strona (L).',
    'Prawa strona (P).',
    'Pad lekko w lewo, dzwon w prawo.',
    'Bas w środku, dodatki 20–40 na boki.',
    'Dodaje się do pozycji palca, która też przesuwa dźwięk.'
  ),
  'layer.trans': h(
    'Przesunięcie warstwy w półtonach.',
    'Dodaje interwał do całej warstwy.',
    'Niżej.',
    'Wyżej.',
    '−12 dla basu pod melodią, +12 dla iskry.',
    'Bezpiecznie −12, +7, +12.',
    'Interwał jest stały, więc +3 lub +4 może wyjść poza skalę.'
  ),
  'layer.cut': h(
    'Przesunięcie filtra warstwy w oktawach.',
    'Szybko rozjaśnia lub chowa instrument.',
    'Ciemniej, dalej.',
    'Jaśniej, bliżej.',
    '−1,5 chowa pad za melodią.',
    'Zwykle od −2 do +2.',
    'Dodaje się do filtra instrumentu i osi Y.'
  ),
  'layer.att': h(
    'Mnożnik czasu ataku tej warstwy.',
    'Zmienia wejście bez edycji instrumentu.',
    'Szybsze wejście.',
    'Wolniejsze wejście.',
    '×5 na smyczkach tworzy tło, które dopływa po melodii.',
    '×0,5 do ×5.',
    'Mnoży Atak instrumentu. Przy bardzo krótkim ataku różnica jest mała.'
  ),
  'layer.rel': h(
    'Mnożnik czasu wybrzmiewania tej warstwy.',
    'Wydłuża lub skraca ogon.',
    'Krótkie cięcie.',
    'Długi ogon.',
    '×3 na dzwonie, ×0,5 na basie.',
    '×0,5 do ×3.',
    'Mnoży Wybrzmiewanie instrumentu.'
  ),
  // --- gra ---
  'perf.y': c(
    'Co zmienia ruch palca w górę i w dół.',
    'Głośność gra jak theremin, Filtr rozjaśnia, Barwa zmienia samą technikę (FM, pozycję, samogłoskę, jasność struny), Vibrato faluje.',
    'Barwa z chórem zamienia ekran w przestrzeń samogłosek.',
    'W trybie Rhythm oś Y dodatkowo zagęszcza pulsy.'
  ),
  'perf.snap': h(
    'Siła, z jaką palec przyciągają nuty skali.',
    'Decyduje o czystości i płynności wysokości.',
    '0%: ciągła wysokość, jak theremin.',
    '100%: zawsze czysta nuta.',
    '60% pozwala wpaść w nutę i się z niej ześlizgnąć.',
    'Theremin 0%, swobodnie 50–70%, melodie 95–100%.',
    'Zestaw nut wyznacza Skala.'
  ),
  'perf.dyn': h(
    'Wpływ szybkości palca na głośność i jasność.',
    'Szybkie ruchy brzmią mocniej.',
    'Szybkość nie ma znaczenia.',
    'Spoczywający palec gra cicho, szybki głośno.',
    'Ustaw 90% i graj krótkimi machnięciami.',
    'Pady 10–25%, melodie 40–60%, perkusja 60% i więcej.',
    'Działa razem z osią Y.'
  ),
  'perf.swirl': h(
    'Siła modulacji przy kręceniu kółek palcem.',
    'Dodaje vibrato, głębokość FM i ruch pozycji tablicy fal.',
    'Kółka nic nie zmieniają.',
    'Kręcenie mocno skręca dźwięk.',
    'Przytrzymaj nutę i rysuj małe kółka.',
    'Subtelnie 20–50%, efekty 100–200%.',
    'Najciekawiej na technikach FM i Wavetable.'
  ),
  'perf.glide': h(
    'Czas płynnego przejścia do nowej wysokości (Portamento).',
    'Wygładza ruch między nutami.',
    'Nuty przeskakują.',
    'Długi ślizg.',
    '0,5 s dla grawitacyjnych zjazdów.',
    'Klawisze 4–30 ms, lead 50–100 ms, efekty 0,2–1 s.',
    'Nowe dotknięcie zaczyna od poprzedniej wysokości, jeśli czas przekracza 30 ms.'
  ),
  'perf.att': h(
    'Czas dodawany do ataku każdego instrumentu.',
    'Zamienia uderzane dźwięki w wpływające.',
    'Atak taki jak w instrumencie.',
    'Wszystko narasta powoli.',
    'Tryb Ambient dodaje 0,35 s.',
    'Granie 0 s, tła 0,3–1 s.',
    'Sumuje się z Atakiem. Przy instrumentach, które same gasną, może je prawie uciszyć.'
  ),
  'perf.rel': h(
    'Czas dodawany do wybrzmiewania każdego instrumentu.',
    'Łączy nuty w płynną całość.',
    'Wybrzmiewanie jak w instrumencie.',
    'Każda nuta długo zostaje.',
    'Tryb Ambient dodaje 1,6 s.',
    'Melodie 0–0,3 s, ambient 1–3 s.',
    'Długie ogony zajmują głosy.'
  ),
  'perf.beat': h(
    'Głośność prostego bębna, który towarzyszy pulsom.',
    'Dodaje stopę, werbel i hi-hat.',
    'Same pulsy instrumentu.',
    'Mocny rytm.',
    'Ustaw 0%, gdy warstwy to już perkusja.',
    'Tło 20–40%, klub 70–100%.',
    'Gra tylko, gdy Pulsy w tempie są włączone i trzymasz palec.'
  ),
  'perf.gate': c(
    'Trzymany palec gra powtarzane uderzenia w tempie BPM.',
    'Oś Y wybiera gęstość: ćwierćnuty, ósemki, rytm 3-3-2, szesnastki.',
    'Przytrzymaj trzy palce na różnej wysokości, aby uzyskać trzy rytmy.',
    'Tempo ustawia BPM. Długość uderzenia zależy od Opadania.'
  ),
  'perf.strum': c(
    'Przesunięcie palca na następną nutę uderza ją od nowa.',
    'Zamiast ślizgu słychać kolejne struny lub sztabki.',
    'Włącz z harfą i przeciągnij palcem przez ekran.',
    'Nie działa razem z Pulsami w tempie.'
  ),
  hold: c(
    'Nuta gra dalej po oderwaniu palca.',
    'Pozwala zbudować burdon i grać na jego tle.',
    'Przytrzymaj dwie niskie nuty padu, potem graj melodię. Dotknij trzymanej nuty, aby ją zgasić.',
    'Wyłączenie gasi wszystkie trzymane nuty. Na komputerze to samo robi klawisz Shift.'
  ),
  touch: c(
    'Sposób gry palcem.',
    'Płynnie: palec ślizga się między nutami. Każda nuta: przesuwanie gra każdą nutę osobno. Do dotknięcia: nuta gra po oderwaniu palca, aż dotkniesz ekranu ponownie.',
    'Wybierz Każda nuta, aby przeciągnąć palcem po skali jak po strunach. Do dotknięcia pozwala odłożyć telefon z grającą nutą.',
    'To samo przełącza mały przycisk z palcem w lewym górnym rogu pola gry.'
  ),
  tools: c(
    'Małe przezroczyste przyciski na polu gry.',
    'Strzałki po bokach przesuwają skalę o oktawę, minus i plus zmieniają liczbę oktaw na ekranie, palec zmienia sposób gry, a siatka otwiera układanie stref.',
    'Graj melodię w jednej oktawie z przyciskiem minus, a strzałkami przechodź wyżej lub niżej.',
    'W trybie Występ przyciski się chowają.'
  ),
  update: c(
    'Pobieranie nowej wersji FLUXORA bez komputera.',
    'Aplikacja sprawdza wydania na GitHubie, pobiera plik APK, sprawdza jego sumę kontrolną i podpis, a potem Android pyta o zgodę na instalację.',
    'Za pierwszym razem Android poprosi o zezwolenie FLUXORA na instalowanie aplikacji. Włącz je i wróć.',
    'Ustawienia, nagrania i brzmienia zostają. Wersje próbne mają nowe funkcje, ale mogą mieć błędy.'
  ),
  updAuto: c(
    'Sprawdzanie nowej wersji po uruchomieniu, najwyżej raz na dobę.',
    'Gdy jest nowsza wersja, pojawia się krótka informacja. Nic nie pobiera się bez Twojej zgody.',
    'Wyłącz, gdy grasz bez internetu lub nie chcesz żadnych połączeń.',
    'Sprawdź teraz działa zawsze.'
  ),
  updBeta: c(
    'Proponowanie także wersji próbnych.',
    'Wersje próbne powstają przy każdej większej zmianie, przed wersją stabilną.',
    'Włącz, gdy chcesz testować nowości jako pierwszy.',
    'Wyłączone: tylko wersje stabilne.'
  ),
  guides: c(
    'Pionowe linie pokazujące położenie nut.',
    'Nie zmieniają dźwięku.',
    'Wyłącz, gdy chcesz czystego obrazu.',
    'Najmocniejsze linie to pryma skali. Podpisy pojawiają się, gdy jest na nie miejsce.'
  ),
  'tonal.root': c(
    'Dźwięk, od którego zaczyna się skala (pryma).',
    'Przenosi całą grę wyżej lub niżej.',
    'Dopasuj do piosenki, z którą grasz.',
    'H to w angielskiej notacji B.'
  ),
  'tonal.scale': c(
    'Zestaw nut dostępnych na ekranie.',
    'Nadaje nastrój: durowa jest jasna, molowa smutna, frygijska mroczna, pentatonika zawsze brzmi zgodnie.',
    'Na początek wybierz pentatonikę: trudno zagrać w niej fałsz.',
    'Działa, gdy Przyciąganie do skali jest większe od zera.'
  ),
  'tonal.oct': c(
    'Najniższa oktawa na lewym brzegu ekranu.',
    'Ustala rejestr gry.',
    'Zmniejsz dla niskich melodii.',
    'Rejestr zmieniają też Oktawa instrumentu i Transpozycja.'
  ),
  'tonal.octs': c(
    'Liczba oktaw od lewego do prawego brzegu.',
    'Większy zakres to węższe nuty.',
    'Na telefonie w pionie wygodne są 1–2 oktawy, w poziomie 2–3.',
    'Przy wąskich nutach zwiększ Przyciąganie do skali.'
  ),
  // --- efekty ---
  'fx.rev': h(
    'Ilość pogłosu (Reverb).',
    'Umieszcza dźwięk w przestrzeni.',
    'Sucho i blisko.',
    'Daleko, w ogromnej sali.',
    'Porównaj 0% i 50% na krótkim pluck.',
    'Bas 0–10%, melodie 20–35%, ambient 50–70%.',
    'Wydłuża też życie smug na ekranie. Obejmuje delay i echo.'
  ),
  'fx.revT': h(
    'Czas zanikania pogłosu.',
    'Określa wielkość pomieszczenia.',
    'Pokój.',
    'Katedra.',
    '0,7 s na perkusję, 6 s na chór.',
    'Pokój 0,5–1 s, sala 2–3,5 s, katedra 5–7 s.',
    'Przy szybkiej grze długi pogłos zamazuje nuty.'
  ),
  'fx.delay': h(
    'Ilość powtórzeń w tempie utworu (Delay).',
    'Powtórzenia skaczą między lewym i prawym kanałem.',
    'Brak powtórzeń.',
    'Powtórzenia prawie tak głośne jak dźwięk.',
    'Rytm 1/8 z kropką wypełnia proste melodie.',
    'Melodie 15–30%, rytmy 35–50%.',
    'Odstęp wyznaczają BPM i Rytm delaya. Na ekranie widać je jako powtórzone smugi.'
  ),
  'fx.delDiv': c(
    'Odstęp powtórzeń względem tempa.',
    '1/4 jest spokojne, 1/8 z kropką daje przesunięty, taneczny rytm, 1/16 gęstą serię.',
    'Zagraj ćwierćnuty przy 1/8 z kropką.',
    'Faktyczny czas zależy od BPM.'
  ),
  'fx.delFb': h(
    'Ile z każdego powtórzenia wraca do delaya (Feedback).',
    'Decyduje o liczbie powtórzeń.',
    'Jedno lub dwa odbicia.',
    'Kilkanaście powoli cichnących powtórzeń.',
    '50% daje 4–5 słyszalnych powtórzeń.',
    'Dyskretnie 20–35%, rytm 45–55%, ambient 60–70%.',
    'Zawsze poniżej 100%, więc nie narasta bez końca.'
  ),
  'fx.echo': h(
    'Ilość echa taśmowego.',
    'Powtórzenia ciemnieją i lekko pływają.',
    'Brak echa.',
    'Wyraźne, ciepłe odbicia.',
    'Dodaj do leadu zamiast delaya.',
    'Delikatnie 10–25%, dub 50–60%.',
    'Czas jest w sekundach i nie zależy od BPM.'
  ),
  'fx.echoT': h(
    'Odstęp między odbiciami echa.',
    'Krótki pogrubia, długi powtarza frazę.',
    'Szybkie odbicie, slapback.',
    'Osobne powtórzenie po ponad sekundzie.',
    '0,11 s na gitarze.',
    'Slapback 80–140 ms, dub 0,4–0,6 s.',
    'Zmiana w trakcie grania przestraja powtórzenia, jak taśma.'
  ),
  'fx.echoFb': h(
    'Ile z każdego odbicia wraca do echa.',
    'Wydłuża ogon echa.',
    'Jedno odbicie.',
    'Długa, ciemniejąca smuga.',
    '60% dla dubu.',
    'Slapback 10–20%, dub 55–65%.',
    'Wewnętrzne nasycenie i limit chronią przed sprzężeniem.'
  ),
  'fx.chorus': h(
    'Dwie lekko rozstrojone kopie sygnału.',
    'Poszerza i zmiękcza dźwięk.',
    'Pojedynczy, wyraźny głos.',
    'Szeroki i rozmyty.',
    '60% na padzie lub elektrycznym pianinie.',
    'Pianino 30–50%, pady 60–90%, bas 0–15%.',
    'Przy instrumentach z dużym Unison zwykle zbędny.'
  ),
  'fx.phas': h(
    'Ruchome wcięcia w widmie (Phaser).',
    'Dźwięk wiruje i szumi jak odrzutowiec.',
    'Brak efektu.',
    'Wyraźne wirowanie.',
    '80% na elektrycznym pianinie.',
    'Subtelnie 20–40%, efekt 70–100%.',
    'Najlepiej słychać na jasnych dźwiękach.'
  ),
  'fx.drive': h(
    'Wspólne przesterowanie wszystkich warstw.',
    'Dodaje alikwotów, ciepła, potem agresji.',
    'Czysto.',
    'Mocny, zbity przester.',
    'Jedna nuta znosi dużo, akordy szybko się brudzą.',
    'Ciepło 10–20%, rock 40–60%, ściana 80% i więcej.',
    'Aby przesterować jedną warstwę, użyj Nasycenia warstwy.'
  ),
  'fx.crush': h(
    'Zmniejszenie rozdzielczości dźwięku (Bitcrusher).',
    'Dodaje cyfrowego brudu.',
    'Pełna jakość.',
    'Kilka poziomów głośności, jak w starych grach.',
    '95% z instrumentem Konsola 8-bit.',
    'Lo-fi 40–60%, gra 90–100%.',
    'Ciche końcówki nut trzeszczą najmocniej.'
  ),
  'fx.lp': h(
    'Filtr usuwający wysokie tony z całości.',
    'Przyciemnia wszystko naraz.',
    'Głucho, jak za ścianą.',
    'Bez zmian.',
    '4 kHz dla efektu starego nagrania.',
    'Lo-fi 3–5 kHz, pod wodą 1–2 kHz, otwarty 18 kHz.',
    'Działa przed przesterem i pogłosem.'
  ),
  'fx.hp': h(
    'Filtr usuwający niskie tony z całości.',
    'Odchudza dół.',
    'Pełny bas.',
    'Cienko, jak telefon.',
    '100 Hz czyści pogłos pod chórem.',
    'Bas 20–30 Hz, pady 60–140 Hz, radio 500 Hz i więcej.',
    'Połącz z dolnoprzepustowym, aby uzyskać telefon.'
  ),
  // --- obraz ---
  'vis.size': h(
    'Grubość kolorowych smug.',
    'Zmienia tylko obraz.',
    'Cienkie linie.',
    'Szerokie plamy.',
    'Małe smugi pasują do leadów.',
    'Lead 0,5–0,8, pad 1,5–2,3.',
    'Niskie nuty i tak malują szerzej niż wysokie.'
  ),
  'vis.life': h(
    'Jak długo smugi pozostają na ekranie.',
    'Zmienia tylko obraz.',
    'Znikają od razu.',
    'Ekran powoli wypełnia się kolorem.',
    'Krótki czas pokazuje rytm.',
    'Rytm 1,5 s, ambient 5–7 s.',
    'Pogłos dodatkowo wydłuża ten czas.'
  ),
  'vis.flow': h(
    'Jak mocno palec popycha płyn.',
    'Zmienia tylko obraz.',
    'Kolor zostaje w miejscu.',
    'Gwałtowne strumienie.',
    'Zwiększ dla energicznej gry.',
    'Spokój 0,7–1, energia 2–3.',
    'Z dużymi Wirami daje turbulencje.'
  ),
  'vis.curl': h(
    'Siła zawirowań w płynie.',
    'Zmienia tylko obraz.',
    'Gładkie wstęgi.',
    'Gęste, poszarpane wiry.',
    'Ustaw 35 dla dymu.',
    'Medytacja 2–5, kosmos 20–25, plazma 35 i więcej.',
    'Średnie częstotliwości dźwięku dodatkowo je wzmacniają.'
  ),
  'vis.spin': h(
    'Rotacja płynu wokół palca.',
    'Zmienia tylko obraz.',
    'Brak obrotu.',
    'Wir jak w odpływie.',
    'Przytrzymaj palec nieruchomo.',
    'Zwykle 0,3–1, czarna dziura 2 i więcej.',
    'Kręcenie kółek i vibrato wzmacniają obrót.'
  ),
  'vis.buoy': h(
    'Unoszenie lub opadanie barwnika.',
    'Zmienia tylko obraz.',
    'Wartości ujemne: kolor spływa w dół.',
    'Kolor unosi się jak płomień.',
    '1,6 dla ognia.',
    'Woda od −0,3 do 0, zorza 0,3, ogień 1,5.',
    'Działa tam, gdzie jest kolor.'
  ),
  'vis.pull': h(
    'Przyciąganie płynu do palca.',
    'Zmienia tylko obraz.',
    'Brak przyciągania.',
    'Wszystko wpada pod palec.',
    'Połącz z Obrotem przy palcu.',
    'Subtelnie 0,5, czarna dziura 1,5–2,5.',
    'Osłabia rozchodzenie się smug.'
  ),
  'vis.wave': h(
    'Widoczność fal na powierzchni.',
    'Zmienia tylko obraz. Długość fali zależy od wysokości nuty.',
    'Gładka powierzchnia.',
    'Wyraźne pierścienie.',
    'Zagraj dwie nuty naraz, aby zobaczyć interferencję.',
    'Dym 0,3, woda 1,5, tusz 2,2.',
    'Pogłos sprawia, że fale dłużej się rozchodzą.'
  ),
  'vis.disp': h(
    'Rozdzielenie barw na krawędziach.',
    'Zmienia tylko obraz.',
    'Ostre, jednolite krawędzie.',
    'Tęczowe obwódki.',
    '1,4 dla neonowego miasta.',
    'Delikatnie 0,2–0,4, efekt 1–1,5.',
    'Rośnie wraz z głośnością.'
  ),
  'vis.part': h(
    'Liczba świecących drobin.',
    'Zmienia tylko obraz.',
    'Brak drobin.',
    'Chmura iskier.',
    'Dodaj do kosmicznych brzmień.',
    'Spokój 0,1–0,3, iskry 1 i więcej.',
    'Wysokie tony wprawiają je w drżenie.'
  ),
  'vis.bloom': h(
    'Poświata wokół jasnych miejsc (Bloom).',
    'Zmienia tylko obraz.',
    'Matowe kolory.',
    'Neonowy blask.',
    'Zmniejsz na jasnym słońcu.',
    'Metal 0,4, neon 1–1,2.',
    'Rośnie z głośnością i pogłosem.'
  ),
  'vis.stars': h(
    'Widoczność gwiazd w tle.',
    'Zmienia tylko obraz.',
    'Czyste tło.',
    'Rozgwieżdżone niebo.',
    'Włącz do motywów kosmicznych.',
    'Zorza 35%, kosmos 100%.',
    'Migoczą z wysokimi tonami i uginają się na falach.'
  ),
  'vis.grid': h(
    'Siatka w tle, uginana przez fale i kolor.',
    'Zmienia tylko obraz.',
    'Brak siatki.',
    'Wyraźna siatka.',
    'Świetnie pokazuje fale przy basie.',
    'Akcent 20–50%, synthwave 100%.',
    'Bez Fal siatka jest prawie nieruchoma.'
  ),
  'vis.ink': h(
    'Rysuje kontury między poziomami koloru.',
    'Zmienia tylko obraz.',
    'Gładkie przejścia.',
    'Ostre warstwice, jak na mapie.',
    '90% dla kwaśnego obrazu.',
    'Dodatek 20–45%, efekt 90%.',
    'Przy dużych Wirach kontury są bardzo gęste.'
  ),
  'vis.metal': h(
    'Zamienia kolor w lustrzany metal.',
    'Zmienia tylko obraz.',
    'Barwny płyn.',
    'Płynne srebro.',
    'Połącz z dużymi Falami.',
    '0% albo 80–100%.',
    'Kolory palety prawie znikają.'
  ),
  'vis.sym': c(
    'Powielenie smug w obrocie wokół środka ekranu.',
    'Zmienia tylko obraz. Oryginał zostaje pod palcem.',
    '6 osi daje kalejdoskop.',
    'Więcej osi bardziej obciąża grafikę.'
  ),
  // --- ogólne ---
  master: h(
    'Głośność całej aplikacji.',
    'Ustala poziom wyjścia i nagrań.',
    'Cicho.',
    'Głośno, limiter pracuje mocniej.',
    'Zostaw 80% i reguluj głośność telefonu.',
    '70–90%.',
    'Limiter chroni przed przesterowaniem, ale bardzo wysoki poziom spłaszcza dynamikę.'
  ),
  bpm: h(
    'Tempo w uderzeniach na minutę.',
    'Steruje pulsami, delayem, metronomem i looperem.',
    'Powoli.',
    'Szybko.',
    '60 do medytacji, 124 do house.',
    'Ambient 60–80, pop 90–120, techno 120–140, drum and bass 170.',
    'Pętle loopera zmieniają tempo bez zmiany wysokości.'
  ),
  metro: c(
    'Równe uderzenia w tempie BPM.',
    'Pomaga grać równo. Nie trafia do nagrań.',
    'Włącz przed nagraniem pierwszej pętli: pętla zacznie się wtedy równo z uderzeniem.',
    'Tempo ustawia BPM.'
  ),
  sound: c(
    'Włącza lub wycisza wyjście aplikacji.',
    'Wyłączenie zostawia samą wizualizację. Nagranie nadal zawiera dźwięk.',
    'Użyj, gdy chcesz tylko malować.',
    'Nie zmienia ustawień brzmienia.'
  ),
  visual: c(
    'Włącza lub wyłącza symulację płynu.',
    'Bez obrazu telefon mniej się grzeje i ma więcej mocy na dźwięk.',
    'Wyłącz przy wielu warstwach na słabszym telefonie.',
    'Bez obrazu nie można nagrać filmu.'
  ),
  quality: c(
    'Rozdzielczość symulacji i liczba cząsteczek.',
    'Wyższa jakość wygląda gładziej, ale mocniej obciąża telefon.',
    'Auto samo schodzi o poziom, gdy obraz zwalnia.',
    'W trakcie filmowania jakość się nie zmienia.'
  ),
  power: c(
    'Ile głosów może grać naraz.',
    'Auto mierzy telefon i dobiera poziom, a przy zacięciach sam go obniża. Oszczędna ogranicza Unison, składowe, ziarna i długość pogłosu. Maksymalna pozwala na gęste akordy z czterema warstwami.',
    'Jeśli dźwięk trzeszczy, wybierz Oszczędną.',
    'Gdy zabraknie mocy, najstarsze wybrzmiewające nuty cichną wcześniej.'
  ),
  latency: c(
    'Wielkość bufora dźwięku.',
    'Auto dobiera zapas do mocy telefonu. Najniższe reaguje najszybciej, Stabilne lepiej znosi obciążenie.',
    'Wybierz Stabilne, jeśli słychać przerwy.',
    'Zmiana działa po ponownym uruchomieniu. Słuchawki Bluetooth zawsze dodają opóźnienie.'
  ),
  wizard: c(
    'Buduje brzmienie po kolei: instrument lub sampel, barwa, efekty, sposób gry, obraz i zapis.',
    'Każde dotknięcie od razu gra podgląd i zmienia tylko swój krok.',
    'Zacznij od fortepianu, dodaj Reverb Hall, wybierz pulsy w tempie i zapisz pod własną nazwą.',
    'Gotowe zestawy to takie same kombinacje. Możesz wybrać zestaw i przerobić go tutaj.'
  ),
  sample: c(
    'Twój plik dźwiękowy jako instrument: głos, pies, stuknięcie w kubek, fragment nagrania.',
    'Aplikacja usuwa ciszę z brzegów, wyrównuje głośność i próbuje rozpoznać nutę.',
    'Wczytaj krótki dźwięk, przeciągnij brzegi na wykresie, włącz pętlę i dodaj efekt.',
    'Do 30 sekund, mono. Zostaje w pamięci tego urządzenia i w pliku sesji. Działają filtr, obwiednie, efekty i warstwy.'
  ),
  report: c(
    'Krótki opis telefonu i ostatniej awarii.',
    'Zawiera model, wersję WebView, kartę graficzną, zmierzoną moc i powód ostatniego zamknięcia. Nie ma w nim nagrań ani danych osobistych.',
    'Jeśli aplikacja się zacina albo zamyka, skopiuj raport i wyślij go razem z opisem.',
    'Raport trafia tylko do schowka. Aplikacja sama niczego nie wysyła.'
  ),
  welcomeSound: c(
    'Krótki motyw przy uruchomieniu aplikacji.',
    'Krople, narastający powiew i rozkwit akordu grają raz, razem z pojawieniem się logo.',
    'Wyłącz go, jeśli często otwierasz aplikację w cichym miejscu.',
    'Milczy, gdy telefon jest całkiem wyciszony albo gra inna aplikacja. W przeglądarce rusza od pierwszego dotknięcia. Nie trafia do nagrań ani pętli.'
  ),
  welcomeAnim: c(
    'Ruch wstęg i wejście logo na ekranie startowym.',
    'Po wyłączeniu ekran startowy jest nieruchomy, a przejście do instrumentu natychmiastowe.',
    'Wyłącz na starszym telefonie albo gdy ruch Cię rozprasza.',
    'Systemowe ograniczenie animacji działa tak samo.'
  ),
  mic: c(
    'Nagrywa sampel prosto z mikrofonu telefonu.',
    'Na czas nagrania aplikacja milknie. Potem usuwa ciszę z brzegów, wyrównuje głośność i rozpoznaje nutę.',
    'Zaśpiewaj jedną samogłoskę przez sekundę, a potem zagraj nią akord.',
    'Do 30 sekund. Android pyta o zgodę przy pierwszym użyciu, a dźwięk zostaje w telefonie.'
  ),
  listen: c(
    'Po każdej zmianie aplikacja sama gra krótką frazę bieżącym brzmieniem.',
    'Słychać prawdziwy silnik, a smugi pojawiają się nad menu w wybranym obrazie. „Przed” gra brzmienie sprzed ostatniej zmiany.',
    'Przesuwaj suwak i słuchaj, jak zmieniają się kolejne nuty. Potem porównaj „Przed” z bieżącym (trójkąt obok).',
    'Milczy podczas nagrywania, odtwarzania, grania automatycznego i nagrywania pętli. Nie trafia do nagrań.'
  ),
  tutor: c(
    'Sześć krótkich kroków pokazywanych nad polem gry.',
    'Kroki zaliczasz, grając. Nic nie blokuje ekranu.',
    'Uruchom go ponownie, gdy chcesz pokazać aplikację znajomym.',
    'Pominięty samouczek nie wraca sam.'
  ),
  'macro.cut': h(
    'Częstotliwość odcięcia filtra.',
    'Filtr tłumi wszystko powyżej tej częstotliwości.',
    'Dźwięk ciemny i głuchy.',
    'Pełne, jasne pasmo.',
    'Przesuń powoli od 200 Hz do 5 kHz i posłuchaj, jak otwiera się brzmienie.',
    'Bas 200–800 Hz, tło 600–2500 Hz, melodia 2–6 kHz.',
    'Zmienia wszystkie warstwy naraz, z zachowaniem różnic między nimi. Najwięcej daje z Rezonansem.'
  ),
  'macro.res': h(
    'Podbicie tuż przy częstotliwości Cutoff.',
    'Dodaje gwizdu i charakteru.',
    'Neutralnie.',
    'Filtr śpiewa własnym tonem.',
    'Ustaw wysoko i przesuwaj Cutoff: to klasyczne brzmienie acid.',
    'Naturalnie 0,5–2, analogowo 3–8, acid powyżej 10.',
    'Bez Cutoff w środku pasma prawie nie słychać zmiany.'
  ),
  'macro.att': h(
    'Czas od dotknięcia do pełnej głośności.',
    'Decyduje, czy dźwięk uderza, czy wpływa.',
    'Natychmiastowe uderzenie.',
    'Powolne wejście, jak smyczki.',
    'Ustaw 0,5 s na fortepianie, a zniknie uderzenie młotka.',
    'Uderzenie 2–10 ms, smyczki 0,1–0,3 s, tło 0,5–2 s.',
    'To parametr A z obwiedni ADSR.'
  ),
  'macro.rel': h(
    'Czas cichnięcia po oderwaniu palca.',
    'Rozdziela albo łączy kolejne nuty.',
    'Dźwięk urywa się.',
    'Nuty zachodzą na siebie.',
    'Krótki przy szybkich melodiach, długi przy akordach.',
    'Bas 0,1–0,2 s, klawisze 0,3 s, tło 1,5–4 s.',
    'To parametr R z obwiedni ADSR. Reverb dodatkowo wydłuża ogon.'
  ),
  density: c(
    'Wielkość przycisków, suwaków i tekstu.',
    'Działa niezależnie od powiększenia tekstu w Androidzie. Obszar reagujący na dotyk ma zawsze co najmniej 44 punkty.',
    'Wybierz Duże, gdy trudno trafić w suwak albo przeczytać opis.',
    'Wysokość panelu zmienisz, przeciągając kreskę na jego górze.'
  ),
  favorites: c(
    'Ulubione i ostatnio używane brzmienia.',
    'Serce zapamiętuje zestaw albo instrument. „Ostatnie” zapisuje się samo i trzyma 20 pozycji.',
    'Oznacz kilka brzmień przed występem, a potem zmieniaj je jednym dotknięciem.',
    'Usunięcie z ulubionych nie usuwa brzmienia.'
  ),
  // --- biblioteka ---
  masters: c(
    'Gotowe komplety: instrumenty, tryb gry, efekty i obraz.',
    'Jedno dotknięcie zmienia wszystko naraz.',
    'Zacznij od zestawu, a potem podmień sam instrument lub efekty.',
    'Zmienia też obraz, chyba że wybierzesz własny w Wizualizacjach. Zestawy zapisane przez Ciebie są w zakładce Moje.'
  ),
  instruments: c(
    'Źródła dźwięku podzielone na kategorie.',
    'Wybór zmienia tylko zaznaczoną warstwę. Tryb gry, efekty i obraz zostają.',
    'Znajdź instrument wyszukiwarką albo kategorią, a ⓘ pokaże opis i odsłuch.',
    'Brzmienia są syntezowane. Nazwy instrumentów akustycznych oznaczają podobieństwo, nie wierną kopię.'
  ),
  modes: c(
    'Sposób, w jaki gesty sterują dźwiękiem.',
    'Zmienia przyciąganie do skali, oś Y, dynamikę, pulsy i ślizgi. Nie zmienia instrumentu ani obrazu.',
    'Ta sama harfa w trybie Glissando i Theremin zachowuje się zupełnie inaczej.',
    'Szczegóły ustawisz w Kreator → Gra i skala.'
  ),
  racks: c(
    'Gotowe ustawienia toru efektów.',
    'Zmieniają przestrzeń i kolor wszystkich warstw. Nie zmieniają instrumentu ani obrazu.',
    'Zacznij od Sucho, aby usłyszeć sam instrument.',
    'Szczegóły ustawisz w Kreator → Efekty.'
  ),
  themes: c(
    'Wygląd wizualizacji.',
    'Zmienia kolory i zachowanie płynu. Nie zmienia dźwięku.',
    'Połącz spokojny pad z motywem Ogień, jeśli masz ochotę.',
    'Szczegóły ustawisz w Wizualizacje → Płyn i kolory.'
  ),
  layers: c(
    'Do czterech instrumentów granych jednym palcem.',
    'Każda warstwa ma własną głośność, panoramę, transpozycję, filtr, obwiednię i strefę.',
    'Bas na dole ekranu, pad wszędzie, dzwon na górze.',
    'Więcej warstw to większe obciążenie. Kreator → Źródło edytuje zaznaczoną warstwę.'
  ),
  matrix: c(
    'Sześć dowolnych połączeń: źródło porusza celem.',
    'Źródłem może być obwiednia, LFO lub gest, a celem wysokość, filtr, rezonans, głośność, panorama, głębokość FM albo pozycja.',
    'Prędkość → Filtr rozjaśnia szybkie ruchy. LFO 2 → Panorama wędruje między uszami.',
    'Ujemna ilość odwraca kierunek. Głębokość FM działa tam, gdzie instrument używa FM, a Pozycja w technikach Wavetable i Granularna.'
  ),
  generator: c(
    'Tworzy nowe kombinacje w wybranym stylu.',
    'Losuje instrumenty, parametry, tryb, efekty, obraz, skalę i tempo, a na końcu mierzy głośność.',
    'Ustaw 20%, aby dostać wariant bieżącego brzmienia, lub 100%, aby zacząć od nowa.',
    'Ogranicza sprzężenia, rezonans i głębokość FM. Każdy wynik możesz cofnąć i zapisać.'
  ),
  amount: c(
    'Jak daleko generator odchodzi od bieżącego brzmienia.',
    'Poniżej 30% zostają te same instrumenty i zmieniają się tylko parametry. Wyżej pojawiają się nowe.',
    'Klikaj kilka razy z 15%, aby powoli rozwijać brzmienie.',
    'Blokady działają przy każdej intensywności.'
  ),
  locks: c(
    'Wybrane grupy, których generator nie zmieni.',
    'Chronią to, co już Ci się podoba.',
    'Zablokuj Instrumenty i Tryb gry, aby losować same efekty i obraz.',
    'Pojedynczy parametr zablokujesz kłódką: dotknij jego wartości.'
  ),
  history: c(
    'Cofanie i ponawianie ostatnich 40 zmian.',
    'Obejmuje wybór zestawu, instrumentu, trybu, efektów i motywu, warstwy oraz losowanie.',
    'Losuj śmiało: poprzednie brzmienie jest o jedno dotknięcie dalej.',
    'Ruch pojedynczego suwaka nie tworzy kroku. Do tego służy wartość domyślna w oknie parametru.'
  ),
  // --- granie ---
  looper: c(
    'Powtarza zagrane gesty w kółko, warstwa po warstwie.',
    'Każda warstwa ma własne brzmienie, głośność, panoramę, wyciszenie i solo.',
    'Naciśnij „Pętla”, zagraj i zamknij. Potem ten sam przycisk wyłącza i włącza pętlę, a „Dograj” dodaje warstwę.',
    'Długość zaokrągla się do pełnych taktów. Liczba warstw zależy od mocy telefonu: od 3 do 8.'
  ),
  auto: c(
    'Aplikacja gra sama w wybranej skali.',
    'Tworzy akordy i melodię bieżącym brzmieniem.',
    'Włącz i dogrywaj własną partię.',
    'Trafia do nagrań jako osobna ścieżka.'
  ),
  relax: c(
    'Wolna, samogrająca muzyka z kręgiem prowadzącym oddech.',
    'Wybiera spokojny zestaw, ustawia 60 BPM i chowa interfejs.',
    'Wdychaj, gdy krąg rośnie. Cykl trwa dziesięć sekund.',
    'Aby wyjść, dotknij przycisku w prawym górnym rogu. Poprzednie brzmienie przywróci cofanie.'
  ),
  hide: c(
    'Chowa wszystkie przyciski.',
    'Zostaje obraz i gra.',
    'Przydaje się do występu.',
    'Przyciski wracają po dotknięciu ikony w prawym górnym rogu albo gestem wstecz.'
  ),
  // --- studio ---
  record: c(
    'Zapisuje dźwięk z efektami prosto z silnika oraz wszystkie gesty.',
    'Nie używa mikrofonu, więc nie słychać otoczenia.',
    'Pauza zamraża cały silnik, dlatego wznowienie jest bez przerwy.',
    'Metronom i odsłuchy z pomocy nie trafiają do nagrania.'
  ),
  film: c(
    'Nagrywa obraz razem z dźwiękiem.',
    'Film pokazuje samą wizualizację, bez przycisków.',
    'Na słabszym telefonie wyłącz i utwórz film później z gotowej sesji.',
    'Format zależy od urządzenia: MP4 albo WebM.'
  ),
  overdub: c(
    'Dogrywa nową ścieżkę do gotowej sesji.',
    'Słychać poprzednie ścieżki, a nowa gra bieżącym brzmieniem.',
    'Wybierz bas, włącz Pętlę sesji i dograj go pod melodię.',
    'Skala nowej ścieżki jest taka, jaką masz teraz ustawioną.'
  ),
  sessionLoop: c(
    'Odtwarza sesję w kółko.',
    'Przy dogrywaniu każde okrążenie dokłada dźwięki do tej samej ścieżki.',
    'Zbuduj perkusję w trzech okrążeniach.',
    'Długość zaokrągla się do ćwierćnuty, a przy pulsach do taktu.'
  ),
  trackSound: c(
    'Zmienia instrument ścieżki po nagraniu.',
    'Gesty i skala zostają, zmienia się barwa.',
    'Nagraj melodię fletem i posłuchaj jej na chórze.',
    'Nagrane przywraca pierwotne brzmienie. Tryb gry pozostaje z nagrania.'
  ),
  trackMix: c(
    'M wycisza ścieżkę, S zostawia tylko ją. Suwaki ustawiają głośność i panoramę.',
    'Ustala proporcje miksu i zawartość eksportu.',
    'Solo pozwala sprawdzić jedną partię.',
    'Wyciszone ścieżki nie trafiają do WAV, ale trafiają do Osobnych ścieżek.'
  ),
  sessionFx: c(
    'Podmienia efekty lub obraz całej sesji.',
    'Dotyczy wszystkich ścieżek naraz.',
    'Zmień salę na katedrę bez ponownego grania.',
    'Nagrane przywraca pierwotne ustawienia razem ze zmianami suwaków.'
  ),
  timeline: c(
    'Podgląd nut wszystkich ścieżek.',
    'Dotknięcie przewija sesję.',
    'Wysokość kreski to wysokość nuty, grubość to pozycja palca na osi Y.',
    'Wyciszone ścieżki są przygaszone.'
  ),
  export: c(
    'Zapisuje sesję do pliku.',
    'WAV ma pełną jakość, plik skompresowany jest mały, Osobne ścieżki dają każdą partię oddzielnie, Plik sesji można wczytać ponownie.',
    'Osobne ścieżki otworzysz w dowolnym programie muzycznym.',
    'Po zmianach WAV powstaje od nowa z gestów, szybciej niż trwa utwór.'
  ),
  import: c(
    'Otwiera plik sesji zapisany w FLUXORA.',
    'Dodaje sesję do listy.',
    'Tak przeniesiesz nagrania między przeglądarką i aplikacją na telefonie.',
    'Obsługuje też pliki ze starszych wersji od 0.2.'
  ),
  makeFilm: c(
    'Tworzy film z gotowej sesji.',
    'Aplikacja odtwarza gesty i filmuje obraz.',
    'Zmień motyw obrazu sesji i nagraj drugą wersję filmu.',
    'Trwa tyle, ile sesja. Nie zamykaj aplikacji w tym czasie.'
  ),
  // --- granie dłonią ---
  hand: c(
    'Granie dłonią w powietrzu, nad telefonem leżącym na stole.',
    'Przedni aparat śledzi 21 punktów dłoni. W bok zmieniasz wysokość dźwięku, od siebie i do siebie głośność lub barwę, a pięść wycisza.',
    'Połóż telefon ekranem do góry i trzymaj otwartą dłoń 20–40 cm nad nim.',
    'Obraz z aparatu jest liczony w telefonie i nigdzie nie trafia. Najlepiej działa w jasnym pokoju.'
  ),
  'hand.style': c(
    'Jak dłoń zamienia się w dźwięk.',
    '„Theremin” płynie między nutami, a ruch od siebie to głośność. „Jak palec” trzyma się skali i bieżącego trybu gry.',
    'Jeśli trudno trafić w nutę, wybierz „Jak palec”.'
  ),
  'hand.count': c(
    'Ile dłoni śledzi aparat.',
    'Każda dłoń gra własną nutę i nagrywa się na osobnej ścieżce. Jedna dłoń mniej obciąża telefon.',
    'Na wolniejszym telefonie zostaw jedną.'
  ),
  'hand.reach': c(
    'Jak daleko trzeba przesunąć dłoń, żeby dojść do brzegu ekranu.',
    'Mała wartość wystarcza na drobne ruchy, duża daje większą precyzję.',
    'Gdy dłoń ucieka z obrazu aparatu, zmniejsz zasięg.'
  ),
  'hand.smooth': c(
    'Jak mocno tłumione jest drżenie dłoni.',
    'Więcej daje spokojniejszy dźwięk, mniej szybszą reakcję.',
    'Do długich nut ustaw więcej, do szybkich melodii mniej.'
  ),
  // --- kontrolery ruchu ---
  motion: c(
    'Granie kontrolerami TRIKI przez Bluetooth, bez dotykania ekranu.',
    'Przechylenie kontrolera przesuwa punkt na ekranie, a przycisk gra jak dotknięcie palcem. Możesz używać dwóch kontrolerów i ekranu naraz.',
    'Obudź TRIKI przyciskiem, dotknij „Szukaj” i wybierz go z listy.',
    'Dźwięk, obraz, pętla i nagrywanie działają tak samo jak przy dotyku.'
  ),
  'motion.sim': c(
    'Dwa kontrolery na niby, które same się poruszają.',
    'Grają tą samą drogą co prawdziwe, więc od razu słychać i widać działanie trybu.',
    'Włącz symulator, zmieniaj tryby i słuchaj różnic.',
    'Nie sprawdza zasięgu ani opóźnienia prawdziwego kontrolera.'
  ),
  'motion.sound': c(
    'Instrument lub zestaw, którym gra ten kontroler.',
    '„Bieżące brzmienie” gra tym samym co palec i idzie za każdą zmianą suwaka.',
    'Lewa ręka: bas. Prawa ręka: lead.',
    'Tonację i zakres ustawisz osobno dla każdej ręki w dziale Nuty.'
  ),
  'motion.act': c(
    'Co włącza dźwięk kontrolera.',
    '„Przycisk” gra do puszczenia, „Przełącznik” gra do drugiego naciśnięcia. „Cały czas” gra bez przerwy, a „Ruch” milknie, gdy zatrzymasz dłoń.',
    'Do melodii wybierz „Przycisk”, do tła „Cały czas”.',
    'Po utracie połączenia dźwięk zawsze gaśnie.'
  ),
  'motion.vol': c(
    'Poziom dźwięku tego kontrolera.',
    'Zmienia głośność jego nut, bez wpływu na palce i drugi kontroler.',
    'Ścisz bas, jeśli zagłusza melodię.'
  ),
  'motion.pan': c(
    'Miejsce kontrolera w stereo.',
    'Przesuwa jego dźwięk w lewo lub w prawo.',
    'Lewy kontroler 25% w lewo, prawy 25% w prawo.',
    'Najlepiej słychać to w słuchawkach.'
  ),
  'motion.color': c(
    'Kolor śladu, który kontroler zostawia w cieczy.',
    'Barwi smugi i punkt na ekranie.',
    'Dwa różne kolory pokazują, która ręka gra.'
  ),
  'motion.kit': c(
    'Trzy dźwięki perkusyjne wybierane przechyłem.',
    'Uderzenie gra bęben z tej strony, w którą przechylasz kontroler.',
    'Stopa na wprost, tom po lewej, konga po prawej.',
    'Siłę ruchu słychać jako głośność.'
  ),
  'motion.hit': c(
    'Jak mocny ruch liczy się jako uderzenie.',
    'Niski próg łapie lekkie machnięcia, wysoki tylko zdecydowane uderzenia.',
    'Zwiększ, jeśli bęben gra sam. Zmniejsz, jeśli gubi uderzenia.',
    'Współpracuje z odstępem uderzeń.'
  ),
  'motion.gap': c(
    'Najkrótsza przerwa między dwoma uderzeniami.',
    'Chroni przed podwójnym dźwiękiem z jednego ruchu.',
    'Zacznij od 110 ms. Do szybkich rytmów zejdź do 70 ms.'
  ),
  'motion.profile': c(
    'Twoje zapisane ustawienia obu kontrolerów.',
    'Profil pamięta tryb, brzmienia, nuty, przypisania i charakter ruchu.',
    'Zapisz osobny profil do spokojnego grania i do bębnów.',
    '„Przywróć” wraca do ustawień wybranego trybu.'
  ),
  'motion.center': c(
    'Cztery krótkie kroki, dzięki którym punkt słucha dłoni.',
    'Aplikacja mierzy czujnik w spoczynku, zapamiętuje pozycję gry i kierunek w prawo, bo kontroler jest okrągły, a na końcu sprawdza, jak daleko sięga ręka.',
    'Zrób ją raz dla każdego kontrolera. Potem zwykle wystarczy „Ustaw środek”.',
    'Środek ustawisz też gestem, jeśli go przypiszesz.'
  ),
  'motion.mode': c(
    'Gotowy sposób grania kontrolerami.',
    'Ustawia, co robi każda ręka. Kalibracja, głośność i kolory zostają.',
    'Zacznij od Air Cursor. Air Chords gra całe akordy, a Motion FX steruje efektami, gdy grasz palcem.',
    'Każdy tryb możesz potem zmienić po swojemu i zapisać jako profil.'
  ),
  'motion.feel': c(
    'Jak punkt odpowiada na ruch ręki.',
    'Profil ustawia naraz czułość, dokładność przy środku, zasięg szybkiego ruchu i wygładzanie. Każda ręka może mieć inny.',
    'Precyzyjny do melodii, Dynamiczny do efektów i perkusji.',
    'Ruszenie dowolnego suwaka zamienia profil na Własny.'
  ),
  'motion.curve': c(
    'Zwalnia punkt blisko środka.',
    'Mały ruch jest dokładniejszy, a pełne przechylenie nadal dochodzi do brzegu.',
    'Zwiększ, gdy trudno trafić w sąsiednie nuty.',
    'Przy 0% punkt porusza się wszędzie tak samo.'
  ),
  'motion.accel': c(
    'Dodatkowy zasięg przy szybkim ruchu.',
    'Szybki wymach przesuwa punkt dalej niż wolny o ten sam kąt. Na środku dodatek znika, więc punkt nie ucieka.',
    'Włącz do szerokich skoków, wyłącz do spokojnych melodii.',
    'Działa razem z czułością.'
  ),
  'motion.limit': c(
    'Największa szybkość punktu na ekranie.',
    'Szarpnięcie ręki nie przerzuca punktu przez pół ekranu.',
    'Ustaw 2–3 ekrany na sekundę, jeśli dźwięk skacze przy uderzeniach.',
    'Niska wartość opóźnia szybkie ruchy.'
  ),
  'motion.predict': c(
    'Przesuwa punkt tam, gdzie ręka będzie za chwilę.',
    'Zmniejsza odczuwane opóźnienie, ale przy nagłym zatrzymaniu punkt lekko mija cel.',
    'Spróbuj 10–20 ms w szybkich, płynnych ruchach.',
    'Na początku wyłączone, bo sam kontroler reaguje szybko, a wygładzanie maleje z prędkością.'
  ),
  'motion.quant': c(
    'Jak punkt trafia w nuty.',
    '„Płynnie” ślizga się przez wszystkie wysokości. „Półtony” i „Nuty skali” zawsze trafiają w dźwięk.',
    'Nuty skali do melodii, płynnie do theremina.',
    'Dotyczy tylko tej ręki. Palec gra według ustawień brzmienia.'
  ),
  'motion.key': c(
    'Własna tonacja, skala i zakres tej ręki.',
    'Bez zmian ręka gra tak, jak całe brzmienie.',
    'Lewa ręka: najniższa oktawa 2, jedna oktawa zakresu. Prawa: oktawa 4.',
    'Różne tonacje w obu rękach mogą brzmieć fałszywie.'
  ),
  'motion.glide': c(
    'Czas przejścia z jednej nuty na drugą.',
    'Krótki daje wyraźne kroki, długi łączy nuty ślizgiem.',
    '40–80 ms brzmi jak smyczek.',
    'Najlepiej słychać to przy „Nuty skali”.'
  ),
  'motion.chord': c(
    'Dokłada do każdej nuty akord w tej samej skali.',
    '„Obrotem dłoni” sprawdza skręt dłoni w chwili naciśnięcia: w lewo zawieszony, na wprost trójdźwięk, w prawo septymowy.',
    'Przesuń punkt na stopień skali i naciśnij przycisk.',
    'Akord to kilka nut naraz, więc mocniej obciąża telefon.'
  ),
  'motion.lab': c(
    'Własne gesty, których uczysz aplikację.',
    'Nagraj ten sam ruch co najmniej trzy razy. Aplikacja porównuje jego kształt, więc możesz go potem zrobić wolniej, szybciej, szerzej lub węziej.',
    'Narysuj w powietrzu zygzak i przypisz mu „Pętla: dograj warstwę”.',
    'Między gestami zatrzymaj rękę na chwilę. Podobne do siebie gesty wzajemnie się blokują.'
  ),
  'motion.when': c(
    'Kiedy aplikacja szuka tego gestu.',
    '„Gdy nie gram” pomija ruchy wykonywane podczas nuty. „Z przyciskiem” wymaga trzymania przycisku.',
    'Przy ciągłym graniu wybierz „Z przyciskiem” albo „Zawsze”.',
    'Po rozpoznaniu gest działa znowu po niecałej sekundzie.'
  ),
  'motion.match': c(
    'Jak podobny musi być ruch do nagranego.',
    '„Dokładnie” rzadziej myli gesty, „luźno” łatwiej je łapie.',
    'Użyj Próby na stronie gestów i sprawdź podobieństwo.',
    'Jeśli gest włącza się sam, zmniejsz tolerancję.'
  ),
  zones: c(
    'Dzieli pole gry na prostokąty z różnymi zadaniami.',
    'Każda strefa może mieć własny instrument, oktawę, akord, bęben, efekt albo przycisk loopera. Przejazd przez granicę zmienia dźwięk.',
    'Bas po lewej i melodia po prawej albo perkusja w dolnym rzędzie.',
    'Działa dla palca i kontrolerów, także w nagraniach i pętli.'
  ),
  'zones.kind': c(
    'Zadanie jednej strefy.',
    '„Efekt” rośnie, im wyżej w strefie jest palec. „Looper” reaguje na dotknięcie i nie gra dźwięku.',
    'Ustaw strefę w rogu na „Dograj warstwę”.',
    'Zwykła strefa gra bieżącym brzmieniem.'
  ),
  'zones.show': c(
    'Cienkie linie i nazwy stref na polu gry.',
    'Strefa, w której jest palec lub punkt, rozjaśnia się.',
    'Wyłącz, gdy znasz układ na pamięć.',
    'Ukryte strefy działają dalej.'
  ),
  'zones.who': c(
    'Dla kogo działa podział na strefy.',
    'Możesz grać palcem po całym ekranie, a kontrolerom zostawić strefy, albo odwrotnie.',
    'Strefy perkusyjne dla palca, melodia z kontrolera.',
    'Wyłączone dla obu nie zmieniają niczego.'
  ),
  'loop.bars': c(
    'Ile taktów ma mieć pętla.',
    'Z wybraną długością nagrywanie pierwszej warstwy kończy się samo, równo z taktem.',
    '4 takty i odliczanie: masz wolne ręce i równą pętlę.',
    '„Dowolna” kończy się przyciskiem i zaokrągla do taktu.'
  ),
  'loop.q': c(
    'Przesuwa początki nagranych nut na równe miejsca taktu.',
    'Poprawia drobne spóźnienia. Długość i ruch nuty zostają.',
    'Ósemki do melodii, szesnastki do perkusji.',
    'Działa na warstwy nagrane po włączeniu.'
  ),
  'loop.count': c(
    'Uderzenia przed początkiem pierwszej warstwy.',
    '„Od dotknięcia” zaczyna pętlę z pierwszą nutą. Odliczanie daje czas, żeby złapać rytm.',
    'Włącz 1 takt, gdy grasz kontrolerem albo z metronomem.',
    'Odliczania nie słychać w pętli ani w nagraniu.'
  ),
  'loop.save': c(
    'Zamienia pętlę w sesję Studia.',
    'Każda warstwa trafia na własną ścieżkę, powtórzona tyle razy, ile wybierzesz. Stamtąd zapiszesz WAV lub osobne ścieżki.',
    'Zapisz 4×, wyeksportuj WAV i wyślij znajomym.',
    'Taką sesję otworzysz znów w looperze i dograsz kolejne warstwy.'
  ),
  'motion.sens': c(
    'Jak mocno punkt reaguje na przechylenie.',
    'Większa czułość: mały ruch dłoni przesuwa punkt przez cały ekran.',
    'Zacznij od ×1 i zwiększaj, aż dojdziesz do brzegu bez wysiłku.',
    'Zależy od kąta do brzegu.'
  ),
  'motion.smooth': c(
    'Tłumi drżenie dłoni.',
    'Więcej wygładzania to spokojniejszy punkt, ale odrobinę późniejsza reakcja przy wolnych ruchach.',
    'Bębny: 10%. Melodie: 35%. Tła: 60%.'
  ),
  'motion.dead': c(
    'Obszar wokół środka, w którym nic się nie dzieje.',
    'Punkt stoi pewnie na środku mimo drobnych ruchów.',
    'Zwykle 5%. Zwiększ, gdy środek ucieka.'
  ),
  'motion.range': c(
    'O ile stopni trzeba przechylić kontroler, aby dojść do brzegu ekranu.',
    'Mały kąt daje szybkie granie, duży precyzyjne.',
    '45° na start, 30° do szybkich melodii.',
    'Czułość działa jak mnożnik tego ustawienia.'
  ),
  'motion.reach': c(
    'Jaką część ekranu obejmuje kontroler.',
    'Ogranicza zakres ruchu wokół środka, więc także zakres nut.',
    '60%, gdy skrajne nuty są za wysokie lub za niskie.'
  ),
  'motion.axes': c(
    'Zmienia strony, w które jedzie punkt.',
    'Odwraca ruch albo zamienia przechył w bok z przechyłem w przód.',
    'Punkt jedzie w lewo, gdy przechylasz w prawo? Najpierw zrób kalibrację.'
  ),
  'motion.always': c(
    'Kontroler gra bez trzymania przycisku.',
    'Trzy szybkie kliknięcia włączają ciągłe granie, następne trzy je wyłączają i przycisk działa jak wcześniej. Pojedyncze kliknięcia niczego wtedy nie przerywają.',
    'Kliknij trzy razy i steruj samym przechylaniem.',
    'Punkt na ekranie ma wtedy przerywaną obwódkę. Przy ustawieniu „Cały czas” ten sam skrót wycisza i przywraca dźwięk. Nie działa w bębnach i gdy przycisk zmienia zestaw, nagrywa lub obsługuje pętlę.'
  ),
  'motion.lock': c(
    'Wyłącza wybrane ruchy, żeby łatwiej było sterować.',
    'Zablokowana oś stoi na środku, a zablokowane gesty nic nie robią. „Samo przechylanie” blokuje obrót, szybkość i gesty.',
    'Zablokuj „Przód–tył”, a ruch na boki zmieni tylko wysokość dźwięku.',
    'Kliknięcia przycisku działają mimo blokady.'
  ),
  'motion.reset': c(
    'Przywraca ustawienia fabryczne tylko tego kontrolera.',
    'Cofa czułość, blokady, głośność, kolor, brzmienie, przypisania i kierunek „w prawo”. Tryb gry i drugi kontroler zostają bez zmian.',
    'Użyj, gdy po wielu zmianach kontroler dziwnie reaguje.',
    'Tym samym przyciskiem od razu cofniesz przywrócenie.'
  ),
  'motion.map': c(
    'Lista połączeń: który ruch co zmienia i jak mocno.',
    'Suwak w prawo działa zgodnie z ruchem, w lewo odwrotnie. Efekty i siła obrazu dotyczą całości, reszta tylko nut tego kontrolera.',
    'Obrót → Cutoff 50%: skręt dłoni otwiera brzmienie.',
    'Głębokość FM słychać w brzmieniach z falami i FM. Obrót po chwili wraca do zera, bo kontroler nie ma kompasu.'
  ),
  'motion.button': c(
    'Co robi przycisk na kontrolerze.',
    'Gra dźwięk albo wykonuje wybraną akcję, np. zmienia zestaw.',
    'W trybie „Cały czas” ustaw przycisk na „Następny zestaw”.',
    'Gdy przycisk ma grać, zostaw „Gra dźwięk”.'
  ),
  'motion.gesture': c(
    'Akcje przypisane do ruchów.',
    'Potrząśnięcie, szarpnięcie, szybki obrót oraz podwójny i potrójny klik mogą włączać efekt, akcent, pętlę albo nagrywanie.',
    'Potrząśnięcie → Rozbłysk efektów.',
    'Rozpoznane gesty zapisują się też w nagraniu.'
  ),
  'motion.rate': c(
    'Ile pomiarów na sekundę wysyła kontroler.',
    'Więcej pomiarów to szybsza reakcja i większe zużycie jego baterii.',
    'Zostaw 104 Hz. Zmniejsz do 52 Hz, jeśli w diagnostyce przybywa przerw.',
    'Ustawienie działa dla obu kontrolerów.'
  ),
  'motion.log': c(
    'Zapis surowych danych z kontrolera do pliku.',
    'Nie ma w nim dźwięku. Pozwala odtworzyć ten sam ruch bez kontrolera i znaleźć przyczynę błędu.',
    'Nagraj 20 sekund ruchu, który źle działa, i wyślij plik twórcy.',
    'Format jest zgodny z programem TrikiScope.'
  )
};

/** Wyjaśnienie technik syntezy: dołączane do opisu instrumentów. */
export const ENGINES: Record<string, HelpEntry> = {
  sub: c(
    'Synteza subtraktywna: bogata fala, z której filtr odejmuje alikwoty.',
    'Ciepłe, analogowe brzmienia.',
    'Basy, leady, pady.',
    'Najważniejsze są fala, Unison i filtr.'
  ),
  add: c(
    'Synteza addytywna: dźwięk zbudowany z osobnych sinusów.',
    'Organy, dzwony, sztabki i membrany.',
    'Dźwięki uderzane, w których góra gaśnie szybciej.',
    'Najważniejsze są Układ składowych i Gaśnięcie góry.'
  ),
  fm: c(
    'Synteza FM: jedna fala bardzo szybko zmienia częstotliwość drugiej.',
    'Dzwonki, elektryczne pianina, cyfrowe basy.',
    'Dźwięki z jasnym atakiem i czystym ogonem.',
    'Najważniejsze są Proporcja, Głębokość i Obwiednia FM.'
  ),
  ring: c(
    'AM i modulacja pierścieniowa: mnożenie dwóch fal.',
    'Metaliczne, robotyczne i chropowate barwy.',
    'Efekty, dzwony, niskie głosy.',
    'Najważniejsza jest Proporcja modulatora.'
  ),
  wave: c(
    'Synteza wavetable: płynne przechodzenie między czterema widmami.',
    'Barwy, które żyją i mówią.',
    'Ruchome pady i basy.',
    'Najważniejsza jest Pozycja i to, co nią porusza.'
  ),
  grain: c(
    'Synteza granularna: dźwięk złożony z bardzo krótkich ziaren.',
    'Chmury, deszcz, rozciągnięta taśma.',
    'Tła i faktury.',
    'Najważniejsze są Gęstość i Długość ziarna.'
  ),
  string: c(
    'Model struny Karplusa-Stronga: impuls krąży w pętli i stopniowo ciemnieje.',
    'Szarpane struny bez użycia nagrań.',
    'Gitary, harfy, klawesyny.',
    'Najważniejsze są Jasność, Długość drgań i Miejsce szarpnięcia.'
  ),
  perc: c(
    'Synteza perkusyjna: opadający ton, szum i metal.',
    'Bębny, talerze, krople i lasery.',
    'Tryby Rhythm i Glissando.',
    'Najważniejszy jest Spadek wysokości.'
  ),
  sample: c(
    'Odtwarzanie Twojego nagrania w różnych wysokościach.',
    'Każdy dźwięk, który wczytasz.',
    'Głosy, odgłosy, własne instrumenty.',
    'Najważniejsze są Początek, Koniec i Powtarzanie.'
  ),
  noise: c(
    'Szum przepuszczony przez rezonatory strojone do nuty.',
    'Wiatr, oddech, flet, radio.',
    'Efekty i delikatne warstwy.',
    'Najważniejsze jest Skupienie szumu.'
  )
};
