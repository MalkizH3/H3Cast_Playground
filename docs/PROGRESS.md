# H3Cast Playground 0.8.0

## Wyniki

Na Windowsie z angielską HotA 1.8.1 i HD Modem uruchomiono w osobnym profilu grę jednoosobową.

- Demo 20 pikinierów przeciw 30 goblinom doszło do ekranu walki.
- W pierwszej walce H3Cast z Tancredem pojawili się dwaj Tytani oraz siedem oddziałów żywiołaków. W fazie taktyki przesunięto Tytana. HotA przyjęła ruch.
- Test z Chrome wybrał akcję 24 w trzeciej rundzie. W nowej walce HotA pojawiło się dwóch Tytanów oraz sześć oddziałów po 1, 7, 7, 10, 10 i 10 jednostek. Powrót do analizy zachował akcję 24.
- W próbie dwóch bohaterów strona broniąca z H3Cast została umieszczona po lewej. Obie armie liczyły po siedem oddziałów.

W testach bez uruchamiania każdej bitwy zweryfikowano skład dla 631 pozycji z 26 walk. Test regresji dodatkowo porównuje pola x86 z powtórkami i odrzuca 15 wadliwych pakietów. Przeszły też 4 testy JS, 10 testów Pythona i test Chrome z odczytem grafik oraz samodzielnym HTML.

## Następny krok

Sprawdzić wpływ premii bohaterów i artefaktów na statystyki. Aktualny mechanizm nie odtwarza kolejki, obrażeń ostatniej jednostki, pozycji na heksach ani stanu losowego. Od uruchomienia treningu do przejęcia dokładnej tury nadal brakuje możliwości inicjalizacji tych pól w silniku. Prywatne zapisy gracza nie są powiązane z powtórką.

[Plan](MODDING_PLAN.md) · [Dziennik](MODLOG.md) · [Umowa danych](CONTRACT.md)
