# PDF.js for ResearchDrills

The paper reader loads the legacy browser build from `pdfjs-dist` 5.6.205 on demand. The two JavaScript files are the unmodified `legacy/build/pdf.min.mjs` and `legacy/build/pdf.worker.min.mjs`, renamed for local serving. See the [Apache License 2.0](LICENSE).

`maps.json` contains the package's `cmaps/*.bcmap` files, indexed by filename and encoded with Base64. See the [Adobe CMap notice](CMAP-LICENSE). Both the Worker and the LAN host serve individual maps from this file. No PDF content is sent to the reader's source repository or to an external CDN.

Upstream project [mozilla/pdf.js](https://github.com/mozilla/pdf.js).
