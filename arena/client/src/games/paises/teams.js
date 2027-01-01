// Países que pueden pelear: los que tienen bandera en client/public/paises/ (arena/scripts/paises-banderas.mjs).
import { COUNTRIES } from '../../../../shared/countries.js';

// Todos los hispanohablantes y Brasil. El orden es su número en pantalla, siempre el mismo.
export const CODES = [
  'MX', 'CO', 'AR', 'PE', 'VE', 'CL', 'EC', 'GT', 'CU', 'BO', 'DO',
  'HN', 'PY', 'SV', 'NI', 'CR', 'PA', 'UY', 'PR', 'ES', 'GQ', 'BR',
];
const BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country]));
export const nameOf = (code) => BY_CODE.get(code)?.name || '';
/** Nombre que cabe en el marcador. */
export const shortName = (code) => ({ DO: 'R. Dominicana', GQ: 'Guinea Ec.' }[code] || nameOf(code));

// Igual que phrase() de ../lib.js, que no se puede usar aquí porque carga estilos
const words = (text) => ` ${String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
const NAMES = CODES.flatMap((code) => [nameOf(code), code, ...BY_CODE.get(code).alias].map((name) => ({ code, name: words(name) })));

/** País que pide un comentario: su número, su bandera o su nombre. '' si no pide ninguno. */
export function pickCountry(text) {
  const said = words(text);
  const number = said.match(/^ (\d{1,2}) $/);
  if (number) return CODES[number[1] - 1] || '';
  const flag = String(text).match(/[\u{1F1E6}-\u{1F1FF}]{2}/u);
  if (flag) {
    const code = [...flag[0]].map((c) => String.fromCharCode(c.codePointAt(0) - 127397)).join('');
    if (CODES.includes(code)) return code;
  }
  // «rd» o «pr» dentro de una frase suelen ser otra cosa (igual que los códigos, como «es»): lo muy corto solo vale si es todo el comentario
  return NAMES.find(({ name }) => (name.length > 5 ? said.includes(name) : said === name))?.code || '';
}
