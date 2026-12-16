# Od powtórki H3Cast do grywalnej bitwy w HotA

[← Wróć do README](README.md) · Wersja 0.9.1

Załóżmy, że oglądasz trzecią rundę. Jeden oddział już zginął, drugi stracił część HP, a teraz ma się ruszyć Tytan z pola 171. Co musi się wydarzyć po kliknięciu **„Zagraj za gracza”**, żeby HotA oddała Ci właśnie ten ruch?

Rozwiązanie składa się z dwóch etapów. Najpierw Playground tworzy małą mapę przygodową, na której wystarczy jeden krok, żeby wywołać bitwę. HotA sama tworzy pole bitwy, armie i kolejkę. Dopiero wtedy starter może ustawić oddziały na polach z powtórki i wskazać, kto ma wykonać ruch.

```mermaid
flowchart TD
    A["Plik .h3cast"] --> B["Wybrana akcja w Playground"]
    B --> C["Lokalny starter w Pythonie"]
    C --> D["Scenariusz Playground.h3m"]
    D --> E["Kopia HotA otwiera mapę"]
    E --> F["Jeden krok bohatera wywołuje bitwę"]
    F --> G{"Odtwarzanie pozycji dostępne i włączone?"}
    G -->|Tak| H["Ustawienie i sprawdzenie stanu bitwy"]
    G -->|Nie| I["Zwykły początek walki"]
    H --> J["Gracz przejmuje sterowanie w HotA"]
    I --> J
```

## 1. Co właściwie klonujemy?

„Klon” oznacza tu **osobny katalog z plikami potrzebnymi do uruchomienia gry**. Starter czyta pliki z lokalnej instalacji użytkownika. Nie kopiuje uruchomionego procesu, map gracza ani jego zapisów. Do odtworzenia meczu nie potrzebuje pliku `BATTLE.GM1`.

W [Start-H3Cast.pyw](Start-H3Cast.pyw) ścieżka `game` wskazuje na `C:\HotA eng\h3hota HD.exe`. Jej katalog nadrzędny jest źródłem plików. Funkcja [setup() w bridge/arena.py](bridge/arena.py) przygotowuje z nich profil treningowy. W projekcie wygląda on w uproszczeniu tak:

```text
local/
├── .arena08.lock
└── arena08/
    ├── .playground
    ├── h3hota HD.exe
    ├── HotA.dll
    ├── HotA.dat
    ├── Data/
    ├── _HD3_Data/Settings/hota.ini
    ├── games/
    └── Maps/Playground.h3m
```

Przy pierwszym uruchomieniu starter kopiuje pliki wykonywalne, biblioteki, archiwa gry i wybrane zasoby HD Moda. Przy kolejnych uruchomieniach sprawdza, czy pliku brakuje, czy zmienił się jego rozmiar albo czy źródło jest nowsze. Dzięki temu zwykle może wykorzystać poprzednią kopię.

Osobny katalog rozwiązuje dwa praktyczne problemy. Możemy ustawić okno 800 × 600, wyłączyć szybkie walki i automatyczne zapisy w profilu treningowym. Możemy też utrzymać w katalogu map jeden scenariusz, więc starter wie, którą mapę otworzy gra. Jeśli wykryje inną mapę, zatrzyma uruchamianie.

Plik `.playground` oznacza katalog utworzony przez program. Blokada systemowa na `.arena08.lock` chroni przed jednoczesnym nadpisaniem mapy przez dwa startery. Samo istnienie pliku na dysku nie oznacza aktywnej blokady.

## 2. Kiedy otwiera się HotA?

Podczas startu [launch()](Start-H3Cast.pyw) sprawdza, czy HotA już działa. Jeśli gra jest zamknięta, `Arena.warm()` przygotowuje profil i otwiera treningowe okno w menu. Dzięki temu gra może się ładować, zanim wybierzesz walkę. Jeśli HotA jest już otwarta, starter pozostawia ją w spokoju i uruchamia własną kopię na żądanie.

[Arena._open()](bridge/arena.py) uruchamia bezpośrednio `h3hota HD.exe` przez `subprocess.Popen`. Ustawia katalog roboczy na `arena08` i zachowuje uchwyt do uruchomionego procesu. To pozwala później rozpoznać właściwe okno, nawet kiedy równolegle działa druga kopia gry.

## 3. Skąd bierzemy stan walki?

[Parser powtórki](core/replay.js) czyta oś czasu z pliku `.h3cast`. Łączy początek bitwy, kolejne akcje, zmiany rund i informacje o aktywnym oddziale. [freezeTurn()](core/turn.js) tworzy kopię stanu dla pozycji suwaka. Zawiera ona m.in. początkowe dane bitwy, bohaterów, aktualne oddziały oraz informację, kto ma się ruszyć.

Ważne jest rozróżnienie dwóch rodzajów współrzędnych.

| Dane | Przykład | Do czego służą |
| --- | --- | --- |
| Pole na mapie przygody | X=66, Y=103, Z=1 | Miejsce spotkania armii w podziemiach |
| Numer pola na planszy bitewnej | 171 | Pozycja konkretnego oddziału po rozpoczęciu walki |

[locationReader()](core/location.js) śledzi bohaterów i obiekty na mapie. Gdy pole celu trzeba ustalić pośrednio, szuka sąsiadującego przeciwnika na tym samym poziomie. Przy kilku możliwych celach pozostawia pozycję nieustaloną. Generator używa wtedy zastępczego pola na powierzchni. Sam rodzaj terenu, np. piasek, nie przesądza o poziomie mapy.

## 4. Jak powstaje scenariusz?

Wszystko odbywa się w [bridge/arena.py](bridge/arena.py). Funkcja `practice_context()` wybiera tryb rozgrywki, `training()` buduje skład armii, a `encode()` zapisuje dane w binarnym formacie mapy H3M. Edytor map nie jest potrzebny.

1. **Skład armii.** Generator zachowuje sloty i liczebność ocalałych oddziałów. Pobiera dostępne statystyki, umiejętności, wyposażenie i poznane zaklęcia bohaterów. Maszyny wojenne obsługuje przez wyposażenie.
2. **Mapa.** Generator wybiera najmniejszy obsługiwany rozmiar mieszczący cel z zapasem. Zapisuje nagłówek, graczy, ustawienia i pola terenu. Przy Z=1 zapisuje pełną warstwę powierzchni, potem warstwę podziemi. Umieszcza uczestników spotkania na właściwym poziomie.
3. **Obiekty.** Najpierw zapisuje szablony bohaterów, garnizonu lub miasta, następnie ich położenie i właściwości. Uwzględnia przesunięcie między początkiem grafiki obiektu a polem, na które wchodzi bohater.
4. **Zapis.** Gotowe dane kompresuje przez gzip. Starter zapisuje plik tymczasowy i dopiero po zakończeniu zapisu zastępuje nim `Maps/Playground.h3m`. Gracz nie musi pobierać ani ręcznie wybierać mapy.

| Rodzaj starcia | Co stoi na mapie | Jak wywołujemy walkę |
| --- | --- | --- |
| Przeciwnik neutralny | Bohater i wrogi garnizon z oddziałami z powtórki. Pomocniczy bohater drugiej strony stoi daleko od walki. | Krok w górę |
| Dwóch bohaterów | Bohaterowie na sąsiednich polach, w oryginalnych rolach atakującego i obrońcy | Krok w prawo w lokalnym Hot Seat |
| Oblężenie | Miasto z odpowiednim poziomem fortyfikacji i atakujący przed wejściem | Krok w górę |

Garnizon pozwala zapisać osobno każdy oddział przeciwnika. Przy oblężeniu [bridge/battlefield.py](bridge/battlefield.py) rozpoznaje frakcję po nazwie tła bitwy, bo `townId` wskazuje konkretny obiekt na mapie. W tej wersji miasto treningowe ma stałe X i Y. Generator zachowuje Z, jeśli udało się ustalić pole walki.

## 5. Jak starter przechodzi przez menu?

[bridge/window.py](bridge/window.py) rozpoznaje ekrany po charakterystycznych fragmentach okna gry. Przed wysłaniem polecenia sprawdza, czy widzi właściwy proces, czy okno jest aktywne i czy dwa kolejne odczyty pasują do oczekiwanego ekranu. Po utracie aktywności czeka na powrót do okna. Jeśli nie rozpozna ekranu w wyznaczonym czasie, zatrzymuje próbę.

To tłumaczy zależność prototypu od angielskiego interfejsu HotA 1.8.1 i rozdzielczości 800 × 600. Zmiana języka lub układu menu może wymagać dostosowania rozpoznawania ekranów.

## 6. Jak wracamy do trzeciej rundy?

Mapa określa, **kto z kim walczy i gdzie**. Po wejściu w starcie silnik ustawia początkowy szyk. Aby wrócić do sytuacji z suwaka, starter w obsługiwanej bitwie polowej odczytuje i zmienia stan walki w pamięci własnego procesu treningowego.

- [combat.py](bridge/combat.py) sprawdza profil i sumy SHA-256 plików gry. Czeka na odpowiednią fazę i ponownie odczytuje stan po zmianach.
- [deployment.py](bridge/deployment.py) porównuje składy, sprawdza kolizje i aktualizuje pozycje oraz zajętość pól. Dla jednostki dwupolowej uwzględnia oba pola. Obrażenia ostatniej jednostki przenosi przy zgodnym maksymalnym HP.
- [initiative.py](bridge/initiative.py) ustawia rundę, wykonane ruchy, oczekiwanie i aktywny oddział. Rozróżnia slot armii i indeks wśród żywych oddziałów. To istotne, gdy któryś stos już zginął.

**Dlaczego domyślnie pomijamy Taktykę?** W pierwszych próbach dało się wybrać właściwego Tytana podczas rozstawiania, ale po zatwierdzeniu fazy silnik ponownie wybierał pierwszy oddział. Dlatego przy wznawianiu konkretnego ruchu starter pomija Taktykę w scenariuszu i ustawia turę dopiero po rozpoczęciu walki. Z włączoną Taktyką można odtworzyć pozycje i zgodne HP, a kolejność ustali gra.

Osobny [odbiornik x86](native/src/host.c) służy do diagnostyki danych. Potwierdzenie odbioru klatki oznacza, że udało się ją odczytać. O wyniku ustawienia armii informuje dopiero ponowny odczyt stanu z HotA.

## 7. Gdzie kończy się zgodność z powtórką?

W [teście z Tytanem](docs/PROGRESS.md) po akcji 24 gra potwierdziła trzecią rundę, aktywny oddział na polu 171 oraz zgodne pozycje i HP wszystkich ośmiu oddziałów. W innym teście zgodność HP wyniosła 13/13 dopiero po uzupełnieniu brakującego pierścienia. Nadal różniły się efekty czarów u ośmiu oddziałów.

Oblężenia i bitwy z aktywnymi maszynami wojennymi zaczynają się od pierwszej rundy z ocalałymi oddziałami i pełnym HP. Mury są odbudowane. W pozostałych walkach też mogą się różnić mana, aktywne efekty, morale, kolejne ruchy i wyniki losowań. Warto więc traktować trening jako próbę własnego zagrania w odtworzonej sytuacji.

[Instrukcja uruchomienia](README.md) · [Dane przekazywane między modułami](docs/CONTRACT.md) · [Dziennik prób](docs/MODLOG.md)
