// Frases fijas del narrador. Solo datos: también las lee arena/scripts/narrador-voz.mjs para grabarlas.
import { TRACKS } from './tracks.js';

export const EVENTS = {
  moon: 'Gravedad de luna. ¡Todos a flotar!',
  ufo: 'Un ovni viene a rescatar al último.',
  blocks: 'Están cayendo bloques. ¡Cuidado con las marcas rojas!',
  quake: '¡Está temblando!',
  boxes: 'Cajas sorpresa en la pista. ¡A por ellas!',
  tiny: 'Todos chiquitos.',
};
export const LOBBY = [
  'Escribe listo si ya estás en la salida.', '¿Quién se siente ganador hoy?', 'Comenta ahora y sales con ventaja.',
  'Los que comentan antes de salir arrancan más rápido.', '¿Quién gana esta? Hagan sus apuestas.',
];
export const START = ['¡Salieron!', '¡Arrancó la carrera!', '¡Y se fueron!'];
export const SOLO = [
  'Si tu muñeco va atrás, comenta y empújalo.', '¿Desde dónde nos ven?', 'Los callados se van quedando atrás. ¡Escriban!',
  'Todavía falta pista. Puede pasar de todo.', '¿Qué están haciendo mientras corre su muñeco?', '¿Pizza con piña, sí o no?',
  'Cuidado con los obstáculos, que ahí se decide la carrera.', 'Van como si se les escapara el autobús.', 'Aquí nadie se rinde.',
  '¿Cuántas carreras llevan ganadas? Cuéntenme.', 'Escribe vamos y mira cómo avanza tu muñeco.', 'Del uno al diez, ¿qué tan rápido va el tuyo?',
  '¿A quién van a rebasar hoy?', '¿Playa o montaña?', '¿Perros o gatos?', 'Toquen la pantalla: cincuenta toques son un acelerón.',
  'Qué ritmo traen estos muñecos.', '¿Cuál es la palabra que más dicen en su país?', '¿Café o chocolate?', 'El que se distrae, pierde el puesto.',
];
export const TEAMS = [
  'Los puestos del uno al diez suman puntos a su equipo.', '¿Rojo o azul? Escríbanlo.', '¿Quién apoya a los rojos? ¿Y a los azules?',
  'Escribe rojo o azul para elegir tu equipo.',
];
export const LAST = ['¡Ya se ve la meta!', '¡Último tirón, con todo!', '¡Es ahora o nunca, comenten!'];
// Con nombre para la voz del navegador; sin nombre para la grabada
export const POWER = {
  giant: [(name) => `¡${name} se volvió gigante!`, '¡Tenemos un gigante en la pista!'],
  bolt: [(name) => `¡${name} lanzó un rayo y frenó a todos!`, '¡Cayó un rayo y frenó a todos!'],
  rocket: [(name) => `¡${name} sale en cohete!`, '¡Uno sale volando en cohete!'],
  dragon: [(name) => `¡${name} va montado en un dragón!`, '¡Hay un dragón en la carrera!'],
  galaxy: [(name) => `¡${name} saltó al hiperespacio!`, '¡Salto al hiperespacio!'],
  meteors: [(name) => `¡${name} trajo una lluvia de meteoros!`, '¡Lluvia de meteoros! ¡Cúbranse!'],
};
export const FRENZY = '¡Frenesí! Lo lograron con sus toques. ¡Todos a toda velocidad!';
export const next = (track, team) => `Próxima pista: ${track.name}. ${team ? 'Carrera por equipos, rojos contra azules.' : 'Todos contra todos.'}`;
export const enter = (zone) => `Entrando ${zone.the}.`;
export const WINNER = {
  free: '¡Tenemos ganador! Un aplauso para los tres primeros.',
  red: '¡Tenemos ganador! Gana el equipo rojo.',
  blue: '¡Tenemos ganador! Gana el equipo azul.',
};
export const TEST_LINE = 'Hola, soy el narrador de la carrera.';

/** Todas las frases que existen grabadas (arena/scripts/narrador-voz.mjs crea sus archivos). */
export const RECORDED = [
  TEST_LINE, ...TRACKS.flatMap((track) => [next(track, false), next(track, true)]), ...LOBBY, ...START,
  ...TRACKS.flatMap((track) => track.zones.map(enter)), ...Object.values(EVENTS), FRENZY,
  ...Object.values(POWER).map(([, plain]) => plain), ...LAST, ...Object.values(WINNER), ...TEAMS, ...SOLO,
];
