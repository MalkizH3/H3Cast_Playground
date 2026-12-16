# Trening offline · 0.9

Dane wejściowe pochodzą z obserwowanej powtórki. Mechanizm nie korzysta z osobistych zapisów rozgrywki. HotA z HD Modem jest uruchamiana z projektu w osobnym profilu, z własnymi katalogami Maps, games i własną konfiguracją okna. Profile użytkownika pozostają poza testem. Nie instalujemy dodatkowego loadera.

## Zakres próby

Przenieść skład obu armii, doprowadzić do prawdziwego ekranu walki i potwierdzić możliwość wykonania ruchu. Hipotezę sprawdzono w angielskiej wersji 1.8.1. Dla innego wydania lub innego wyglądu menu może być potrzebna ponowna kalibracja rozpoznawania przycisków.

## Wznowienie tury

Stan odczytuje starter z własnego procesu treningowego. Najpierw przygotowuje starcie z wyłączoną Taktyką, następnie czeka na pierwszą bezczynną turę człowieka. Ustawia obie armie, zgodne obrażenia i flagi kolejki. Aktywny oddział zmienia na końcu. Tryb z Taktyką jest opcją dodatkową do rozstawiania, gdy komputer rusza pierwszy. Dla innych sum kontrolnych lub niejednoznacznego stanu wyłączamy zapis.

## Zasady

Używać tylko plików lokalnej instalacji użytkownika. Nie udostępniać local, dist ani zrzutów okien. Wysyłać polecenia wyłącznie do pierwszoplanowego okna procesu treningowego. Jeśli identyfikacja zawiedzie, zatrzymać automatyzację. Nie używać lobby. Nie utożsamiać przyjęcia danych przez x86 z uruchomieniem bitwy ani początku nowej bitwy z przejęciem dokładnego stanu tury.
