# H3Cast Playground 0.9.0

## Jak zagrać

1. Otwórz Start-H3Cast.pyw w Pythonie 3.11 na Windowsie. W nagłówku sprawdź wersję 0.9.0. Stary starter trzeba zamknąć. Sam plik HTML służy do oglądania powtórek.
2. Wybierz ruch gracza po zakończeniu Taktyki. Dla pierwszej walki dobrym przykładem jest akcja 24, runda 3, Tytan na polu 171. Gdy w danej klatce rusza się przeciwnik, użyj „Następna tura gracza”.
3. Wybierz „Zagraj za gracza”. Zostaw zaznaczone obie opcje i kliknij „Rozegraj w HotA”. Trening zaczyna się bez Taktyki dla obu bohaterów.
4. Pozostaw aktywne osobne okno gry 800 × 600. Gdy Windows pozostawi przeglądarkę na wierzchu, użyj Alt+Tab. Daj grze chwilę na ustawienie oddziałów. Starter po ponownym odczycie podaje liczbę zgodnych pozycji i HP, rundę oraz pole oddziału gracza.
5. „Wróć do analizy” zachowuje pozycję suwaka. Aby zakończyć trening, zamknij tylko treningowe okno gry przez Alt+F4 i potwierdź wyjście.

## Co odtwarza wersja 0.9

HotA otwiera nową walkę z ocalałymi oddziałami. Starter ustawia zajęte pola obu stron i obrażenia ostatniej jednostki przy zgodnym maksymalnym HP. Przy ruchu gracza odtwarza numer rundy, informację o wykonanych ruchach i czekaniu, fazę oczekiwania oraz aktywny oddział. Dla klatki Taktyki, ruchu przeciwnika lub braku aktywnego oddziału odtwarza pozycje i HP. W tych trzech przypadkach silnik sam ustala pierwszy ruch.

Generator przekazuje statystyki, umiejętności dodatkowe, wyposażone artefakty i poznane czary bohatera. HotA może przeliczyć premie. Nadal występują różnice w manie, aktywnych efektach, strzałach, kontratakach, obronie, morale, stanie losowym i dalszej kolejności ruchów. Nie kopiujemy plecaka ani doświadczenia. Obrońca w roli gracza gra jako atakujący, zachowując położenie oddziałów względem terenu. Obsługiwane są bitwy polowe z maksymalnie siedmioma zwykłymi oddziałami po każdej stronie. Garnizon odwzorowuje neutralną armię. Oblężenia, klony i przywołania są poza zakresem.

Jeżeli komputer wykona ruch przed zatrzymaniem gry lub nie uda się rozpoznać pierwszej tury gracza, zamknij trening. Odznacz „Pomiń fazę Taktyki i ustaw turę gracza” i ponów próbę. Wtedy starter rozstawi oddziały przed rozpoczęciem właściwej walki. W razie potrzeby doda albo podniesie Taktykę w prywatnym scenariuszu, o ile nie usunie innej umiejętności. Po ustawieniu zatwierdź „Tactics Phase” i wybierz „Start Combat”. Wyłączenie obu opcji zachowuje zwykły start ze standardowym szykiem i pełnym HP.

## Oddzielny profil

Starter przygotowuje prywatną kopię plików potrzebnych do treningu w local/arena08, około 535 MiB. W samodzielnym wydaniu lokalny katalog znajduje się w dist. Menu angielskiej HotA 1.8.1 działa w oknie 800 × 600. Jeśli HotA jest już otwarta, starter uruchomi treningową kopię dopiero na żądanie. Nie obsługuje okien uruchomionych poza tą sesją. Trening jest przeznaczony do gry jednoosobowej offline. Nie używaj katalogu treningowego do własnych map, zapisów ani gry online.

W tle powstaje wewnętrzny scenariusz Maps/Playground.h3m. Starter sam wybiera grę jednoosobową i rozpoczyna starcie. Nie pobiera map z sieci i nie odczytuje prywatnych zapisów gry. Dane pochodzą z plików .h3cast. Sam dist/Playground.html działa jako przeglądarka powtórek z ręcznym wyborem folderu Data.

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

Opcjonalny plik `local/replays.json` zawiera tablicę powtórek w Base64. Bez niego zaimportuj plik .h3cast w interfejsie. **Wygenerowany HTML zawiera wszystkie dołączone powtórki. Zachowaj go lokalnie.**

## Dodatkowe testy

- `npm run regression` sprawdza lokalny zestaw powtórek i odbiornik x86.
- `py -3.11 -I tests/smoke.py --browser` sprawdza widok w Chrome z lokalnymi meczami. Wymaga Playwright. Zmienna PLAYWRIGHT_PATH wskazuje moduł, a HOTA_DATA pozwala sprawdzić automatyczny i ręczny odczyt grafik z katalogu Data. Opcjonalny argument --launch uruchamia też prawdziwą HotA, jeśli jeszcze nie działa. Test --launch nie otwiera meczu i nie zamyka gry. Osobny test --browser --practice uruchamia trening dla akcji 24 w pierwszej wbudowanej walce. Wymaga wolnego profilu, pozostawia okno treningowe i może przejąć fokus.

[Architektura](docs/ARCHITECTURE.md) · [Stan prac](docs/PROGRESS.md) · [Format komunikacji](docs/CONTRACT.md)
