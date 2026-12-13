// Oberfläche. Alle Regeln (Reihenfolge, Häkchen, Reset, Speichern) stecken in routine.js;
// hier wird nur angezeigt und weitergereicht.
import { createRoutine, dayKey } from './routine.js';
import { routineConfig } from './config.js';

// Morgen oder Abend: steht im <body data-routine="…"> der jeweiligen Seite.
const config = routineConfig(document.body.dataset.routine);
const routine = createRoutine({ storage: window.localStorage, storageKey: config.storageKey });
let editing = false;
// "Liste ansehen" blendet den Abschluss-Screen aus, bis die Routine wieder unvollständig ist
// (Häkchen entfernt oder neuer Tag). Bewusst nicht gespeichert: beim Öffnen steht er wieder da.
let celebrationDismissed = false;

const el = {
  date: document.getElementById('date'),
  heading: document.getElementById('heading'),
  toggle: document.getElementById('edit-toggle'),
  progress: document.getElementById('progress'),
  progressFill: document.getElementById('progress-fill'),
  progressText: document.getElementById('progress-text'),
  view: document.getElementById('view'),
  celebrate: document.getElementById('celebrate'),
  celebrateTitle: document.getElementById('celebrate-title'),
  celebrateSub: document.getElementById('celebrate-sub'),
  celebrateBack: document.getElementById('celebrate-back'),
};

const ICON_CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICON_UP =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const ICON_DOWN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const ICON_TRASH =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/></svg>';

function h(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'html') node.innerHTML = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

// ---------- Anzeige ----------

/** @param {{x:number, y:number}} [wave] siehe renderCelebration */
function render(wave) {
  const steps = routine.steps();
  const { done, total } = routine.progress();

  el.date.textContent = new Date().toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  el.heading.textContent = editing ? 'Routine bearbeiten' : config.greeting;
  el.toggle.textContent = editing ? 'Fertig' : 'Bearbeiten';
  el.toggle.hidden = !editing && total === 0;

  el.progress.hidden = editing || total === 0;
  el.progressFill.style.width = total ? `${(done / total) * 100}%` : '0';
  el.progressText.textContent = `${done} von ${total} erledigt`;

  el.view.replaceChildren(editing ? renderEdit(steps) : renderChecklist(steps, done, total));
  renderCelebration(wave);
}

/**
 * Zeigt oder versteckt den Abschluss-Screen.
 * @param {{x:number, y:number}} [wave] Tipp-Punkt: wenn gesetzt, läuft die Farbwelle von dort aus.
 */
function renderCelebration(wave) {
  const { done, total } = routine.progress();
  const complete = total > 0 && done === total;
  if (!complete) celebrationDismissed = false;
  const show = complete && !editing && !celebrationDismissed;

  if (!show) {
    el.celebrate.hidden = true;
    el.celebrate.classList.remove('is-entering');
    return;
  }

  const day = dayKey(new Date());
  el.celebrateTitle.textContent = config.celebrationLines[hash(day) % config.celebrationLines.length];
  el.celebrateSub.textContent = total === 1 ? 'Dein Step ist erledigt.' : `Alle ${total} Steps erledigt.`;

  const wasHidden = el.celebrate.hidden;
  el.celebrate.hidden = false;
  if (wave && wasHidden) {
    // Radius so groß, dass der Kreis vom Tipp-Punkt aus die weiteste Ecke erreicht.
    const r = Math.hypot(
      Math.max(wave.x, window.innerWidth - wave.x),
      Math.max(wave.y, window.innerHeight - wave.y),
    );
    el.celebrate.style.setProperty('--x', `${wave.x}px`);
    el.celebrate.style.setProperty('--y', `${wave.y}px`);
    el.celebrate.style.setProperty('--r', `${Math.ceil(r)}px`);
    el.celebrate.classList.remove('is-entering');
    void el.celebrate.offsetWidth; // Animation neu starten
    el.celebrate.classList.add('is-entering');
  }
}

function hash(text) {
  let n = 0;
  for (const ch of text) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n;
}

function renderChecklist(steps, done, total) {
  if (total === 0) {
    return h('div', { class: 'empty' }, [
      h('p', { text: config.emptyText }),
      h('button', { class: 'primary', type: 'button', text: 'Routine anlegen', onclick: () => setEditing(true) }),
    ]);
  }

  const list = h('ol', { class: 'steps' }, steps.map((step) =>
    h('li', {}, [
      h('button', {
        class: 'step',
        type: 'button',
        'aria-pressed': String(step.done),
        onclick: (event) => {
          routine.toggle(step.id);
          // Die Farbwelle startet am abgehakten Kreis.
          const check = event.currentTarget.querySelector('.check').getBoundingClientRect();
          render({ x: check.left + check.width / 2, y: check.top + check.height / 2 });
        },
      }, [
        h('span', { class: 'check', html: ICON_CHECK }),
        h('span', { class: 'step-title', text: step.title }),
      ]),
    ]),
  ));

  const fragment = document.createDocumentFragment();
  if (done === total) {
    fragment.append(h('p', { class: 'done-banner', role: 'status', text: config.doneBanner }));
  }
  fragment.append(list);
  return fragment;
}

function renderEdit(steps) {
  const list = h('ol', { class: 'steps' }, steps.map((step, index) =>
    h('li', { class: 'edit-row' }, [
      h('input', {
        type: 'text',
        value: step.title,
        enterkeyhint: 'done',
        'aria-label': `Step ${index + 1} umbenennen`,
        onchange: (event) => {
          try {
            routine.rename(step.id, event.target.value);
          } catch {
            event.target.value = step.title; // leerer Titel: alten behalten
          }
        },
        onkeydown: (event) => {
          if (event.key === 'Enter') event.target.blur();
        },
      }),
      iconButton(ICON_UP, 'Nach oben', index === 0, () => { routine.move(step.id, -1); render(); }),
      iconButton(ICON_DOWN, 'Nach unten', index === steps.length - 1, () => { routine.move(step.id, 1); render(); }),
      iconButton(ICON_TRASH, 'Löschen', false, () => {
        if (window.confirm(`„${step.title}“ löschen?`)) {
          routine.remove(step.id);
          render();
        }
      }, 'delete'),
    ]),
  ));

  const input = h('input', {
    type: 'text',
    placeholder: 'Neuer Step …',
    enterkeyhint: 'enter',
    'aria-label': 'Neuer Step',
  });
  const form = h('form', {
    class: 'add-form',
    onsubmit: (event) => {
      event.preventDefault();
      if (!input.value.trim()) return;
      routine.add(input.value);
      render();
      // Fokus bleibt im Eingabefeld, damit mehrere Steps schnell hintereinander gehen.
      el.view.querySelector('.add-form input')?.focus();
    },
  }, [input, h('button', { class: 'primary', type: 'submit', text: 'Hinzufügen' })]);

  const fragment = document.createDocumentFragment();
  fragment.append(list, form);
  fragment.append(h('p', {
    class: 'hint',
    text: `Antippen zum Umbenennen. Pfeile ändern die Reihenfolge. ${config.resetHint}`,
  }));
  return fragment;
}

function iconButton(icon, label, disabled, onClick, extraClass = '') {
  const button = h('button', {
    class: `icon-btn ${extraClass}`.trim(),
    type: 'button',
    'aria-label': label,
    html: icon,
    onclick: onClick,
  });
  button.disabled = disabled;
  return button;
}

function setEditing(value) {
  editing = value;
  render();
  if (editing && routine.progress().total === 0) {
    el.view.querySelector('.add-form input')?.focus();
  }
}

// ---------- Start ----------

el.toggle.addEventListener('click', () => {
  // Offene Eingabe zuerst übernehmen (change-Event feuert beim Blur).
  document.activeElement?.blur();
  setEditing(!editing);
});

el.celebrateBack.addEventListener('click', () => {
  celebrationDismissed = true;
  renderCelebration();
});

// Bleibt die App über Nacht offen, beim Zurückkommen neu zeichnen:
// dann greift der Tageswechsel sofort.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !editing) render();
});
window.addEventListener('pageshow', () => { if (!editing) render(); });

render();

// Speicher dauerhaft anfragen und Offline-Betrieb einschalten.
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  // Pfad relativ zu dieser Datei, damit es auch von abend/ aus die eine sw.js im Hauptordner ist.
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
}
