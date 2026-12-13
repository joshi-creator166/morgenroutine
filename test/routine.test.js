import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRoutine, dayKey, STORAGE_KEY } from '../src/routine.js';

// Ersatz für localStorage: gleiche Schnittstelle, liegt im Speicher.
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    raw: data,
  };
}

// Steuerbare Uhr: Tests stellen die Zeit selbst.
function clock(start) {
  let current = start;
  return {
    now: () => current,
    set: (date) => { current = date; },
  };
}

const titles = (routine) => routine.steps().map((s) => s.title);

let storage;
let time;
let routine;

beforeEach(() => {
  storage = memoryStorage();
  time = clock(new Date(2026, 11, 14, 7, 0)); // 14.12.2026, 07:00
  routine = createRoutine({ storage, now: time.now });
});

describe('Steps anlegen', () => {
  test('neue Routine ist leer', () => {
    assert.deepEqual(routine.steps(), []);
    assert.deepEqual(routine.progress(), { done: 0, total: 0 });
  });

  test('neue Steps kommen in Reihenfolge ans Ende', () => {
    routine.add('Wasser trinken');
    routine.add('Duschen');
    routine.add('Zähne putzen');
    assert.deepEqual(titles(routine), ['Wasser trinken', 'Duschen', 'Zähne putzen']);
  });

  test('neuer Step ist nicht abgehakt und hat eine id', () => {
    const step = routine.add('Duschen');
    assert.equal(step.title, 'Duschen');
    assert.equal(step.done, false);
    assert.ok(step.id);
  });

  test('Leerzeichen am Rand werden entfernt', () => {
    routine.add('   Duschen  ');
    assert.deepEqual(titles(routine), ['Duschen']);
  });

  test('leerer Titel wird abgelehnt', () => {
    assert.throws(() => routine.add('   '), /leer/);
    assert.deepEqual(routine.steps(), []);
  });

  test('ids bleiben eindeutig, auch nach Löschen', () => {
    const a = routine.add('A');
    routine.remove(a.id);
    const b = routine.add('B');
    const c = routine.add('C');
    assert.notEqual(a.id, b.id);
    assert.notEqual(b.id, c.id);
  });
});

describe('Steps bearbeiten', () => {
  test('Umbenennen ändert nur den Titel, Position bleibt', () => {
    routine.add('A');
    const b = routine.add('B');
    routine.add('C');
    routine.rename(b.id, '  Neu  ');
    assert.deepEqual(titles(routine), ['A', 'Neu', 'C']);
  });

  test('Umbenennen behält das Häkchen', () => {
    const a = routine.add('A');
    routine.toggle(a.id);
    routine.rename(a.id, 'A2');
    assert.equal(routine.steps()[0].done, true);
  });

  test('Umbenennen in leeren Titel wird abgelehnt', () => {
    const a = routine.add('A');
    assert.throws(() => routine.rename(a.id, ''), /leer/);
    assert.deepEqual(titles(routine), ['A']);
  });

  test('unbekannte id wird abgelehnt', () => {
    assert.throws(() => routine.rename('gibt-es-nicht', 'X'), /nicht gefunden/);
  });
});

describe('Steps umsortieren', () => {
  let a, b, c;
  beforeEach(() => {
    a = routine.add('A');
    b = routine.add('B');
    c = routine.add('C');
  });

  test('nach oben verschieben', () => {
    routine.move(c.id, -1);
    assert.deepEqual(titles(routine), ['A', 'C', 'B']);
  });

  test('nach unten verschieben', () => {
    routine.move(a.id, 1);
    assert.deepEqual(titles(routine), ['B', 'A', 'C']);
  });

  test('am Rand passiert nichts', () => {
    routine.move(a.id, -1);
    routine.move(c.id, 1);
    assert.deepEqual(titles(routine), ['A', 'B', 'C']);
  });

  test('Häkchen wandert mit', () => {
    routine.toggle(b.id);
    routine.move(b.id, -1);
    assert.deepEqual(
      routine.steps().map((s) => [s.title, s.done]),
      [['B', true], ['A', false], ['C', false]],
    );
  });
});

describe('Steps löschen', () => {
  test('gelöschter Step verschwindet, Rest behält Reihenfolge', () => {
    routine.add('A');
    const b = routine.add('B');
    routine.add('C');
    routine.remove(b.id);
    assert.deepEqual(titles(routine), ['A', 'C']);
  });

  test('gelöschter abgehakter Step zählt nicht mehr im Fortschritt', () => {
    const a = routine.add('A');
    routine.add('B');
    routine.toggle(a.id);
    routine.remove(a.id);
    assert.deepEqual(routine.progress(), { done: 0, total: 1 });
  });

  test('unbekannte id wird abgelehnt', () => {
    assert.throws(() => routine.remove('gibt-es-nicht'), /nicht gefunden/);
  });
});

describe('Abhaken', () => {
  test('abhaken und wieder aufheben', () => {
    const a = routine.add('A');
    routine.add('B');
    routine.toggle(a.id);
    assert.equal(routine.steps()[0].done, true);
    assert.deepEqual(routine.progress(), { done: 1, total: 2 });
    routine.toggle(a.id);
    assert.equal(routine.steps()[0].done, false);
    assert.deepEqual(routine.progress(), { done: 0, total: 2 });
  });

  test('toggle gibt den neuen Zustand zurück', () => {
    const a = routine.add('A');
    assert.equal(routine.toggle(a.id), true);
    assert.equal(routine.toggle(a.id), false);
  });

  test('unbekannte id wird abgelehnt', () => {
    assert.throws(() => routine.toggle('gibt-es-nicht'), /nicht gefunden/);
  });
});

describe('täglicher Reset (neuer Tag ab 3:00 Uhr)', () => {
  let a, b;
  beforeEach(() => {
    a = routine.add('A');
    b = routine.add('B');
    routine.toggle(a.id);
    routine.toggle(b.id);
  });

  test('am nächsten Morgen ist alles wieder offen, Steps bleiben', () => {
    time.set(new Date(2026, 11, 15, 7, 0));
    assert.deepEqual(titles(routine), ['A', 'B']);
    assert.deepEqual(routine.progress(), { done: 0, total: 2 });
  });

  test('nach Mitternacht, aber vor 3:00 zählt noch der alte Tag', () => {
    time.set(new Date(2026, 11, 15, 2, 59));
    assert.deepEqual(routine.progress(), { done: 2, total: 2 });
  });

  test('genau um 3:00 beginnt der neue Tag', () => {
    time.set(new Date(2026, 11, 15, 3, 0));
    assert.deepEqual(routine.progress(), { done: 0, total: 2 });
  });

  test('am neuen Tag abhaken bringt keine alten Häkchen zurück', () => {
    time.set(new Date(2026, 11, 15, 7, 0));
    routine.toggle(a.id);
    assert.deepEqual(
      routine.steps().map((s) => s.done),
      [true, false],
    );
  });

  test('auch nach mehreren Tagen Pause ist alles offen', () => {
    time.set(new Date(2026, 11, 20, 7, 0));
    assert.deepEqual(routine.progress(), { done: 0, total: 2 });
  });
});

describe('dayKey', () => {
  test('vor 3:00 gehört zum Vortag', () => {
    assert.equal(dayKey(new Date(2026, 11, 14, 2, 59)), '2026-12-13');
  });

  test('ab 3:00 gehört zum selben Tag', () => {
    assert.equal(dayKey(new Date(2026, 11, 14, 3, 0)), '2026-12-14');
  });

  test('über den Jahreswechsel', () => {
    assert.equal(dayKey(new Date(2027, 0, 1, 1, 0)), '2026-12-31');
  });

  test('eigene Uhrzeit für den Tageswechsel', () => {
    assert.equal(dayKey(new Date(2026, 11, 14, 4, 0), 5), '2026-12-13');
  });
});

describe('mehrere Routinen (Morgen und Abend)', () => {
  test('ohne Angabe wird unter STORAGE_KEY gespeichert', () => {
    routine.add('A');
    assert.ok(storage.getItem(STORAGE_KEY));
  });

  test('Routinen mit eigenem Schlüssel stören sich nicht', () => {
    const abend = createRoutine({ storage, now: time.now, storageKey: 'abendroutine.v1' });
    const morgenStep = routine.add('Duschen');
    abend.add('Lesen');
    routine.toggle(morgenStep.id);

    // Neustart beider: jede liest nur ihre eigenen Daten.
    const morgenNeu = createRoutine({ storage, now: time.now });
    const abendNeu = createRoutine({ storage, now: time.now, storageKey: 'abendroutine.v1' });
    assert.deepEqual(titles(morgenNeu), ['Duschen']);
    assert.deepEqual(morgenNeu.progress(), { done: 1, total: 1 });
    assert.deepEqual(titles(abendNeu), ['Lesen']);
    assert.deepEqual(abendNeu.progress(), { done: 0, total: 1 });
  });

  test('Abend-Routine übersteht einen Neustart unter ihrem Schlüssel', () => {
    const abend = createRoutine({ storage, now: time.now, storageKey: 'abendroutine.v1' });
    abend.add('Lesen');
    const again = createRoutine({ storage, now: time.now, storageKey: 'abendroutine.v1' });
    assert.deepEqual(titles(again), ['Lesen']);
  });

  test('kaputte Daten werden unter dem eigenen Schlüssel gesichert', () => {
    storage = memoryStorage({ 'abendroutine.v1': '{kaputt' });
    createRoutine({ storage, now: time.now, storageKey: 'abendroutine.v1' });
    assert.equal(storage.getItem('abendroutine.v1.defekt'), '{kaputt');
  });
});

describe('Speichern über einen Neustart', () => {
  const restart = () => createRoutine({ storage, now: time.now });

  test('Steps und Reihenfolge überstehen den Neustart', () => {
    routine.add('A');
    const b = routine.add('B');
    routine.add('C');
    routine.move(b.id, 1);
    assert.deepEqual(titles(restart()), ['A', 'C', 'B']);
  });

  test('Umbenennen und Löschen überstehen den Neustart', () => {
    const a = routine.add('A');
    const b = routine.add('B');
    routine.rename(a.id, 'A2');
    routine.remove(b.id);
    assert.deepEqual(titles(restart()), ['A2']);
  });

  test('Häkchen vom selben Tag überstehen den Neustart', () => {
    const a = routine.add('A');
    routine.add('B');
    routine.toggle(a.id);
    assert.deepEqual(restart().progress(), { done: 1, total: 2 });
  });

  test('Neustart am nächsten Morgen: Steps da, Häkchen weg', () => {
    const a = routine.add('A');
    routine.toggle(a.id);
    time.set(new Date(2026, 11, 15, 7, 0));
    const after = restart();
    assert.deepEqual(titles(after), ['A']);
    assert.deepEqual(after.progress(), { done: 0, total: 1 });
  });

  test('ids bleiben nach Neustart eindeutig', () => {
    const a = routine.add('A');
    const b = restart().add('B');
    assert.notEqual(a.id, b.id);
  });

  test('kaputte gespeicherte Daten: App startet leer und sichert den alten Inhalt', () => {
    storage = memoryStorage({ [STORAGE_KEY]: '{kaputt' });
    const fresh = createRoutine({ storage, now: time.now });
    assert.deepEqual(fresh.steps(), []);
    assert.equal(storage.getItem(`${STORAGE_KEY}.defekt`), '{kaputt');
  });

  test('Daten mit falscher Form werden wie kaputte behandelt', () => {
    storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ steps: 'nein' }) });
    const fresh = createRoutine({ storage, now: time.now });
    assert.deepEqual(fresh.steps(), []);
    fresh.add('A');
    assert.deepEqual(titles(fresh), ['A']);
  });
});
