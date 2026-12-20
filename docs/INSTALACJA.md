# Budowanie APK z samego telefonu

Ten opis dotyczy zakładania projektu od zera. W tym repozytorium automat już działa, a gotowy plik jest w zakładce **Releases**.

Potrzebujesz konta GitHub i przeglądarki Chrome. Aplikacja GitHub nie wystarczy, bo nie wgrywa plików.

## Pierwszy raz

1. **Utwórz repozytorium.** Otwórz `github.com/new`. Nazwa: `fluxora`. Zaznacz **Private** i **Add a README file**, potem **Create repository**.
2. **Dodaj plik kompilacji.** W repozytorium wybierz **Add file → Create new file**. Jako nazwę wpisz dokładnie `.github/workflows/build-apk.yml`. Wklej całą zawartość pliku `build-apk.yml` i naciśnij **Commit changes**.
3. **Wgraj projekt.** Wybierz **Add file → Upload files**, wskaż `FLUXORA.zip` i naciśnij **Commit changes**. Nie rozpakowuj go: kompilacja zrobi to sama i zapisze pliki w repozytorium.
4. **Poczekaj.** Zakładka **Actions** pokazuje postęp. Pierwsza kompilacja trwa dłużej, bo pobiera wszystkie narzędzia.
5. **Pobierz APK.** Wejdź w **Releases** i dotknij pliku `.apk`. W prywatnym repozytorium musisz być zalogowany.
6. **Zainstaluj.** Otwórz pobrany plik. Android poprosi o zgodę na instalowanie aplikacji z Chrome. Play Protect może ostrzec, że nie zna tego twórcy, bo aplikacja nie pochodzi ze sklepu.

Jeśli nie widzisz **Add file**, włącz w menu Chrome opcję **Wersja na komputer**.

## Kolejne wersje

- **Zmiana jednego pliku:** otwórz go na GitHubie, dotknij ołówka, popraw i zapisz. Nowy APK powstanie sam.
- **Cała nowa wersja:** wgraj nowy plik `FLUXORA.zip` tak jak w kroku 3.
- **Kompilacja bez zmian:** **Actions → Zbuduj APK → Run workflow**.

Nowy APK instaluje się jako aktualizacja i zachowuje nagrania oraz presety.

Od wersji 0.11.2 nie trzeba szukać pliku ręcznie: **Ustawienia → Aktualizacja → Sprawdź teraz**. Aplikacja pobiera APK z wydań na GitHubie, sprawdza sumę kontrolną i numer wersji, a Android pyta o zgodę. Za pierwszym razem trzeba zezwolić FLUXORA na instalowanie aplikacji. Włączone „Wersje próbne” proponują też wydania `beta-N`.

## Podpis aplikacji

Klucz podpisu jest zapisany w **Settings → Secrets and variables → Actions** jako dwa sekrety: `FLUXORA_KEYSTORE_BASE64` (plik klucza PKCS12 w formacie base64, alias `fluxora`) i `FLUXORA_KEYSTORE_PASSWORD`. Nigdy nie dodawaj klucza do plików repozytorium.

Bez sekretów kompilacja jest próbna: sprawdza projekt, ale niczego nie publikuje. Kopię klucza trzymaj w bezpiecznym miejscu. Bez niego nie da się wydać aktualizacji już zainstalowanej aplikacji.

## Gdy kompilacja się nie uda

W **Actions** otwórz uruchomienie z czerwonym znakiem i krok, który się zatrzymał. Ostatnie linie mówią, co poszło nie tak.

| Krok | Najczęstsza przyczyna |
|---|---|
| Brak uruchomienia | Plik z kroku 2 ma inną nazwę lub folder |
| Rozpakuj wgrany projekt | Nazwa ZIP nie zaczyna się od `fluxora` albo plik nie leży w głównym katalogu |
| Przygotuj klucz podpisu | Sekret wklejono niepełny albo z literówką |
| Zapisz rozpakowany projekt | W **Settings → Actions → General** wyłączono prawo zapisu |
| Zainstaluj pakiety, Skompiluj APK | Chwilowy błąd pobierania: użyj **Re-run jobs** |

W publicznym repozytorium kompilacja jest bezpłatna. Prywatne mają miesięczny limit darmowych minut GitHub Actions. Aktualny stan widać w ustawieniach konta, w części **Billing**.

## Gdzie są nagrania

Sesje leżą w pamięci aplikacji. Wyeksportowane pliki trafiają do folderów **Muzyka/FLUXORA**, **Filmy/FLUXORA** i **Pobrane/FLUXORA**. Na Androidzie 8 i 9 miejsce zapisu wybierasz w oknie systemowym. Odinstalowanie aplikacji usuwa sesje, ale nie wyeksportowane pliki.

Sesje z wersji przeglądarkowej przeniesiesz przez **Plik sesji** i **Wczytaj sesję**.
