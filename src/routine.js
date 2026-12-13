// Kernlogik der Morgenroutine. Kennt keine Oberfläche und kein Browser-API:
// Speicher und Uhr werden von außen hereingegeben, damit sie testbar bleibt.
//
// Gespeichertes Format (JSON unter storageKey, Standard STORAGE_KEY):
// {
//   steps:   [{ id, title }],          // feste Reihenfolge
//   nextId:  Zahl,                     // für eindeutige ids, nie wiederverwendet
//   checked: { day: 'YYYY-MM-DD', ids: [id, ...] }  // Häkchen nur für diesen Tag
// }

export const STORAGE_KEY = 'morgenroutine.v1';
export const DEFAULT_RESET_HOUR = 3;

/**
 * Tag, zu dem ein Zeitpunkt gehört. Vor `resetHour` Uhr zählt noch der Vortag,
 * damit Abhaken kurz nach Mitternacht nicht sofort verloren geht.
 */
export function dayKey(date, resetHour = DEFAULT_RESET_HOUR) {
  const shifted = new Date(date.getTime());
  shifted.setHours(shifted.getHours() - resetHour);
  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, '0');
  const d = String(shifted.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * @param {object} options
 * @param {{getItem(k:string):string|null, setItem(k:string,v:string):void}} options.storage
 *   z. B. window.localStorage
 * @param {() => Date} [options.now]
 * @param {number} [options.resetHour]
 * @param {string} [options.storageKey] eigener Schlüssel pro Routine (z. B. Morgen und Abend)
 */
export function createRoutine({
  storage,
  now = () => new Date(),
  resetHour = DEFAULT_RESET_HOUR,
  storageKey = STORAGE_KEY,
}) {
  let state = load(storage, storageKey);

  const today = () => dayKey(now(), resetHour);

  // Häkchen gelten nur für ihren Tag. Ist der Tag vorbei, sind sie leer.
  function checkedToday() {
    return state.checked.day === today() ? state.checked.ids : [];
  }

  function save() {
    storage.setItem(storageKey, JSON.stringify(state));
  }

  function indexOf(id) {
    const index = state.steps.findIndex((s) => s.id === id);
    if (index === -1) throw new Error(`Step nicht gefunden: ${id}`);
    return index;
  }

  function cleanTitle(title) {
    const clean = String(title ?? '').trim();
    if (!clean) throw new Error('Titel darf nicht leer sein');
    return clean;
  }

  return {
    /** Alle Steps in Reihenfolge, mit Häkchen-Zustand für heute. */
    steps() {
      const done = new Set(checkedToday());
      return state.steps.map((s) => ({ id: s.id, title: s.title, done: done.has(s.id) }));
    },

    progress() {
      const ids = new Set(state.steps.map((s) => s.id));
      const done = checkedToday().filter((id) => ids.has(id)).length;
      return { done, total: state.steps.length };
    },

    add(title) {
      const step = { id: `s${state.nextId}`, title: cleanTitle(title) };
      state.nextId += 1;
      state.steps.push(step);
      save();
      return { ...step, done: false };
    },

    rename(id, title) {
      const clean = cleanTitle(title);
      state.steps[indexOf(id)].title = clean;
      save();
    },

    /** delta: -1 = eins nach oben, +1 = eins nach unten. Am Rand passiert nichts. */
    move(id, delta) {
      const from = indexOf(id);
      const to = from + delta;
      if (to < 0 || to >= state.steps.length) return;
      const [step] = state.steps.splice(from, 1);
      state.steps.splice(to, 0, step);
      save();
    },

    remove(id) {
      state.steps.splice(indexOf(id), 1);
      state.checked.ids = state.checked.ids.filter((x) => x !== id);
      save();
    },

    /** Schaltet das Häkchen um und gibt den neuen Zustand zurück. */
    toggle(id) {
      indexOf(id);
      const ids = new Set(checkedToday());
      const nowDone = !ids.has(id);
      if (nowDone) ids.add(id);
      else ids.delete(id);
      state.checked = { day: today(), ids: [...ids] };
      save();
      return nowDone;
    },
  };
}

function emptyState() {
  return { steps: [], nextId: 1, checked: { day: '', ids: [] } };
}

function load(storage, storageKey) {
  const raw = storage.getItem(storageKey);
  if (raw === null) return emptyState();
  try {
    const data = JSON.parse(raw);
    if (!isValid(data)) throw new Error('ungültige Form');
    return data;
  } catch {
    // Nichts still wegwerfen: alten Inhalt sichern, dann leer weitermachen.
    storage.setItem(`${storageKey}.defekt`, raw);
    return emptyState();
  }
}

function isValid(data) {
  return (
    data !== null &&
    typeof data === 'object' &&
    Array.isArray(data.steps) &&
    data.steps.every((s) => s && typeof s.id === 'string' && typeof s.title === 'string') &&
    Number.isInteger(data.nextId) &&
    data.checked !== null &&
    typeof data.checked === 'object' &&
    typeof data.checked.day === 'string' &&
    Array.isArray(data.checked.ids)
  );
}
