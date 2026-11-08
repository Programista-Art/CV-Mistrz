# Lokalne biblioteki

- pdfMake 0.2.7 i domyślne fonty Roboto: biblioteki używane przez pierwotny generator, zapisane lokalnie z cdnjs. Licencja MIT w `LICENSE-pdfmake.txt`. Zawarte fonty Roboto są objęte licencją Apache 2.0, zapisaną w `LICENSE-Roboto.txt`.
- PDF.js 5.6.205: podgląd i odczyt wygenerowanego dokumentu, licencja Apache 2.0 w `LICENSE-pdfjs.txt`.
- Open Sans: lokalne, statyczne fonty Regular, Semibold i Bold. Nagłówki w aplikacji korzystają z plików `fonts/`, a PDF osadza Regular i Bold z `open-sans-fonts.js`. Fonty zawierają metadane: „Digitized data copyright © 2010-2011, Google Corporation”, Apache License 2.0; licencja w `LICENSE-OpenSans.txt`. Skrypt `tools/prepare-opensans.cjs` przygotowuje te zasoby z katalogu fontów TTF.

Pliki PDF.js są samodzielnymi dystrybucjami pakietu `pdfjs-dist`, opakowanymi w funkcję dla klasycznego znacznika `<script>`. Skrypt `tools/prepare-pdfjs.cjs` zamienia jedynie eksporty modułu na obiekty globalne i zastępuje `import.meta.url` adresem skryptu. Dzięki temu program działa także po otwarciu `index.html` z dysku. Worker jest ładowany przed biblioteką i działa lokalnie, bez pobierania skryptów z sieci.

Aktualizacja PDF.js: `node tools/prepare-pdfjs.cjs <katalog-pakietu-pdfjs-dist>`, następnie testy przeglądarkowe. Biblioteki należy kopiować razem z całym folderem `vendor`.
