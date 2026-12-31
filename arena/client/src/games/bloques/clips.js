/** Archivo grabado de una frase: su nombre sale del propio texto, así que cambiar la frase pide otra grabación. */
export function clipFile(text) {
  let hash = 2166136261;
  for (const ch of text) hash = Math.imul(hash ^ ch.codePointAt(0), 16777619) >>> 0;
  return `${hash.toString(36)}.mp3`;
}
