# Decyzje

Krótko: co wybrano, dlaczego i co odrzucono. Decyzje o silniku dźwięku są w `ARCHITEKTURA.md`.

| Decyzja | Powód | Odrzucone |
| --- | --- | --- |
| Koniec z trybem prostym i zaawansowanym | Te same funkcje były w dwóch miejscach, a szczegóły chował przełącznik. Teraz proste rzeczy są pierwsze, a reszta obok | Dwa osobne widoki |
| Stały kolor interfejsu | Kolor z palety brzmienia bywał zbyt ciemny, żeby przeczytać przycisk | Akcent zmieniany z każdym brzmieniem |
| Dolny pasek tylko do grania | Pięć klawiszy mieści się z podpisami na 320 punktach | Sześć modułów na dole |
| Strefy przed `core.input()` | Looper i nagranie dostają gotowe nuty, więc nie muszą znać stref | Strefy w obrazie albo w mapowaniu |
| Przekroczenie granicy strefy to nowa nuta | Zmiana instrumentu w trakcie głosu wymagałaby przebudowy silnika i trzasków | Przenikanie brzmień |
| Przycisk loopera w strefie działa tylko na dotknięcie | Przejazd palcem nie może kasować ani nagrywać | Reakcja na wejście w strefę |
| Własne gesty przez DTW | Działa z trzech powtórzeń, bez uczenia modelu i bez sieci | Sieć neuronowa |
| Wyprzedzanie ruchu wyłączone | Pomaga w płynnym ruchu, szkodzi przy zatrzymaniu | Włączone dla wszystkich |
| Akord wybierany w chwili naciśnięcia | Obrót sam wraca do zera, więc trzymany akord zmieniałby się bez woli gracza | Zmiana w trakcie nuty |
| Limit warstw pętli zależny od telefonu | Każda warstwa to kolejne głosy; słaby telefon zacząłby się zacinać | Jedna liczba dla wszystkich |
| Pętla zapisuje się jako sesja | Jeden format, jeden mikser i jeden eksport | Osobny plik i osobny eksport loopera |
| Wydania z gałęzi roboczych jako Pre-release | Link „najnowsze wydanie” zawsze prowadzi do wersji stabilnej | Publikacja razem ze stabilnymi |
| Panel zawsze nad polem gry, nie na całym ekranie | Zmiany słychać i widać od razu, a grać można bez zamykania menu | Pełny ekran dla każdego modułu |
| Suwak liczy przesunięcie, a nie miejsce dotknięcia | Cały wiersz jest suwakiem, więc przewijanie listy nie może zmieniać wartości | Wąski tor z uchwytem |
