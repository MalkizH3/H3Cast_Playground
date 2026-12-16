# Stan po refaktoryzacji 0.6.1

Punktem odniesienia pozostaje osobny katalog H3Cast-0.6. Dokumenty HISTORY-0.6 i MODLOG opisują poprzedni układ plików.

Na dwóch lokalnych meczach test regresji objął 26 walk, 951 stanów i 631 pozycji gracza. Odbiornik działa poza HotA. Testy nie potwierdzają odtworzenia walki w silniku gry.

## Następny krok

Porównać dane dostępne w jednej wybranej turze z danymi potrzebnymi do wznowienia walki. Oznaczyć brakujące pola, w tym efekty czasowe, kolejność akcji i stan losowości. Dodać test rozróżniający wartość nieznaną od zera. Osobno ustalić, czy istnieje obsługiwany sposób przekazania takiego stanu do HotA.
