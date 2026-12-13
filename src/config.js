// Alles, was Morgen- und Abendroutine unterscheidet: Speicher, Texte.
// Farben stehen in styles.css unter body[data-routine="…"].
// Welche Routine eine Seite zeigt, steht in ihrem <body data-routine="…">.

export const ROUTINES = {
  morgen: {
    storageKey: 'morgenroutine.v1',
    greeting: 'Guten Morgen',
    emptyText: 'Noch keine Steps. Leg deine Routine einmal an, danach hakst du sie jeden Morgen hier ab.',
    doneBanner: 'Geschafft. Starker Start in den Tag.',
    resetHint: 'Häkchen werden jeden Morgen ab 3 Uhr zurückgesetzt, deine Steps bleiben.',
    // Abschluss-Sätze: pro Tag einer, fest für den ganzen Tag.
    celebrationLines: [
      'Hab einen großartigen Tag.',
      'Der Tag gehört dir.',
      'Du hast heute schon gewonnen.',
      'Stark angefangen. Stark weiter.',
      'Erster Sieg des Tages: erledigt.',
      'Ab hier läuft’s.',
      'Genau so fängt ein guter Tag an.',
    ],
  },
  abend: {
    storageKey: 'abendroutine.v1',
    greeting: 'Guten Abend',
    emptyText: 'Noch keine Steps. Leg deine Abendroutine einmal an, danach hakst du sie jeden Abend hier ab.',
    doneBanner: 'Alles erledigt. Zeit runterzufahren.',
    resetHint: 'Häkchen werden nachts um 3 Uhr zurückgesetzt, deine Steps bleiben.',
    celebrationLines: [
      'Schlaf gut.',
      'Feierabend. Du hast’s dir verdient.',
      'Jetzt darf der Kopf ausgehen.',
      'Guter Tag. Gute Nacht.',
      'Zeit zum Abschalten.',
      'Morgen geht’s weiter. Jetzt Ruhe.',
      'Runterfahren. Durchatmen. Schlafen.',
    ],
  },
};

export function routineConfig(name) {
  return ROUTINES[name] ?? ROUTINES.morgen;
}
