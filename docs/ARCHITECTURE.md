# Przepływ danych

1. **core/replay.js** odtwarza stan z powtórki. **units.js** zawiera dane jednostek. **turn.js** odpowiada za wybór tury i przygotowanie stanu do przekazania.
2. **frontend/app.js** obsługuje interakcje i odtwarzanie. Moduły dom, render, geometry, assets i animation obsługują widok, pole bitwy, grafiki i animacje.
3. **frontend/bridge.js** komunikuje się z lokalnym serwerem. **Start-H3Cast.pyw** uruchamia procesy, **bridge/server.py** obsługuje HTTP, a **bridge/session.py** przechowuje stan sesji.
4. **native/src/host.c** uruchamia osobny proces diagnostyczny. **transport.c** obsługuje komunikację, a **decoder.c** sprawdza dane wejściowe. Moduł **projection.c** serializuje pola struktur C. **bridge/projection.py** wylicza wynik niezależnie z oryginalnego pakietu. Niezgodność dowolnego porównywanego pola kończy test błędem.
5. **bridge/hota.py** odczytuje stan procesu oraz wycinki archiwów. **frontend/installation.js** udostępnia wycinki czytnikowi grafik w takim samym formacie jak lokalnie wybrany folder. **core/audit.js** opisuje dane dostępne w powtórce niezależnie od połączenia z odbiornikiem.

6. **frontend/practice.js** wysyła wybraną klatkę do **bridge/arena.py**. Generator tworzy prywatny scenariusz, a **bridge/window.py** rozpoznaje obszary interfejsu w oknie uruchomionym przez ten starter. Otwiera trening wyłącznie w tej kopii. Kanał x86 pozostaje oddzielnym testem.

7. **bridge/deployment.py** dopasowuje żywe oddziały i zajęte pola. **bridge/initiative.py** wybiera aktywny oddział po stronie gracza i odtwarza flagi kolejki. **bridge/combat.py** odczytuje dane z procesu utworzonego przez starter i sprawdza poprawność zmian. W tym trybie sterowanie przez okno kończy się na mapie przygody. Widok w przeglądarce pokazuje wynik odczytu danych gry w sekcji treningu.

## Budowanie

Skrypt build-native.ps1 kompiluje kod C do build. Skrypt build.mjs łączy moduły JavaScript, CSS, szablon i opcjonalne dane w jeden plik HTML, a następnie kopiuje launcher, moduły Pythona i dostępne pliki x86 do dist. Edytuj źródła, ponieważ kolejne budowanie nadpisuje wynik.
