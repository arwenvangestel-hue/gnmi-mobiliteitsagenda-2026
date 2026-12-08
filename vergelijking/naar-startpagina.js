// Op statische hosts zoals GitHub Pages blijft een gedeelde gemeentelink werken.
const startpagina = new URL('./', window.location.href);
startpagina.search = window.location.search;
startpagina.hash = window.location.hash;
window.location.replace(startpagina.href);
