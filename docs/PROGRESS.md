# H3Cast Playground 0.9.1

## Wyniki w Hot Seat

- Walka 9 pierwszego wbudowanego meczu, akcja 35. Zachowano oryginalne strony i przekazano ruch obrońcy. Odczyt wykazał 13/13 pozycji. Bez korekty artefaktu zgadzało się 6/13 HP. Dodanie Ring of Life do slotu 7 Clancy’ego dało 13/13 zgodnych HP, w tym 5 rannych oddziałów. Osiem oddziałów nadal różniło się efektami. Sprawdzono także osobną próbę z ekspercką Taktyką obrońcy.
- W meczu z 66 walkami Chrome załadował wszystkie zgłoszone grafiki. HotA otworzyła walki 60 i 61 z balistą oraz oblężenie 66 w lokalnym Hot Seat. Potwierdzono człowieka po obu stronach. Bitwa 66 to fort Przystani. W podglądzie po pierwszej akcji górny mur ma 0 zamiast 2 HP. Próby z cytadelą i zamkiem wykonano na zmienionym poziomie fortyfikacji tej samej Przystani. Pozostałych miast jeszcze nie testowano w grze.
- W trzech meczach sprawdzono 9633 wystąpienia żywych jednostek dwupolowych bez maszyn. Zajęte pola nie nakładały się. Regresja 631 klatek sprawdza skład i docelowe pola w obu wariantach Taktyki oraz wybór oddziału po jej pominięciu. To test danych.

## Wyniki 0.9.0 w grze po pominięciu Taktyki

Testy w prywatnej kopii HotA 1.8.1 EN z HD Modem na Windowsie. Numery walk w tabeli liczone są od zera. Liczby HP podają liczbę oddziałów ze zgodnym maksymalnym zdrowiem i obrażeniami.

| Walka i akcja | Pozycje | HP | Co potwierdzono w silniku |
| --- | --- | --- | --- |
| 0, akcja 3 | 9/9 | 9/9 | Drugi Tytan przeszedł ze 171 na 174. Pierwszy pozostał na 1. |
| 0, akcja 24 | 8/8 | 8/8 | Runda 3, drugi Tytan na polu 171, pięć rannych oddziałów. |
| 6, akcja 28 | 10/10 | 10/10 | Runda 2, aktywny oddział dwupolowy na 35–36. |
| 0, akcja 11 | 9/9 | 9/9 | Faza oczekiwania, aktywny pierwszy Tytan. |
| 8, akcja 35 | 13/13 | 6/13 | Gracz jest obrońcą. Aktywny slot 5 ma indeks 4 po pominięciu poległego. Siedem różnic maksymalnego HP i osiem różnic efektów. |

W pierwszej walce po akcji 6 kolej przypada przeciwnikowi na polu 100. W tym przypadku zweryfikowano ustawienie 9 oddziałów. Przejęcie ruchu gracza jest możliwe od akcji 11. Zgodność całej kolejki, losowości i efektów wymaga dalszych prac.

## Wyniki wersji 0.8

Na Windowsie z angielską HotA 1.8.1 i HD Modem uruchomiono w osobnym profilu grę jednoosobową.

- Demo 20 pikinierów przeciw 30 goblinom doszło do ekranu walki.
- W pierwszej walce H3Cast z Tancredem pojawili się dwaj Tytani oraz siedem oddziałów żywiołaków. W fazie taktyki przesunięto Tytana. HotA przyjęła ruch.
- Test z Chrome wybrał akcję 24 w trzeciej rundzie. W nowej walce HotA pojawiło się dwóch Tytanów oraz sześć oddziałów po 1, 7, 7, 10, 10 i 10 jednostek. Powrót do analizy zachował akcję 24.
- W próbie dwóch bohaterów strona broniąca z H3Cast została umieszczona po lewej. Obie armie liczyły po siedem oddziałów.

W testach bez uruchamiania każdej bitwy zweryfikowano skład dla 631 pozycji z 26 walk. Test regresji dodatkowo porównuje pola x86 z powtórkami i odrzuca 15 wadliwych pakietów. Przeszły też 4 testy JS, 10 testów Pythona i test Chrome z odczytem grafik oraz samodzielnym HTML.

## Następny krok

Porównać aktywne efekty i maksymalne HP w walce z dwoma bohaterami. Sprawdzić manę, statystyki, morale i kolejność po pierwszym wydanym poleceniu. Sprawdzić stan zniszczonych fortyfikacji przy wznowieniu oblężenia. Nie korzystamy z osobistych zapisów gracza.

[Plan](MODDING_PLAN.md) · [Dziennik](MODLOG.md) · [Umowa danych](CONTRACT.md)
