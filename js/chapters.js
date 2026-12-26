// Reihenfolge und Beschreibung der Kapitel (Spiel und Webseite nutzen dieselbe Liste).
import Pc from './chapters/1-pc.js';
import Garten from './chapters/2-garten.js';
import Ransbach from './chapters/3-ransbach.js';
import Koffer from './chapters/4-koffer.js';
import Finale from './chapters/5-finale.js';
import Dauer from './chapters/bonus-dauer.js';
import Fahrt from './chapters/bonus-fahrt.js';

export const CHAPTERS = [
  { scene: Pc, world: 'city', title: 'Der PC', text: 'Ein Rechner steht auf der Wiese und will sein Laufwerk neu definiert haben. Die Anleitung liegt in der Geldkassette. Nicht schnöckern!' },
  { scene: Garten, world: 'garden', title: 'Heinz im Garten', text: 'Heinz bringt den Maulwurfshügeln das Parieren bei. Die Maulwürfe werfen mit Erde, du wirfst sie zurück.' },
  { scene: Ransbach, world: 'road', title: 'Nach Ransbach', text: 'Mit dem Auto in den Sonnenuntergang. Schlaglöcher, Igel, Schleicher auf der linken Spur. Zum Glück gibt es die Hupe.' },
  { scene: Koffer, world: 'stage', title: 'Der Koffer', text: 'Der Goldständer liebt Gold und bewacht einen Koffer mit einem sehr musikalischen Schloss.' },
  { scene: Finale, world: 'moon', title: 'Das Finale', text: 'Erst muss die Mauer weg, dann warten Heinz und der Goldständer. Immer feste drauf.' },
];

/** Bonusmodi in der Reihenfolge von BONUS in main.js. */
export const EXTRAS = [
  { scene: Dauer, world: 'garden', title: 'Dauerparieren' },
  { scene: Fahrt, world: 'road', title: 'Endlosfahrt' },
];
