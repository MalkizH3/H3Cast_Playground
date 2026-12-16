# H3Cast Playground 0.6 — mapa projektu i wznowienie pracy

Stan z 15 grudnia 2026. Aktualna wersja znajduje się w tym katalogu. Punkt wejścia to [Start-H3Cast-v0.6.pyw](Start-H3Cast-v0.6.pyw). [README](README.md) opisuje obsługę i kompilację.

## Cel użytkownika

W analizie archiwalnej walki klikam „Zagraj za gracza”. Oryginalny silnik HotA w lokalnej sesji offline ma pokazać tę samą pozycję i przyjąć decyzję właściwego oddziału. Po wyjściu wracam do tego samego momentu analizy. Bez generowania mapy, wybierania scenariusza lub restartowania bitwy od początku.

## Gdzie kończy się działający kod

```text
Start-H3Cast-v0.6.pyw
  ├─ HotA HD                          osobny proces, brak odbiornika w grze
  ├─ Chrome / Playground              wybór akcji, lokalne grafiki
  ├─ Session + Handler                kolejka jednego żądania w RAM
  └─ H3PGHost.exe → H3PGReceiver.dll   osobny odbiornik testowy

Chrome → stage → Session ← poll ← H3PGHost + DLL
Chrome ← status ← Session ← decoded ← DLL
```

Wspólny start nie przekazuje sterowania. Zmienne sesji dostaje H3PGHost, a gra ich nie dostaje. Kod rozpoznaje też komunikat ack dla trybu game, ale pakiet nie zawiera modułu gry wysyłającego takie potwierdzenie. Status decoded potwierdza odczyt wybranych pól. Nawet zgodny ack wymagałby osobnego testu rzeczywistego ruchu.

## Gdzie szukać zmian

| Obszar | Plik i punkt wejścia |
|---|---|
| Odczyt powtórki, stan po zmianie rundy | [HTML](H3Cast-Playground-v0.6.html), parse, enrich, freezeTurn |
| Wybór oddziału i wysłanie pozycji | Ten sam HTML, eligible, findTurn, obsługa przycisku take |
| Rysowanie i animacja | Ten sam HTML, draw, buildScene, advance |
| Zasoby instalacji | Ten sam HTML, mount, hotIndex, raster, d32 |
| Start procesów, walidacja i protokół | [Starter](Start-H3Cast-v0.6.pyw), launch, check, Handler, Session.dispatch |
| Format danych C | [receiver.h](src/receiver.h), [decoder.c](src/decoder.c) |
| Połączenie lokalne | [transport.c](src/transport.c), [host.c](src/host.c), [kontrakt](src/CONTRACT.md) |
| Wyniki dotychczasowych prób | [MODLOG](src/MODLOG.md) |

## Jak wrócić po przerwie

1. Sprawdź bieżący katalog i wersję. Katalog universal-modder zawiera zewnętrzne narzędzia. Jego historia Git nie obejmuje Playground.
2. Z katalogu H3Cast-0.6 uruchom `py -3.11 -I src/test.py`. Ten test sprawdza pakiet syntetyczny bez uruchamiania gry.
3. Pełniejsze testy w katalogu roboczym używają work/test6.py, work/browser6.cjs i work/testframes.ndjson. Generator work/dump.cjs wskazuje na v0.5. Przed kolejnymi zmianami wygeneruj próbki z bieżącego kodu i sprawdź różnice. Nie dopisuj powtórnie do istniejącego pliku próbek.
4. Najpierw ustal, czy dostępny jest wspierany punkt wejścia w silniku HotA do utworzenia i wznowienia bitwy offline. Bez niego nie oznaczaj przejęcia jako działającego. Nie zastępuj celu kolejnym potwierdzeniem z programu testowego.
5. Pierwszą próbę w grze porównaj z powtórką przed decyzją. Sprawdź rundę, aktywny oddział, pozycje obu armii, HP, efekty, legalny ruch gracza oraz powrót do analizy. Stan generatora losowego i pełna kolejka pozostają niepotwierdzone.

## Najważniejszy porządek w kodzie

Utwórz jedno źródło bieżącej wersji i osobny katalog wynikowy. Skrypt work/update6.py tworzy 0.6 przez zamiany tekstu w 0.5, więc może nadpisać późniejsze poprawki. Wydziel logikę powtórek, renderowanie, połączenie i dane przykładowe. Zachowaj możliwość składania pojedynczego HTML. Przenieś testy do projektu, a lokalne powtórki i dane graczy trzymaj poza publicznym repozytorium.
