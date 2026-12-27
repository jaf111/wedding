// Teller trykk på de viktigste knappene og lenkene på forsiden som hendelser i GoatCounter.
// Ingen informasjonskapsler, og ingenting om hvem som trykker: bare at det ble trykket.
// Hvor besøket kom fra (?ref=... i adressen) leser GoatCounter selv, uten kode her.
(function () {
  'use strict';

  function send(name, title) {
    const counter = window.goatcounter;
    // Telleren kan mangle: annonseblokkering, eller skriptet er ikke lastet ennå.
    if (!counter || typeof counter.count !== 'function') return;
    counter.count({ path: name, title: title, event: true });
  }

  function eventFor(target) {
    const lang = target.closest('[data-lang]');
    if (lang) return ['sprak-' + lang.dataset.lang, 'Byttet språk'];

    if (target.closest('#vis-kode')) return ['hotell-vis-kode', 'Viste rabattkoden'];
    if (target.closest('#kopier-kode')) return ['hotell-kopier-kode', 'Kopierte rabattkoden'];

    // Lenkene i SVG-kartene har href som attributt, så bruk getAttribute.
    const link = target.closest('a');
    const href = link ? link.getAttribute('href') || '' : '';
    if (href.indexOf('scandichotels.com') !== -1) return ['hotell-se-rom', 'Åpnet rombestilling hos Scandic'];
    if (href.indexOf('google.com/maps') !== -1 || href.indexOf('maps.apple.com') !== -1) return ['kart-apne', 'Åpnet et sted i kart'];

    return null;
  }

  // Lytter i fangstfasen, slik at trykket telles selv om et annet skript stopper det senere.
  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    const found = eventFor(event.target);
    if (found) send(found[0], found[1]);
  }, true);
})();
