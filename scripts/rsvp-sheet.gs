// Tar imot svar fra svarskjemaet på kristinogjan.no og skriver dem inn i regnearket.
//
// Skriptet limes inn i regnearket (Utvidelser → Apps Script) og kjører i eierens Google-konto.
// Denne filen i repoet er bare en kopi til referanse; den brukes ikke av nettsiden.
//
// Invitasjonskoden står IKKE her. Den legges inn i Apps Script under
// Prosjektinnstillinger → Skriptegenskaper, med navnet KODE. Slik havner den aldri i repoet.
//
// Hver person får sin egen rad, så det er lett å telle gjester og kosthold.
// Følget (+1) får en egen rad, med navnet på gjesten i kolonnen «Følge til».

const SHEET_NAME = 'rsvp'; // navnet på fanen i regnearket
const HEADERS = [
  'Svardato', 'Fornavn', 'Etternavn', 'E-post', 'Kommer',
  'Kosthold', 'Allergier og andre matnotater', 'Følge til', 'Språk',
];
// Andre skrivemåter som godtas for en overskrift som allerede står i regnearket.
const ALIASES = { 'e-post': ['email', 'e-mail', 'epost'] };
const DIETS = ['Spiser alt', 'Vegetar', 'Vegansk', 'Pescetar'];

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: 'format' });
  }

  // Skjult felt i skjemaet som mennesker ikke ser. Roboter fyller det ut, og får et stille «ok».
  if (data.website) return reply({ ok: true });

  const code = PropertiesService.getScriptProperties().getProperty('KODE');
  if (!code || tidy(data.code, 60).toLowerCase() !== code.trim().toLowerCase()) {
    return reply({ ok: false, error: 'code' });
  }
  if (data.action === 'check') return reply({ ok: true });

  const guest = data.guest || {};
  const first = tidy(guest.first, 80);
  const last = tidy(guest.last, 80);
  const email = tidy(guest.email, 120);
  if (!first || !last || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return reply({ ok: false, error: 'fields' });
  }
  const coming = guest.attending === true;
  const now = new Date();
  const lang = tidy(data.lang, 5);

  // Samme rekkefølge som HEADERS.
  const people = [[
    now, first, last, email, coming ? 'Ja' : 'Nei',
    coming ? diet(guest.diet) : '', coming ? tidy(guest.notes, 600) : '', '', lang,
  ]];

  const plus = data.plus;
  if (coming && plus) {
    const plusFirst = tidy(plus.first, 80);
    const plusLast = tidy(plus.last, 80);
    if (!plusFirst || !plusLast) return reply({ ok: false, error: 'fields' });
    people.push([
      now, plusFirst, plusLast, '', 'Ja',
      diet(plus.diet), tidy(plus.notes, 600), first + ' ' + last, lang,
    ]);
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
    const where = columns(sheet);
    const width = Math.max.apply(null, where);
    const rows = people.map(function (person) {
      const row = new Array(width).fill('');
      person.forEach(function (value, i) { row[where[i] - 1] = value; });
      return row;
    });
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, width).setValues(rows);
  } finally {
    lock.releaseLock();
  }
  return reply({ ok: true });
}

// Finner kolonnen til hver overskrift i rad 1, uansett rekkefølge og store eller små bokstaver.
// Overskrifter som mangler, legges til bakerst, så egne kolonner i regnearket får stå i fred.
function columns(sheet) {
  const last = sheet.getLastColumn();
  const present = last === 0 ? [] : sheet.getRange(1, 1, 1, last).getValues()[0].map(function (value) {
    return String(value).trim().toLowerCase();
  });
  let next = last + 1;
  return HEADERS.map(function (name) {
    const names = [name.toLowerCase()].concat(ALIASES[name.toLowerCase()] || []);
    for (let i = 0; i < names.length; i++) {
      const found = present.indexOf(names[i]);
      if (found !== -1) return found + 1;
    }
    sheet.getRange(1, next).setValue(name).setFontWeight('bold');
    return next++;
  });
}

function diet(value) {
  const text = tidy(value, 40);
  return DIETS.indexOf(text) === -1 ? DIETS[0] : text;
}

// Gjør om til ren tekst med makslengde. Tekst som begynner med =, +, - eller @ kunne blitt
// tolket som en formel i regnearket, så den får en apostrof foran.
function tidy(value, max) {
  let text = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
  text = text.slice(0, max);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
