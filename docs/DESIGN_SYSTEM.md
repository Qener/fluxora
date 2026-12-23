# System projektowy

Wartości są w `src/styles/tokens.css`. Komponenty biorą je stamtąd i nie wpisują własnych liczb.

## Kolory

| Token | Do czego |
| --- | --- |
| `--cyan`, `--teal`, `--violet`, `--magenta` | Marka. Cyjan to akcent interfejsu (`--a`), reszta oznacza moduły i ręce |
| `--tone` | Kolor bieżącego brzmienia. Tylko obraz, linie nut i kula, nigdy przyciski |
| `--s0` do `--s4` | Powierzchnie, od tła strony do aktywnego elementu |
| `--ink`, `--dim` | Tekst główny i pomocniczy |
| `--bad`, `--warn`, `--ok` | Nagrywanie i usuwanie, wyciszenie, solo |

## Rozmiary (Zwykłe)

| Element | Wartość |
| --- | --- |
| Tekst: pomocniczy, kontrolki, podstawowy | 12,5 / 14 / 15 |
| Nagłówek sekcji, tytuł ekranu | 17 / 21 |
| Przycisk, lista, wiersz | 44 × `--z` (Małe 33, Zwykłe 38, Duże 46) |
| Klawisz dolnego paska, pasek górny | 62 / 56 |
| Ikona | 24 |
| Odstępy | 4, 8, 12, 16, 24 |
| Zaokrąglenia | 10, 14, 20 |

Od 0.11.2 kontrolki i odstępy skaluje `--z` (Małe 0,76, Zwykłe 0,86, Duże 1,04), a tekst osobno `--zt` (0,88, 0,94, 1,06), więc tekst maleje wolniej i nie schodzi poniżej 11 px. Autor poprosił o mniej przewijania kosztem rozmiaru przycisków. `--k` zdejmuje z tekstu powiększenie systemowe Androida, żeby układ się nie rozjechał.

## Zasady

1. Obszar dotyku ma co najmniej 32 (Małe) lub 36 (Zwykłe); małe przyciski na polu gry mają 33 widoczne i ok. 43 do dotyku. Mały znak (ⓘ, strzałka, wartość) powiększa `::after`.
2. Jedna główna akcja na sekcję ma kolor akcentu.
3. Zaznaczenie to kolor i obramowanie albo wypełnienie, nigdy sam kolor tekstu.
4. Panel, menu i listy zajmują najwyżej około dwóch trzecich ekranu. Na cały ekran powiększa je tylko użytkownik.
5. Przycisk „Przywróć” pojawia się dopiero po zmianie.
6. Ekran powitalny ma osobny plik i nie korzysta z rozmiarów kontrolek.
7. Na słabszych telefonach (`body.lite`) panele są kryjące zamiast rozmytych.

8. Jedna funkcja to jeden wiersz: nazwa po lewej, suwak, przełącznik albo przesuwany rząd po prawej.
9. Do 9 możliwości widać od razu w przesuwanym rzędzie (`Strip`). Dłuższy wybór to lista ze skokami do działów i wyszukiwarką.
10. Suwak reaguje na przesunięcie, nie na dotknięcie (`src/ui/drag.ts`).
11. Każda funkcja z `FEATURES` ma miejsce w `src/ui/find.ts`, więc da się ją znaleźć. Pilnuje tego test.

## Komponenty (`src/ui/controls.tsx`)

`Slider`, `Select`, `Strip`, `Field`, `Pick`, `Switch`, `Choice`, `Button`, `Item` (wiersz listy), `Section` (dział z przywracaniem), `Fold` (dział zwijany), `Head`, `Info`.
