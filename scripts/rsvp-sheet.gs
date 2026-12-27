// Tar imot svar fra svarskjemaet på kristinogjan.no, skriver dem inn i regnearket
// og sender gjesten en e-post med takk og en oppsummering av svaret.
//
// Skriptet limes inn i regnearket (Utvidelser → Apps Script) og kjører i eierens Google-konto.
// Denne filen i repoet er bare en kopi til referanse; den brukes ikke av nettsiden.
// Etter en endring: lim inn på nytt, og velg Implementer → Administrer implementeringer →
// rediger → Ny versjon. Da beholdes den samme adressen.
//
// Invitasjonskoden står IKKE her. Den legges inn i Apps Script under
// Prosjektinnstillinger → Skriptegenskaper, med navnet KODE. Slik havner den aldri i repoet.
//
// Hver person får sin egen rad, så det er lett å telle gjester og matbehov.
// Følget (+1) får en egen rad, med navnet på gjesten i kolonnen «Følge til».

const SHEET_NAME = 'rsvp'; // navnet på fanen i regnearket
const SITE = 'https://kristinogjan.no/';
const HEADERS = [
  'Svardato', 'Fornavn', 'Etternavn', 'E-post', 'Kommer',
  'Kosthold', 'Allergier og andre matnotater', 'Følge til', 'Språk',
];
// Andre skrivemåter som godtas for en overskrift som allerede står i regnearket.
const ALIASES = { 'e-post': ['email', 'e-mail', 'epost'] };
// Verdiene skjemaet sender, uansett hvilket språk gjesten ser.
const EATS_ALL = 'Spiser alt';
const HAS_NEEDS = 'Har matbehov';

// Tekstene i e-posten til gjesten. Språket følger språket gjesten så siden på.
const MAIL = {
  nb: {
    subject: 'Takk for svaret ditt',
    hello: 'Hei',
    thanks: 'Takk for at du svarte på invitasjonen til bryllupet vårt. Dette har vi fått:',
    coming: 'Kommer', yes: 'Ja', no: 'Nei',
    food: 'Mat', all: 'Spiser alt',
    plus: 'Følge',
    change: 'Må du endre noe, kan du sende et nytt svar på nettsiden. Det siste svaret gjelder.',
    site: 'Program, kart og hotell finner du her:',
    bye: 'Hilsen Kristin og Jan',
    query: '',
  },
  en: {
    subject: 'Thank you for your reply',
    hello: 'Hi',
    thanks: 'Thank you for replying to our wedding invitation. This is what we have received:',
    coming: 'Coming', yes: 'Yes', no: 'No',
    food: 'Food', all: 'Eats everything',
    plus: 'Guest',
    change: 'If anything changes, just send a new reply on the website. The latest one counts.',
    site: 'You can find the programme, maps and hotel here:',
    bye: 'Best wishes, Kristin and Jan',
    query: '?lang=en',
  },
  pl: {
    subject: 'Dziękujemy za odpowiedź',
    hello: 'Cześć',
    thanks: 'Dziękujemy za odpowiedź na zaproszenie na nasz ślub. Oto, co do nas dotarło:',
    coming: 'Obecność', yes: 'Tak', no: 'Nie',
    food: 'Jedzenie', all: 'Je wszystko',
    plus: 'Osoba towarzysząca',
    change: 'Jeśli coś się zmieni, wyślij nową odpowiedź na stronie. Liczy się ostatnia.',
    site: 'Program, mapy i hotel znajdziesz tutaj:',
    bye: 'Pozdrawiamy, Kristin i Jan',
    query: '?lang=pl',
  },
};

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
  const lang = MAIL[data.lang] ? data.lang : 'nb';

  const food = coming ? meal(guest) : { diet: '', notes: '' };
  if (!food) return reply({ ok: false, error: 'fields' });

  // Samme rekkefølge som HEADERS.
  const people = [[now, first, last, email, coming ? 'Ja' : 'Nei', food.diet, food.notes, '', lang]];

  let companion = null;
  if (coming && data.plus) {
    const plusFirst = tidy(data.plus.first, 80);
    const plusLast = tidy(data.plus.last, 80);
    const plusFood = meal(data.plus);
    if (!plusFirst || !plusLast || !plusFood) return reply({ ok: false, error: 'fields' });
    companion = { name: plusFirst + ' ' + plusLast, food: plusFood };
    people.push([now, plusFirst, plusLast, '', 'Ja', plusFood.diet, plusFood.notes, first + ' ' + last, lang]);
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

  // Svaret er lagret. Går e-posten galt (feil adresse, dagskvoten er brukt opp), skal gjesten
  // likevel få beskjed om at svaret kom fram.
  try {
    confirm(lang, email, first, coming, food, companion);
  } catch (err) {
    console.error('E-posten ble ikke sendt: ' + err);
  }
  return reply({ ok: true });
}

// Sender takk og oppsummering til gjesten. Avsenderen er Google-kontoen som eier skriptet.
function confirm(lang, email, first, coming, food, companion) {
  const t = MAIL[lang];
  const lines = [
    t.hello + ' ' + plain(first) + '!',
    '',
    t.thanks,
    '',
    t.coming + ': ' + (coming ? t.yes : t.no),
  ];
  if (coming) {
    lines.push(t.food + ': ' + (food.notes ? plain(food.notes) : t.all));
    if (companion) {
      lines.push(t.plus + ': ' + plain(companion.name));
      lines.push(t.food + ' (' + plain(companion.name) + '): ' + (companion.food.notes ? plain(companion.food.notes) : t.all));
    }
  }
  lines.push('', t.change, '', t.site, SITE + t.query, '', t.bye);
  MailApp.sendEmail({ to: email, subject: t.subject, body: lines.join('\n'), name: 'Kristin og Jan' });
}

// Mat for én person: «Spiser alt», eller «Har matbehov» med en merknad som må være fylt ut.
// Gir null når merknaden mangler.
function meal(person) {
  if (tidy(person.diet, 40) !== HAS_NEEDS) return { diet: EATS_ALL, notes: '' };
  const notes = tidy(person.notes, 600);
  return notes ? { diet: HAS_NEEDS, notes: notes } : null;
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

// Gjør om til ren tekst med makslengde. Tekst som begynner med =, +, - eller @ kunne blitt
// tolket som en formel i regnearket, så den får en apostrof foran.
function tidy(value, max) {
  let text = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
  text = text.slice(0, max);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

// Fjerner apostrofen som tidy() setter foran, før teksten brukes i e-posten.
function plain(text) {
  return String(text).replace(/^'(?=[=+\-@])/, '');
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

// Kjør denne én gang med «Kjør» i Apps Script etter at skriptet er limt inn.
// Da spør Google om lov til å sende e-post, og du får en prøve-e-post til deg selv.
function test() {
  const me = Session.getActiveUser().getEmail();
  confirm('nb', me, 'Prøve', true, { diet: HAS_NEEDS, notes: 'Nøtter' }, { name: 'Ola Hansen', food: { diet: EATS_ALL, notes: '' } });
}
