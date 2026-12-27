// Kartlenkene på forsiden er vanlige Google Maps-lenker. En nettside kan ikke se hvilke
// kartapper telefonen har, så på iPhone og iPad spør vi én gang: Apple Maps eller Google Maps?
// Svaret lagres i nettleseren, og senere trykk går rett til den appen.
// Android og PC berøres ikke: der åpner Google-lenken appen eller nettleseren selv.
(function () {
  'use strict';

  const PREFIX = 'https://www.google.com/maps/search/';
  const KEY = 'map-app';

  function isApple() {
    const ua = navigator.userAgent;
    // Nyere iPad-er oppgir seg som Mac, men har berøringsskjerm.
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }

  function read() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function remember(app) {
    try { localStorage.setItem(KEY, app); } catch (e) { /* privat modus: spør igjen neste gang */ }
  }

  function appleUrl(googleUrl) {
    const query = new URL(googleUrl).searchParams.get('query') || '';
    return 'https://maps.apple.com/?q=' + encodeURIComponent(query);
  }

  const dialog = document.getElementById('map-choice');
  if (!isApple() || !dialog || typeof dialog.showModal !== 'function') return;

  // Lenkene i SVG-kartene har href som attributt, så bruk getAttribute og setAttribute.
  const links = Array.prototype.slice.call(document.querySelectorAll('a[href^="' + PREFIX + '"]'));
  let choice = read();

  function useApple() {
    links.forEach(function (link) {
      link.setAttribute('href', appleUrl(link.getAttribute('href')));
    });
  }

  if (choice === 'apple') { useApple(); return; }
  if (choice === 'google') return;

  const options = Array.prototype.slice.call(dialog.querySelectorAll('a[data-app]'));

  links.forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (choice) return;
      event.preventDefault();
      const url = link.getAttribute('href');
      options.forEach(function (option) {
        option.setAttribute('href', option.dataset.app === 'apple' ? appleUrl(url) : url);
      });
      dialog.showModal();
    });
  });

  // Trykket på valget er et ekte trykk på en ekte lenke, så telefonen kan gi den til appen.
  options.forEach(function (option) {
    option.addEventListener('click', function () {
      choice = option.dataset.app;
      remember(choice);
      if (choice === 'apple') useApple();
      setTimeout(function () { dialog.close(); }, 0);
    });
  });

  dialog.addEventListener('click', function (event) {
    // Trykk på «Avbryt» eller utenfor boksen lukker uten å velge.
    if (event.target === dialog || event.target.hasAttribute('data-close')) dialog.close();
  });
})();
