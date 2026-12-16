# Stan integracji 0.6

Windows x86 (PE 014c). SHA-256 celu h3hota HD.exe 5AAAB925F06CCCF23BB09814767590A95B84A557EB33D244800520BE4F1F18DE. HotA.dll 1FA9AD209E756D55E9578B290C4FE6C9BA030D3B52AF2085E530416A61AC10C2. Tylko odczyt plików. Brak wpisu HoMM3 w lokalnej bazie skilli.

Wybrana metoda to przekazanie stanu do modułu natywnego. Osobny proces jest środowiskiem testowym. Wykorzystano game-recon, reverse-engineering i mashup-mods. Test w Chrome ze starterem i rzeczywistą biblioteką, bez klienta gry, sprawdził dwie tury i odrzucenie zakończonej walki. W trybie wsadowym H3PG_Decode przeszedł porównanie pól aktywnego oddziału w 631 migawkach z 26 walk. Odrzucono 11 nieprawidłowych lub pustych pakietów. Dodatkowo sprawdzono 7 pełnych wymian lokalnych. Brak testu sterowania w silniku.


## Plan 0.7

Zastosowano game-recon, game-research-websearch i mashup-mods. Zapytania obejmowały Heroes 3 HotA HD Mod plugin support, H3API HotA, H3Cast spectator battle replay, BATTLE.GM1, BattleSaver, HotA command line battle. Brak dopasowań w lokalnych notatkach. Polecenie kb search wymagało PyYAML, więc użyto także wyszukiwania tekstowego. Odczyt um scan i sumy obu plików są zgodne z 0.6.

- [HD Mod](https://sites.google.com/site/heroes3hd/eng/changelog) dokumentuje automatyczne zapisy przed bitwą. Sprawdzono sygnaturę H3SVG w lokalnym GM1.
- [HotA](https://h3hota.com/en/documentation) opisuje arenę i zdarzenia na mapie. Nie znaleziono w tej dokumentacji publicznego importu tury z JSON.
- [H3API](https://github.com/RoseKavalier/H3API) dotyczy EXE 3.2. [h3-mods](https://github.com/gitTerebi/h3-mods) przedstawia nieoficjalne dodatki wymagające dodatkowego loadera. To informacje autorów, bez lokalnej weryfikacji zgodności z tą kompilacją.
- [SkyCraft](https://github.com/chasmlol/SkyCraft) używa dwóch wtyczek i pamięci współdzielonej. Tu źródłem jest zapis H3Cast. Przekazujemy pojedynczą pozycję do testowego odbiornika i odbieramy niezależne informacje z instalacji HotA. Nie prowadzimy ciągłej symulacji.

## Wynik testów 0.7

16 grudnia 2026. Potwierdzono uruchomienie lokalnej HotA, działające okno o tytule Heroes of Might and Magic III: Horn of the Abyss, odczyt starszego GM1 i automatyczne załadowanie grafik. Prywatny zrzut local/diagnostics.png dokumentuje widok testu w Chrome. Symulowaną zmianę zapisu sprawdzono w katalogu tymczasowym. Siedem testów Pythona, cztery JS, regresja 631 pozycji i oba tryby Chrome przeszły. Nie ma potwierdzenia przyjęcia stanu przez silnik.
