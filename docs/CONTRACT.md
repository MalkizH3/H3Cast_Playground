# Protocol 2, native decoding

Launcher serves the user interface and engine endpoints on loopback. A fresh secret passed through H3PG_SESSION identifies a single local host. H3PG_ENDPOINT must match http://127.0.0.1:PORT/engine/. The browser never receives this token. Only the diagnostic host gets these variables in 0.6. A new stage replaces the last. One pending ticket, TTL 12 s. Closing the dialog cancels it. Poll every 400 ms. A receiver becomes unavailable after 3 s without polling. A closed browser expires after 180 s.

POST poll with bearer token, protocol 2, offline true, mode decode-x86. An empty object means no frame. A packet contains a ticket and one frame. Unit identity uses side, slot and stack. H3Cast hex 0..186, 17 columns. Index is the replay slider position. Sequence is the predecision event, not elapsed time. The frame carries game-side data as JSON. Position is a local typed projection, not a memory layout of HotA. Active is an index into units. Hero values and spellCount may be -1 if unknown. All C callers must check the return value before accessing data and provide valid sized buffers. Parsing assumes a canonical JSON envelope from the launcher, not arbitrary JSON files.

POST decoded confirms only the typed projection. A decoded ticket cannot produce playing. There are no game writes, live game callbacks, or control acknowledgments in this host. A future game integration requires an offline lifecycle, an explicit initialisation API, game-thread handoff, cancellation, rollback and an independent readback of the active turn before reporting control. Never block a game thread on network IO.

## 0.7 · lokalna diagnostyka

Obsługa protokołu 2 na wejściu. Odbiornik diagnostyczny 0.7 odsyła dodatkowo pole projection w decoded. Brak tego pola wyklucza potwierdzenie. Transport to JSON UTF-8 z liczbami całkowitymi. Nie współdzielimy struktur pamięci. Bibliotekę i host należy przebudować razem. Powtórka jest jedynym źródłem pozycji. HotA zachowuje kontrolę nad swoją rozgrywką i zapisami. Zamknięcie okna analizy anuluje oczekiwanie. Otwarcie nowej sesji ustala nowy punkt odniesienia dla GM1.

Tylko przeglądarka startera może pytać o archiwa instalacji i ich wycinki przez POST. Lista nazw jest zamknięta. Ping informuje o wykryciu procesu. Kanał x86 dopuszcza wyłącznie decode-x86 i odrzuca komunikaty game oraz ack.

Pole projection zawiera trzy tablice. Kolejność pól jest częścią umowy.

- turn zawiera seq, index, round, side, indeks aktywnego oddziału, tryb taktyki i fazę oczekiwania.
- heroes zawiera atakującego i obrońcę. Wiersz zawiera ID, atak, obronę, moc, wiedzę, manę, znacznik użycia czaru, założone artefakty, plecak, umiejętności dodatkowe, czary poznane i czary z artefaktów. Artefakt jest parą ID i czaru, umiejętność parą ID i poziomu. Zachowujemy puste miejsca na wyposażenie.
- units zachowuje kolejność oddziałów w stanie. Wiersz zawiera stronę, slot, numer oddziału, pole, ID stworzenia, liczebność, maksymalne HP, utracone HP, atak, obronę, szybkość, strzały, kontry, kierunek w lewo, oczekiwanie, zakończony ruch, obronę, dwupolowość, latanie i tablicę trójek ID czaru, liczba rund i poziom.

Brak listy daje null, pusta lista pozostaje pusta. Brak opcjonalnej liczby lub flagi oznaczamy -1. Zero zachowuje swoje znaczenie. Odczyt nie obejmuje wszystkich właściwości silnika, w tym pełnej kolejki, losowości i geometrii przeszkód.

## 0.8 · próba w grze

Oddzielny kanał przeglądarki startera. POST practice z mode demo oznacza ustawione na stałe 20 na 30. Dla mode replay pole frame zawiera kopię freezeTurn. Serwer dopuszcza ją niezależnie od tury aktualnego oddziału, ponieważ tworzy nową walkę. Aplikacja nie przyjmuje ścieżek, klawiszy, plików scenariuszy ani poleceń powłoki od przeglądarki.

POST practice-status co 450 ms zwraca state, busy i error. Sekwencja obejmuje preparing, menu, single, scenario, world, battle i ready. Fokus może wstrzymać przejście. Limit oczekiwania na jeden ekran wynosi 22 sekundy. Status ready potwierdza rozpoznanie paska bitwy. Nie dowodzi zgodności pełnego stanu. POST practice-cancel przerywa kolejne kroki automatyzacji bez zamykania gry. Nadaje się tylko do jednej sesji treningowej naraz.

W profilu powstaje wewnętrzny scenariusz HotA 1.8.1. Obsługiwane są dwie armie po 1–7 oddziałów, z maksymalnie 65535 jednostkami na slot. Gracz staje po lewej. Przeciwnik bez bohatera trafia do garnizonu. W walce właściwej ruchy i obliczenia są pod kontrolą HotA. Przeglądarka zachowuje oryginalną klatkę.
