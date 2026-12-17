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
| Przycisk, lista, wiersz | 48 i więcej |
| Klawisz dolnego paska, pasek górny | 62 / 56 |
| Ikona | 24 |
| Odstępy | 4, 8, 12, 16, 24 |
| Zaokrąglenia | 10, 14, 20 |

„Mniejsze” i „Duże” mnożą wszystko przez `--z` (0,92 i 1,16). `--k` zdejmuje z tekstu powiększenie systemowe Androida, żeby układ się nie rozjechał.

## Zasady

1. Obszar dotyku ma co najmniej 44, zwykle 48. Mały znak (ⓘ, strzałka, wartość) powiększa `::after`.
2. Jedna główna akcja na sekcję ma kolor akcentu.
3. Zaznaczenie to kolor i obramowanie albo wypełnienie, nigdy sam kolor tekstu.
4. Trzy poziomy: szybki panel nad instrumentem, sekcje na stronie, pełny ekran modułu.
5. Przycisk „Przywróć” pojawia się dopiero po zmianie.
6. Ekran powitalny ma osobny plik i nie korzysta z rozmiarów kontrolek.
7. Na słabszych telefonach (`body.lite`) panele są kryjące zamiast rozmytych.

## Komponenty (`src/ui/controls.tsx`)

`Slider`, `Select`, `Field`, `Pick`, `Switch`, `Choice`, `Button`, `Item` (wiersz listy), `Section` (dział z przywracaniem), `Fold` (dział zwijany), `Head`, `Info`.
