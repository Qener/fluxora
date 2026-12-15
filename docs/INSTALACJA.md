# Budowanie APK z samego telefonu

Ten opis dotyczy zakładania projektu od zera. W tym repozytorium automat już działa, a gotowy plik jest w zakładce **Releases**.

Potrzebujesz konta GitHub i przeglądarki Chrome. Aplikacja GitHub nie wystarczy, bo nie wgrywa plików.

## Pierwszy raz

1. **Utwórz repozytorium.** Otwórz `github.com/new`. Nazwa: `fluxora`. Zaznacz **Private** i **Add a README file**, potem **Create repository**.
2. **Dodaj plik kompilacji.** W repozytorium wybierz **Add file → Create new file**. Jako nazwę wpisz dokładnie `.github/workflows/build-apk.yml`. Wklej całą zawartość pliku `build-apk.yml` i naciśnij **Commit changes**.
3. **Wgraj projekt.** Wybierz **Add file → Upload files**, wskaż `sonic-flow-FLUXORA.zip` i naciśnij **Commit changes**. Nie rozpakowuj go: kompilacja zrobi to sama i zapisze pliki w repozytorium.
4. **Poczekaj.** Zakładka **Actions** pokazuje postęp. Pierwsza kompilacja trwa dłużej, bo pobiera wszystkie narzędzia.
5. **Pobierz APK.** Wejdź w **Releases** i dotknij pliku `.apk`. W prywatnym repozytorium musisz być zalogowany.
6. **Zainstaluj.** Otwórz pobrany plik. Android poprosi o zgodę na instalowanie aplikacji z Chrome. Play Protect może ostrzec, że nie zna tego twórcy, bo aplikacja nie pochodzi ze sklepu.

Jeśli nie widzisz **Add file**, włącz w menu Chrome opcję **Wersja na komputer**.

## Kolejne wersje

- **Zmiana jednego pliku:** otwórz go na GitHubie, dotknij ołówka, popraw i zapisz. Nowy APK powstanie sam.
- **Cała nowa wersja:** wgraj nowy plik `sonic-flow-FLUXORA.zip` tak jak w kroku 3.
- **Kompilacja bez zmian:** **Actions → Zbuduj APK → Run workflow**.

Nowy APK instaluje się jako aktualizacja i zachowuje nagrania oraz presety.

## Podpis aplikacji

Pierwsza kompilacja tworzy klucz testowy `signing/test.p12` i zapisuje go w repozytorium. Dlatego repozytorium powinno być prywatne. Nie usuwaj tego pliku: APK z innym kluczem wymaga odinstalowania poprzedniej wersji, a to kasuje nagrania.

Do wydania publicznego użyj osobnego klucza i podaj go w **Settings → Secrets and variables → Actions** jako `SONIC_KEYSTORE_BASE64` i `SONIC_KEYSTORE_PASSWORD`. Alias klucza musi brzmieć `sonicflow`.

## Gdy kompilacja się nie uda

W **Actions** otwórz uruchomienie z czerwonym znakiem i krok, który się zatrzymał. Ostatnie linie mówią, co poszło nie tak.

| Krok | Najczęstsza przyczyna |
|---|---|
| Brak uruchomienia | Plik z kroku 2 ma inną nazwę lub folder |
| Rozpakuj wgrany projekt | Nazwa ZIP nie zaczyna się od `sonic-flow` ani `fluxora` albo plik nie leży w głównym katalogu |
| Zapisz rozpakowany projekt | W **Settings → Actions → General** wyłączono prawo zapisu |
| Zainstaluj pakiety, Skompiluj APK | Chwilowy błąd pobierania: użyj **Re-run jobs** |

Prywatne repozytoria mają miesięczny limit darmowych minut GitHub Actions. Aktualny stan widać w ustawieniach konta, w części **Billing**.

## Gdzie są nagrania

Sesje leżą w pamięci aplikacji. Wyeksportowane pliki trafiają do folderów **Muzyka/FLUXORA**, **Filmy/FLUXORA** i **Pobrane/FLUXORA**. Pliki z wersji sprzed zmiany nazwy zostają w folderach Sonic Flow. Na Androidzie 8 i 9 miejsce zapisu wybierasz w oknie systemowym. Odinstalowanie aplikacji usuwa sesje, ale nie wyeksportowane pliki.

Sesje z wersji przeglądarkowej przeniesiesz przez **Plik sesji** i **Wczytaj sesję**.
