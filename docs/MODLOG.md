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

## 0.8 · 16 grudnia 2026

Zgodnie z uwagą użytkownika usunięto odczyt BATTLE.GM1. Poprzedni eksperyment śledził niezależną rozgrywkę. Wykorzystano game-automation z Universal Moddera oraz podejście do wymiany stanu z mashup-mods. Zapytania o Heroes 3 command line start scenario i запуск карты h3hota.exe nie ujawniły potwierdzonego przełącznika do startu w środku tury. Sprawdzono alternatywę w osobnym oknie gry za zgodą użytkownika.

HotA 1.8.1 EN, HD, okno 800 × 600. W pierwszej próbie skorygowano wypełnienie nieaktywnych graczy w nagłówku scenariusza. Przejścia N, S, B i strzałka w prawo dla bohatera lub w górę dla garnizonu poprzedza rozpoznanie konkretnego ekranu. Wykrycie paska bitwy kończy sterowanie. W folderze prywatnym local zrzuty battle.png, titans.png, move.png, action24-ready.png oraz result.png dokumentują demo, ruch taktyczny, armie po stratach oraz walkę bohaterów. Okna prób zostały zamknięte bez zamykania pierwotnego okna HotA. Wyniki zestawiono w PROGRESS.md.

## 0.9 · 16 grudnia 2026

Użytkownik potwierdził teren dla testowego ustawienia z 0.8.1. Zachowano wyznaczanie współrzędnych. Zastosowano skille Universal Moddera mashup-mods, game-automation, game-recon oraz reverse-engineering. Ponowny skan wskazał natywną grę x86. Sumy EXE i HotA.dll zgodne z 0.6. Testy wyłącznie offline w kopii treningowej.

W dostarczonym lokalnie Agencie odczytano metadane metody CombatTurnReader.Read i nazwy pól ActiveSideOffset oraz ActiveSlotOffset z konfiguracji. Punktem odniesienia do interpretacji stanu były [H3CombatManager](https://github.com/RoseKavalier/H3API/blob/master/include/h3api/H3Managers/H3CombatManager.hpp), [H3CombatCreature](https://github.com/RoseKavalier/H3API/blob/master/include/h3api/H3Combat/H3CombatCreature.hpp) oraz [H3CombatSquare](https://github.com/RoseKavalier/H3API/blob/master/include/h3api/H3Combat/H3CombatSquare.hpp). Zgodność zastosowanych pól sprawdzono w działającej HotA. Nie zmieniano Agenta, Spectatora ani żadnego pliku instalacji gry.

W pierwszej próbie zapis flagi wykonanego ruchu przed końcem Taktyki przekazał wybór drugiemu Tytanowi w fazie rozstawiania, ale „Start Combat” wyczyściło flagi i ponownie wybrało pierwszego. W drugiej próbie wyłączono Taktykę w prywatnym scenariuszu. Dopiero po ustaleniu pierwszej tury człowieka starter zmienił dane walki. W akcji 3 rzeczywisty ruch ze 171 na 174 wykonał drugi Tytan. W akcji 24 test Chrome potwierdził 8 pozycji, 8 zgodnych HP, 5 rannych oddziałów i drugiego Tytana w rundzie 3. Zestawienie pozostałych prób w PROGRESS.md.

Dla obrońcy odbicie współrzędnych powodowało kolizję na polu 157. Zachowano rzeczywiste pola i dopasowano kotwicę jednostek dwupolowych do strony. W teście 13 oddziałów lokacje były zgodne. Samo odtworzenie premii maksymalnego HP i efektów wymaga dalszych prac.

Weryfikacja obejmuje 12 testów rozmieszczania i tury, 10 testów mostu, 4 testy JavaScript, 631 pozycji z 26 walk w regresji, rzeczywisty odbiornik x86, widok HTML i Chrome ze starterem oraz treningiem w osobnym profilu. Regresja sprawdza dane wejściowe i plan. Nie oznacza 631 uruchomionych gier.

## 0.9.1 · Hot Seat i oblężenia

Uzupełniono rozpoznawanie lokalnych zasobów HotA i rysowanie murów. Przeglądarka korzysta z obu pól dużego oddziału także podczas ruchu i ataku. Starter otwiera lokalny tryb wieloosobowy w oddzielnym profilu. Sprawdza oba znaczniki sterowania i respektuje przewagę Taktyki obrońcy. Dla oblężeń generator tworzy miasto i ustawia poziom fortyfikacji. Warianty przetestowano na Przystani. W pracy nad formatem miasta pomocny był [czytnik H3M w VCMI](https://github.com/vcmi/vcmi/blob/develop/lib/mapping/MapFormatH3M.cpp).

W jednym meczu brak premii +1 HP wszystkich siedmiu oddziałów atakującego wiązał się z niepełnym odczytem wyposażenia. Wcześniejszy i późniejszy odczyt zawierały Ring of Life. Zgodność HP po dodaniu pierścienia sprawdzono w silniku. Korekta jest jawna i wyłączalna, bo nie ma kompletnego odczytu wyposażenia z chwili rozpoczęcia walki.
