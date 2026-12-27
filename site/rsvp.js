// Svarskjemaet på forsiden. Svarene sendes til et Apps Script i et Google-regneark
// (se scripts/rsvp-sheet.gs), som skriver én rad per person.
//
// Skjemaet er låst bak invitasjonskoden. Koden står ikke her eller noe annet sted i repoet:
// den ligger i Apps Script, som sjekker den både når skjemaet åpnes og når svaret sendes.
// Det er altså regnearket som avviser svar uten riktig kode, ikke denne filen.
(function () {
  'use strict';

  // Adressen til Apps Script-utplasseringen (slutter på /exec). Så lenge den er tom, er
  // skjemaet ikke koblet til, og siden viser bare teksten om at svarskjemaet kommer.
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxYHCIYQnhFotRqI28n0q19Bpj0axuJmZFIrHihuB-uxpL9i0W8R7AY4LwXEjjt9_Zv/exec';

  const waiting = document.getElementById('svar-venter');
  const box = document.getElementById('svar-skjema');
  const gate = document.getElementById('svar-kode');
  const form = document.getElementById('svar-svar');
  const thanks = document.getElementById('svar-takk');
  const wrong = document.getElementById('svar-feil-kode');
  const failed = [...document.querySelectorAll('[data-svar-feil]')];
  if (!ENDPOINT || !box || !gate || !form || !thanks || !wrong) return;

  const food = document.getElementById('svar-mat');
  const plusChoice = document.getElementById('svar-folge-valg');
  const plus = document.getElementById('svar-folge');
  let code = '';

  if (waiting) waiting.hidden = true;
  box.hidden = false;

  async function send(body) {
    // text/plain gjør at nettleseren sender uten forhåndsspørring, som Apps Script ikke svarer på.
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error('Svarte ' + response.status);
    return response.json();
  }

  function busy(target, on) {
    const button = target.querySelector('button[type="submit"]');
    if (button) button.disabled = on;
  }

  function showError(on) {
    for (const node of failed) node.hidden = !on;
  }

  gate.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!gate.reportValidity()) return;
    wrong.hidden = true;
    showError(false);
    busy(gate, true);
    const typed = gate.elements.code.value.trim();
    try {
      const result = await send({ action: 'check', code: typed });
      if (result.ok) {
        code = typed;
        gate.hidden = true;
        form.hidden = false;
        form.elements.first.focus();
      } else {
        wrong.hidden = false;
      }
    } catch (error) {
      showError(true);
    }
    busy(gate, false);
  });

  function notes(choice, field, wrapper) {
    const needs = choice.value === 'Har matbehov';
    wrapper.hidden = !needs;
    field.disabled = !needs;
  }

  // Mat og følge gjelder bare dem som kommer. Skjulte felt slås av, så de ikke kreves utfylt.
  function update() {
    const coming = form.elements.attending.value === 'ja';
    food.hidden = !coming;
    food.disabled = !coming;
    plusChoice.hidden = !coming;
    plusChoice.disabled = !coming;
    const bringing = coming && form.elements.bringing.checked;
    plus.hidden = !bringing;
    plus.disabled = !bringing;
    // Fritekstfeltet vises, og kreves utfylt, bare for den som har allergier eller andre matbehov.
    notes(form.elements.diet, form.elements.notes, document.getElementById('svar-notater'));
    notes(form.elements.plusDiet, form.elements.plusNotes, document.getElementById('svar-folge-notater'));
  }
  form.addEventListener('change', update);
  update();

  // E-postfeltet sier fra når gjesten forlater det med en ugyldig adresse, og slutter med det
  // så snart adressen er rettet. Et tomt felt gir ingen melding; det dekkes av teksten ved knappen.
  const emailField = form.elements.email;
  const emailError = document.getElementById('svar-epost-feil');
  function checkEmail(leaving) {
    const bad = emailField.value.trim() !== '' && !emailField.checkValidity();
    if (!bad) emailError.hidden = true;
    else if (leaving) emailError.hidden = false;
    emailField.classList.toggle('is-invalid', !emailError.hidden);
  }
  if (emailError) {
    emailField.addEventListener('blur', function () { checkEmail(true); });
    emailField.addEventListener('input', function () { checkEmail(false); });
  }

  // «Send svar» er låst til alt som kreves er fylt ut og gyldig. Teksten over knappen sier hvorfor.
  const sendButton = form.querySelector('button[type="submit"]');
  const missing = document.getElementById('svar-mangler');
  let sending = false;
  function lock() {
    const ready = form.checkValidity();
    sendButton.disabled = !ready || sending;
    if (missing) missing.hidden = ready;
  }
  // Lytteren på «change» står etter update(), så feltene er slått av og på før vi sjekker.
  form.addEventListener('input', lock);
  form.addEventListener('change', lock);
  lock();

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    showError(false);
    sending = true;
    lock();
    const fields = form.elements;
    const coming = fields.attending.value === 'ja';
    const body = {
      action: 'reply',
      code: code,
      lang: document.documentElement.lang,
      website: fields.website.value,
      guest: {
        first: fields.first.value,
        last: fields.last.value,
        email: fields.email.value,
        attending: coming,
        diet: fields.diet.value,
        notes: fields.notes.value,
      },
      plus: coming && fields.bringing.checked ? {
        first: fields.plusFirst.value,
        last: fields.plusLast.value,
        diet: fields.plusDiet.value,
        notes: fields.plusNotes.value,
      } : null,
    };
    try {
      const result = await send(body);
      if (!result.ok) throw new Error(result.error || 'avvist');
      form.hidden = true;
      thanks.hidden = false;
      thanks.focus();
    } catch (error) {
      showError(true);
    }
    sending = false;
    lock();
  });
})();
