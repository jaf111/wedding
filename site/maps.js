// Kartlenker. Alle lenkene i index.html peker til Google Maps og åpnes i ny fane.
// På telefoner og nettbrett åpner vi dem i samme fane i stedet, fordi en lenke som
// ber om ny fane ofte blir værende i nettleseren og ikke sendes videre til kartappen.
// På Android åpner Google-lenken kartappen. På iPhone og iPad bytter vi til
// Apple Kart, som er kartappen som følger med der. Uten JavaScript virker
// Google-lenkene som de står.
const PREFIX = 'https://www.google.com/maps/search/';

function isApple() {
  const ua = navigator.userAgent;
  // Nyere iPad-er oppgir seg som Mac, men har berøringsskjerm.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

const apple = isApple();
const handheld = apple || /Android/.test(navigator.userAgent);

if (handheld) {
  for (const link of document.querySelectorAll('a[href^="' + PREFIX + '"]')) {
    link.removeAttribute('target');
    if (!apple) continue;
    const query = new URL(link.getAttribute('href')).searchParams.get('query');
    if (query) link.setAttribute('href', 'https://maps.apple.com/?q=' + encodeURIComponent(query));
  }
}
