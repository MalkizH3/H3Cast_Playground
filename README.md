# H3Cast Playground 0.8.0

## Jak zagrać

1. Uruchom Start-H3Cast.pyw w Pythonie 3.11 na Windowsie. Działa zarówno z katalogu projektu, jak i z dist. Jeśli poprzednia karta ma numer 0.7, otwórz nowy starter. Dla tej instalacji źródłem jest C:\HotA eng.
2. Wybierz mecz i walkę. Przesuń suwak do wybranej akcji. Przycisk „Zagraj za gracza” otworzy podgląd oddziałów. Grafiki pochodzą z archiwów lokalnej gry.
3. Kliknij „Rozegraj w HotA”. Drugi przycisk pozwala zamiast tego przetestować 20 pikinierów przeciw 30 goblinom.
4. Pozostaw aktywne osobne okno gry 800 × 600. Gdy Windows pozostawi przeglądarkę na wierzchu, użyj Alt+Tab, żeby przejść do okna treningowego. Zaczekaj na ekran bitwy. W fazie taktyki może pojawić się zwykły komunikat gry.
5. „Wróć do analizy” zachowuje pozycję suwaka. Aby zakończyć trening, zamknij tylko treningowe okno gry przez Alt+F4 i potwierdź wyjście. Przed kolejnym starciem zamknij poprzedni trening.

## Co odtwarza wersja 0.8

To nowa walka od początku z ocalałymi oddziałami z wybranej klatki. Sterujesz stroną gracza po lewej. Skład i liczebności są przenoszone z powtórki. Generator wpisuje również dostępne statystyki, umiejętności dodatkowe, wyposażone artefakty i poznane czary bohatera. HotA może przeliczyć premie. Nie kopiujemy plecaka ani doświadczenia. Oryginalny obrońca w roli gracza zamienia się stronami z atakującym.

HotA ustawia oddziały od nowa i wylicza manę, inicjatywę i przeszkody. Nie odtwarzamy utraconego HP ostatniej jednostki, zużytych strzałów, pozycji, aktywnych efektów, losowości ani fazy rundy. Obsługiwane są bitwy polowe z maksymalnie siedmioma zwykłymi oddziałami po każdej stronie. Garnizon odwzorowuje neutralną armię. Oblężenia, klony i przywołania nie są obsługiwane.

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
py -3.11 -I tests/smoke.py
```

Dla samego HTML możesz pominąć Zig i test odbiornika. Host i DLL muszą pochodzić z tego samego wydania. Skrypt pakujący używa pary z build. Starsze pliki odbiornika 0.6 nie są zgodne. Zmiany w źródłach wymagają ponownego zbudowania dist.

Opcjonalny plik `local/replays.json` zawiera tablicę powtórek w Base64. Bez niego zaimportuj plik .h3cast w interfejsie. **Wygenerowany HTML zawiera wszystkie dołączone powtórki. Zachowaj go lokalnie.**

## Dodatkowe testy

- `npm run regression` sprawdza lokalny zestaw powtórek i odbiornik x86.
- `py -3.11 -I tests/smoke.py --browser` sprawdza widok w Chrome z lokalnymi meczami. Wymaga Playwright. Zmienna PLAYWRIGHT_PATH wskazuje moduł, a HOTA_DATA pozwala sprawdzić automatyczny i ręczny odczyt grafik z katalogu Data. Opcjonalny argument --launch uruchamia też prawdziwą HotA, jeśli jeszcze nie działa. Test --launch nie otwiera meczu i nie zamyka gry. Osobny test --browser --practice uruchamia trening dla akcji 24 w pierwszej wbudowanej walce. Wymaga wolnego profilu, pozostawia okno treningowe i może przejąć fokus.

[Architektura](docs/ARCHITECTURE.md) · [Stan prac](docs/PROGRESS.md) · [Format komunikacji](docs/CONTRACT.md)
