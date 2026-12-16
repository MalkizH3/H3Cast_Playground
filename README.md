# H3Cast Playground 0.6.1

## Uruchomienie na Windowsie

Otwórz `dist/Start-H3Cast.pyw` w Pythonie 3.11. Launcher sprawdza, czy działa HotA, i w razie potrzeby uruchamia `C:\HotA eng\h3hota HD.exe`. Otwiera widok w przeglądarce i uruchamia oddzielny proces diagnostyczny x86. Pozostaw pliki w katalogu dist razem.

Do samego oglądania otwórz `dist/Playground.html` w Chrome. Wczytaj powtórkę i wskaż lokalny folder Data, aby użyć grafik z gry.

**„Zagraj za gracza”** przekazuje stan do testowego odbiornika x86. Potwierdzenie odbioru oznacza, że dane przeszły walidację. HotA nie rozpoczyna jeszcze walki z tego stanu.

## Budowanie

W katalogu projektu uruchom w PowerShellu poniższe polecenia. Potrzebujesz Node.js z npm i Zig 0.13.0 w PATH. Możesz też podać ścieżkę do zig.exe parametrem -Zig.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
./scripts/build-native.ps1
npm run build
npm test
py -3.11 -I tests/smoke.py
```

Dla samego HTML możesz pominąć Zig i test odbiornika. Skrypt pakujący preferuje pliki z build, a w drugiej kolejności używa lokalnej pary z local/bin. Zmiany w źródłach wymagają ponownego zbudowania dist.

Opcjonalny plik `local/replays.json` zawiera tablicę powtórek w Base64. Bez niego zaimportuj plik .h3cast w interfejsie. **Wygenerowany HTML zawiera wszystkie dołączone powtórki. Zachowaj go lokalnie.**

## Dodatkowe testy

- `npm run regression` sprawdza lokalny zestaw powtórek i odbiornik x86.
- `py -3.11 -I tests/smoke.py --browser` sprawdza widok w Chrome z lokalnymi meczami. Wymaga Playwright. Zmienna PLAYWRIGHT_PATH wskazuje moduł, a HOTA_DATA pozwala sprawdzić grafiki z katalogu Data.

[Architektura](docs/ARCHITECTURE.md) · [Stan prac](docs/PROGRESS.md) · [Format komunikacji](docs/CONTRACT.md)
