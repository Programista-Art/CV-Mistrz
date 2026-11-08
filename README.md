# CV Mistrz

Generator CV działający lokalnie w przeglądarce. Otwórz `index.html` w aktualnym Chrome, Edge lub Firefox. Zachowaj wszystkie pliki i folder `vendor` razem. Do korzystania z aplikacji nie jest potrzebny Node.js, Python, serwer ani połączenie z internetem.

## Przygotowanie CV

1. Uzupełnij dane, opis doświadczenia i wybrane sekcje. Do pobrania wymagane są imię i nazwisko oraz e-mail lub telefon.
2. Stanowiska i inne pozycje ustawiaj strzałkami ↑ / ↓ albo przeciągając uchwyt ⠿. Przy przeciąganiu przytrzymaj uchwyt przy górnej lub dolnej krawędzi formularza, aby go przewinąć. Na urządzeniach dotykowych można użyć strzałek lub przeciągania.
3. Przy stanowisku wybierz „Dodaj daty”, a potem „Dodaj kolejny okres”, jeśli wracałeś do tej samej pracy. Daty są opcjonalne. Gdy je podajesz, uzupełnij oba końce albo zaznacz „Obecnie”. Każdy okres pojawi się osobno w PDF. Okresy można usuwać niezależnie.
4. W opisach używaj zwykłych akapitów, przycisku „• Punkty” lub „1. Numeracja”. Zaznacz kilka wierszy, aby zmienić je w listę. Enter kontynuuje listę; Enter po pustym punkcie ją kończy. Można wstawiać kropki, myślniki i strzałki.
5. Zdjęcie jest opcjonalne. Po wczytaniu ustaw kadr myszką, palcem, klawiaturą lub suwakami. „Wycentruj” przywraca środek przy zachowaniu powiększenia. „Popraw kadr” otwiera zapisany oryginał. Do PDF trafia gotowe zdjęcie 600 × 800 px, takie samo jak w podglądzie.
6. Wybierz szablon jednokolumnowy lub dwukolumnowy i wielkość tekstu. Ustaw kolejność sekcji na dole formularza. W wariancie dwukolumnowym kolejność obowiązuje wewnątrz kolumn; umiejętności, języki i certyfikaty są w kolumnie bocznej. Puste sekcje są pomijane.
7. Sprawdź rzeczywisty PDF w podglądzie i wybierz „Pobierz PDF”. Podgląd oraz pobierany dokument korzystają z tego samego generatora; gotowy podgląd jest pobierany bez ponownego składania dokumentu. Tekst jest zaznaczalny w pobranym PDF, fonty są osadzone, a linki są klikalne. Klauzula, jeśli ją wpiszesz, jest częścią treści na końcu CV i może przechodzić na kolejną stronę.

Strona aplikacji mieści się w oknie: osobno przewijasz formularz i strony PDF, a nagłówki i przyciski pozostają widoczne. Na wąskim ekranie przełączasz zakładki „Edytor CV” i „Podgląd PDF” bez utraty danych lub pozycji formularza. Okresy zatrudnienia w PDF są wyrównane do prawej strony nagłówka stanowiska; kilka okresów pojawia się jeden pod drugim w tej samej prawej kolumnie.

Przyciskiem księżyca / słońca przełączasz jasny i ciemny motyw interfejsu. Na komputerze jest obok „Wczytaj”, a na telefonie w górnym pasku zakładek. Wybór jest zapamiętywany osobno w przeglądarce i nie zmienia danych CV, jego białego papieru ani pobieranego PDF.

Firma / organizacja przy stanowisku jest opcjonalna. Puste pozycje są pomijane bez ostrzeżeń. Nad podglądem nie ma panelu z listą brakujących danych; podstawowe błędy są zgłaszane dopiero po wybraniu pobierania PDF. W zakresach dat używany jest zwykły znak `-`, również po wczytaniu starszego projektu z długimi myślnikami.

W obu szablonach nagłówki sekcji są pisane wielkimi literami, a sekcja językowa nazywa się „JĘZYKI”. Nagłówki korzystają z lokalnie osadzonej czcionki Open Sans i ciemnego koloru. Tekst główny zachowuje Roboto i ma jaśniejszy, grafitowy kolor.

Nie ma osobnego trybu ATS ani ukrytych słów kluczowych. Domyślny jest zwarty szablon dwukolumnowy: po prawej języki obce, umiejętności, kompetencje miękkie i certyfikaty. Zmniejszone odstępy pomagają zmieścić treść na jednej stronie bez zmiany wybranego rozmiaru tekstu i bez obcinania danych. Szablon jednokolumnowy nadal można wybrać. Dotychczasowe projekty i zapisy robocze są jednorazowo przenoszone na nowy układ; późniejsze ręczne zmiany szablonu i kolejności zostają zachowane.

## Historia, biblioteka i dwie wersje językowe

- **Cofnij / Ponów** znajdują się nad formularzem. Działają także skróty Ctrl+Z, Ctrl+Y i Ctrl+Shift+Z (na macOS również Cmd). Historia obejmuje tekst, dodawanie i usuwanie pozycji, sortowanie, daty, zdjęcia, kadrowanie, układ, widoczność sekcji i przełączanie języka. Ciągłe pisanie w jednym polu jest grupowane w jeden krok. W oknie „Historia” można przywrócić wybrany stan. Każda otwierana wersja ma własną historię w bieżącej sesji; po ponownym uruchomieniu historia zaczyna się od przywróconego dokumentu. Historia nie jest zapisywana w pliku projektu.
- **Biblioteka CV** zapisuje nazwane warianty lokalnie. Wpisz nazwę i wybierz „Zapisz wersję”. „Zapisz jako kopię” tworzy niezależny wariant, razem z obiema treściami językowymi i układem. Wersje można otwierać, kopiować i usuwać; usunięcie można cofnąć przyciskiem w komunikacie. Gdy zapis roboczy jest włączony, zmiany w otwartej wersji są zapisywane także w bibliotece. Gdy go wyłączysz, używaj ręcznego „Zapisz wersję”. Biblioteka korzysta z IndexedDB, z zapasowym zapisem w localStorage w przeglądarkach, które go wymagają.
- **Ukrywanie sekcji**: odznacz sekcję na liście kolejności, aby usunąć ją z PDF bez kasowania danych w formularzu. Tak samo można ukryć zdjęcie lub linki. Widoczność jest osobna dla każdej wersji i języka, zapisuje się w projekcie i podlega cofnięciu.
- **PL / EN** przełącza dwa niezależne komplety treści. Przy pierwszym przejściu do drugiego języka kopiowane są dane kontaktowe i zdjęcie; profil, stanowiska i inne opisy wpisujesz osobno. Nagłówki PDF, „obecnie / present” i „Ojczysty / Native” dostosowują się do języka. Przyciskiem „Kopiuj z PL / EN” można świadomie zastąpić treść drugim wariantem, a następnie ją przetłumaczyć. Operację można cofnąć. Program nie tłumaczy opisów automatycznie.
- **Projekt `.json`** ma teraz format 3 i zawiera obie treści językowe, nazwę i ustawienia widoczności. Wczytywane są również poprzednie projekty z jednym językiem i wcześniejszy zapis roboczy.

## Zapis i prywatność

- Projekt `.json` zawiera wszystkie dane, kolejność, okresy, oryginał zdjęcia i ustawienia kadru. Starsze projekty są wczytywane; ich daty tekstowe pozostają edytowalne. Można zastąpić je polami miesiąca/roku.
- Zapis roboczy działa automatycznie w pamięci przeglądarki na tym urządzeniu. Jego dostępność i pojemność zależą od ustawień przeglądarki, szczególnie przy otwieraniu pliku z dysku. Status w edytorze informuje o problemie. Do przenoszenia CV i przechowywania niezależnej kopii używaj pliku `.json`.
- „Usuń zapis roboczy” usuwa bieżący zapis roboczy z przeglądarki i wyłącza automatyczne zapisywanie do czasu ponownego włączenia. Bieżąca treść i nazwane wersje w bibliotece pozostają dostępne. Wersje usuwa się osobno w bibliotece. „Nowe CV” otwiera nowy szkic po potwierdzeniu; tę zmianę można cofnąć.
- Program nie wysyła danych ani zdjęć do serwera. Biblioteki i fonty są lokalne. Pliki projektów zawierają dane osobowe — zapisuj je w wybranym przez siebie miejscu.

## Kod i testy

- `cv-core.js`: model danych, migracja starych projektów, walidacja, listy i układ PDF.
- `script.js`: formularz, sortowanie, zapis roboczy, kadrowanie i renderowanie stron PDF.
- `cv-workspace.js`: projekty PL/EN, migracja i historia ze współdzieleniem zdjęć między krokami.
- `workspace.js`: narzędzia historii, biblioteka wersji, języki i widoczność sekcji.
- `library-store.js`: trwały lokalny zapis biblioteki.
- `backup-original/`: kopia trzech plików pierwotnego programu sprzed przebudowy.
- `vendor/`: biblioteki i licencje; informacje o aktualizacji PDF.js są w jego README.

Testy modelu: `npm test` lub `node --test tests/core.test.cjs tests/workspace.test.cjs` (bez instalowania pakietów).

Testy przeglądarkowe: `npm install`, następnie `npm run test:browser`. Używają zainstalowanego Chrome. Inną lokalizację przeglądarki można ustawić zmienną `CV_BROWSER_PATH`. Playwright jest potrzebny wyłącznie do testów. Testy zapisują przykładowe PDF, zrzuty podglądu i wyniki w `tmp/pdfs/`.

Testy obejmują między innymi migrację, zapis i odczyt, kadrowanie, przeciąganie, wiele okresów zatrudnienia, listy, polskie znaki, odczyt tekstu i linków z PDF, granice stron, długą klauzulę, obsługę błędów importu, działanie offline i widok mobilny.
