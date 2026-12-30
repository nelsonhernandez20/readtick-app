// [código ISO, nombre, ...otras formas válidas de escribirlo]
const RAW = [
  ['ES', 'España'], ['MX', 'México', 'mejico'], ['AR', 'Argentina'], ['CO', 'Colombia'],
  ['VE', 'Venezuela'], ['BR', 'Brasil'], ['CL', 'Chile'], ['PE', 'Perú'],
  ['UY', 'Uruguay'], ['EC', 'Ecuador'], ['CU', 'Cuba'], ['PA', 'Panamá'],
  ['US', 'Estados Unidos', 'usa', 'eeuu'], ['CA', 'Canadá'], ['FR', 'Francia'], ['IT', 'Italia'],
  ['DE', 'Alemania'], ['PT', 'Portugal'], ['GB', 'Reino Unido', 'inglaterra'], ['NL', 'Países Bajos', 'holanda'],
  ['SE', 'Suecia'], ['NO', 'Noruega'], ['CH', 'Suiza'], ['GR', 'Grecia'],
  ['TR', 'Turquía'], ['RU', 'Rusia'], ['JP', 'Japón'], ['CN', 'China'],
  ['IN', 'India'], ['AU', 'Australia'], ['EG', 'Egipto'], ['MA', 'Marruecos'],
  ['ZA', 'Sudáfrica'], ['KR', 'Corea del Sur', 'corea'],
];

// Bandera como emoji a partir del código de país (dos letras regionales)
const emoji = (code) => String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)));

export const FLAGS = RAW.map(([code, name, ...alias]) => ({ emoji: emoji(code), name, answers: [name, ...alias] }));
