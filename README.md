# H3Cast Playground 0.9.1

**[Jak to działa? Od powtórki H3Cast do grywalnej bitwy w HotA](JAK-TO-DZIALA.md)** · Kopia treningowa, generowanie mapy i przejęcie tury

## Jak zagrać

1. Otwórz Start-H3Cast.pyw w Pythonie 3.11 na Windowsie. W nagłówku sprawdź wersję 0.9.1. Stary starter trzeba zamknąć. Sam plik HTML służy do oglądania powtórek.
2. Kliknij „Otwórz .h3cast”, wybierz swój mecz i przejdź do ruchu gracza po zakończeniu Taktyki. Dla pierwszej walki dobrym przykładem jest akcja 24, runda 3, Tytan na polu 171. W walce z neutralnymi użyj „Następna tura gracza”, jeśli ruch należy do przeciwnika.
3. Wybierz „Zagraj za gracza”. Przy dwóch graczach wybierz „Rozegraj w HotA · Hot Seat” lub „Rozegraj oblężenie · Hot Seat”. W bitwie polowej bez maszyn domyślne opcje odtwarzają pozycje i pomijają Taktykę.
4. Pozostaw aktywne osobne okno gry 800 × 600. Gdy Windows pozostawi przeglądarkę na wierzchu, użyj Alt+Tab. Daj grze chwilę na ustawienie oddziałów. Starter po ponownym odczycie podaje liczbę zgodnych pozycji i HP, rundę oraz pole oddziału gracza.
5. „Wróć do analizy” zachowuje pozycję suwaka. Aby zakończyć trening, zamknij tylko treningowe okno gry przez Alt+F4 i potwierdź wyjście.

## Tryby treningu w 0.9.1

- **Hot Seat** uruchamia się automatycznie dla dwóch bohaterów lub dwóch różnych właścicieli armii. Każdy z graczy steruje swoją stroną na tym samym komputerze. Atakujący zostaje po lewej, a obrońca po prawej, niezależnie od tego, którego gracza obserwowano. W zwykłej bitwie polowej można zacząć od ruchu dowolnej strony.
- **Gra jednoosobowa** pozostaje dla walk z neutralnymi oddziałami i demonstracji.
- **Oblężenie** pokazuje w podglądzie stan bramy i murów dla wybranej akcji. Trening rozpoczyna nowe starcie z ocalałymi oddziałami, pełnymi HP i odbudowanymi fortyfikacjami. HotA ustala szyk, maszyny i kolejkę. Także w bitwach polowych z czynnymi maszynami wojennymi trening zaczyna się od pierwszej rundy.
- **Korekta pierścienia** pojawia się, jeśli ten sam pierścień dający +1 HP widziano w tym samym slocie przed i po walce, w ostatnim odczycie slot jest pusty, a różnica HP pasuje do wszystkich zwykłych oddziałów co najmniej dwóch typów. Opcję można odznaczyć. Dotyczy tylko kopii przekazywanej do treningu.
- **Poziom mapy** widoczny przy współrzędnych oznacza powierzchnię (Z=0) albo podziemia (Z=1). Trening korzysta z tego poziomu, gdy powtórka pozwala ustalić pole walki. Przy braku jednoznacznego pola nadal używa zastępczej lokalizacji na powierzchni.
- **Podgląd** pokazuje oba pola dużego oddziału. Możesz kliknąć dowolne z nich. Grafiki pochodzą z archiwów w katalogu Data. Dla nieznanej nazwy tła program próbuje dobrać obraz według typu terenu.

## Co odtwarza zwykła bitwa polowa

HotA otwiera nową walkę z ocalałymi oddziałami. Starter ustawia zajęte pola obu stron i obrażenia ostatniej jednostki przy zgodnym maksymalnym HP. Przy ruchu gracza odtwarza numer rundy, informację o wykonanych ruchach i czekaniu, fazę oczekiwania oraz aktywny oddział. W fazie Taktyki, przy ruchu komputera lub bez potwierdzonego oddziału silnik sam ustala pierwszy ruch.

Generator przekazuje statystyki, umiejętności dodatkowe, wyposażone artefakty i poznane czary bohatera. HotA może przeliczyć premie. Nadal występują różnice w manie, aktywnych efektach, strzałach, kontratakach, obronie, morale, stanie losowym i dalszej kolejności ruchów. Nie kopiujemy plecaka ani doświadczenia. Obsługiwane są bitwy polowe z maksymalnie siedmioma zwykłymi oddziałami po każdej stronie. Garnizon odwzorowuje neutralną armię. Klony i przywołania są poza zakresem.

Jeżeli komputer wykona ruch przed zatrzymaniem gry lub nie uda się rozpoznać pierwszej tury gracza, zamknij trening. Odznacz „Pomiń fazę Taktyki i ustaw turę gracza” i ponów próbę. Wtedy starter rozstawi oddziały przed rozpoczęciem właściwej walki. W razie potrzeby doda albo podniesie Taktykę w prywatnym scenariuszu, o ile nie usunie innej umiejętności. Po ustawieniu zatwierdź „Tactics Phase” i wybierz „Start Combat”. Wyłączenie obu opcji zachowuje zwykły start ze standardowym szykiem i pełnym HP.

## Oddzielny profil

Starter przygotowuje prywatną kopię plików potrzebnych do treningu w local/arena08, około 535 MiB. W samodzielnym wydaniu lokalny katalog znajduje się w dist. Menu angielskiej HotA 1.8.1 działa w oknie 800 × 600. Jeśli HotA jest już otwarta, starter uruchomi treningową kopię dopiero na żądanie. Nie obsługuje okien uruchomionych poza tą sesją. Oba tryby treningu działają lokalnie offline. Nie używaj katalogu treningowego do własnych map, zapisów ani gry online.

W tle powstaje wewnętrzny scenariusz Maps/Playground.h3m. Starter sam wybiera odpowiedni tryb gry i rozpoczyna starcie. Nie pobiera map z sieci i nie odczytuje prywatnych zapisów gry. Dane pochodzą z plików .h3cast. Sam dist/Playground.html działa jako przeglądarka powtórek z ręcznym wyborem folderu Data.

## Budowanie

W katalogu projektu uruchom w PowerShellu poniższe polecenia. Potrzebujesz Node.js z npm i Zig 0.13.0 w PATH. Możesz też podać ścieżkę do zig.exe parametrem -Zig.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
./scripts/build-native.ps1
npm run build
npm test
py -3.11 -I tests/check_bridge.py
py -3.11 -I tests/check_deployment.py
py -3.11 -I tests/smoke.py
```

Dla samego HTML możesz pominąć Zig i test odbiornika. Host i DLL muszą pochodzić z tego samego wydania. Skrypt pakujący używa pary z build. Starsze pliki odbiornika 0.6 nie są zgodne. Zmiany w źródłach wymagają ponownego zbudowania dist.

Program startuje z pustą listą meczów. Plik `local/replays.json` służy wyłącznie do testów i nie trafia do HTML.

## Dodatkowe testy

- `npm run regression` sprawdza lokalny zestaw powtórek i odbiornik x86.
- `py -3.11 -I tests/smoke.py --browser` sprawdza widok w Chrome z lokalnymi meczami. Wymaga Playwright. Zmienna PLAYWRIGHT_PATH wskazuje moduł, a HOTA_DATA pozwala sprawdzić automatyczny i ręczny odczyt grafik z katalogu Data. Opcjonalny argument --launch uruchamia też prawdziwą HotA, jeśli jeszcze nie działa. Test --launch nie otwiera meczu i nie zamyka gry. Osobny test --browser --practice uruchamia trening dla akcji 24 w pierwszej walce testowej. Wymaga wolnego profilu, pozostawia okno treningowe i może przejąć fokus.

[Architektura](docs/ARCHITECTURE.md) · [Stan prac](docs/PROGRESS.md) · [Format komunikacji](docs/CONTRACT.md)
