// Når siden lastes på nytt, starter den øverst. Nettleseren prøver ellers å huske hvor
// langt ned man var, og havner feil fordi bilder og tekst endrer høyde mens siden lastes.
// En lenke rett til en seksjon (for eksempel #hotell) virker som før når den åpnes første gang.
(function () {
  'use strict';

  // Med 'manual' lar nettleseren være å rulle selv, også til seksjonen i adressen.
  // Derfor ruller vi dit selv lenger ned.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const entry = performance.getEntriesByType('navigation')[0];
  const reloaded = Boolean(entry) && entry.type === 'reload';

  // Ved ny lasting fjernes seksjonen fra adressen, så siden starter helt på nytt.
  if (reloaded && location.hash) history.replaceState(null, '', location.pathname + location.search);

  function place() {
    let target = null;
    if (!reloaded && location.hash.length > 1) {
      try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { target = null; }
    }
    if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
    else if (reloaded) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  // Én gang nå, og én gang til når bilder og skrifter er lastet og høydene er endelige.
  place();
  window.addEventListener('load', place);
})();
