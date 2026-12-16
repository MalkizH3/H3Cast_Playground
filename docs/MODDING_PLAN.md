# HotA i H3Cast · 0.7

Lokalny Windows x64, C:\HotA eng, h3hota HD.exe z wersją pliku 3.2, kod natywny x86. Wersja pliku nie ustala wydania HotA. HD_Launcher.exe 5.7.0.7. Ustawienia HD Modu w _HD3_Data/Settings/hota.ini. Pliki gry pozostają na miejscu.

Skan Universal Moddera rozpoznał plik ASI. MP3DEC.ASI opisuje się jako Miles Sound System, więc ten wynik nie potwierdza loadera wtyczek. Brak rozpoznania zabezpieczeń przez skaner nie dowodzi ich braku. Testy dotyczą powtórek offline. Nie korzystamy z lobby, zapisu wieloosobowego ani modyfikacji plików gry.

Wybrana droga to wymiana stanu. Playground odczyta archiwa i sprawdzi, czy pojedynczy zapis games/BATTLE.GM1 zmienił się od startu. Po drugiej stronie host x86 odeśle pola obu armii i bohaterów. Podstawą oceny będzie porównanie wyniku z powtórką, w tym test celowej zamiany danych przeciwnika. Osobno sprawdzimy starszy i zmieniony plik GM1. Nie będzie mapy, zmian konfiguracji, kopiowania zasobów do projektu ani instalacji wtyczek.

Niewiadomą pozostaje sposób uruchomienia bitwy na żądanie z menu i potwierdzania aktywnego oddziału przez sam silnik. Wykrycie procesu, nagłówka zapisu i odpowiedzi x86 to trzy niezależne wyniki.
