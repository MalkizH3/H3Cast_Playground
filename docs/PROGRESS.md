# H3Cast Playground 0.7.0

## Stan integracji

Na Windows uruchomiono h3hota HD.exe z istniejącej instalacji. Potwierdzono działające okno gry i wykrycie procesu przez Playground. Sprawdzono rzeczywisty nagłówek istniejącego zapisu sprzed bitwy. Zmiany pliku testowano na danych tymczasowych. Nie rozegrano meczu ani nie zmieniano zapisów użytkownika.

W Chrome sprawdzono automatyczne pobieranie grafik w starterze i ręczny wybór katalogu w samodzielnym HTML. Dwa lokalne mecze zawierają 26 walk, 951 stanów i 631 pozycji gracza. W 617 przypadkach zapis zawiera zdarzenie rozpoczęcia tury, w 14 aktywny oddział wynika z następnej akcji. W 93 pozycjach występowały aktywne efekty czarów.

Odbiornik x86 odczytał pola opisane w CONTRACT.md we wszystkich 631 pozycjach. Odrzucił 15 niepoprawnych pakietów. Testy JS i Pythona obejmują wartości nieznane, celową zmianę HP przeciwnika, anulowanie odbioru i blokadę nieuprawnionego potwierdzenia przejęcia gry.

## Granica i kolejny eksperyment

HotA nie zaimportowała żadnej pozycji. Proces, nagłówek BATTLE.GM1 i potwierdzenie odczytu struktur C nie wystarczają do wznowienia tury. Nie znaleziono udokumentowanego interfejsu do tego celu w zbadanych źródłach.

Najbliższy test integracyjny wymaga potwierdzonego sposobu uruchomienia bitwy offline z menu gry oraz odczytania wyniku z silnika. Minimalny przykład to 20 pikinierów przeciw 30 goblinom bez mapy do ręcznego ładowania. Przed rozbudową synchronizacji należy potwierdzić, że gra faktycznie wyświetla te armie, przyjmuje ruch gracza oraz pozwala wyjść do menu. Osobną kwestią pozostaje dostępność kolejki i stanu losowości w danych H3Cast.

[Plan i instalacja](MODDING_PLAN.md) · [Źródła i testy](MODLOG.md) · [Umowa danych](CONTRACT.md)
