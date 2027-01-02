export type ReleaseNote = {
  version: string;
  date: string;
  title: string;
  items: string[];
};

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '1.0.9',
    date: '2 ene 2027',
    title: 'Un solo plan PRO, con Arena sin límite',
    items: [
      'Arena es gratis 1 hora al día con el directo conectado; con PRO, sin límite de tiempo. El simulador no gasta tiempo.',
      'El plan PRO pasa a $9 al mes. Quien ya lo tiene lo conserva hasta que venza.',
      'La lectura de comentarios sigue gratis y sin límite (web y Android).',
    ],
  },
  {
    version: '1.0.8',
    date: '31 dic 2026',
    title: 'El lector se reconecta solo',
    items: [
      'Si TikTok corta la conexión o se reinicia el servidor, ReadTik vuelve a entrar solo y avisa mientras reconecta (web y Android).',
      'Un error pasajero de TikTok ya no apaga la voz en la web.',
      'Android: si el teléfono cambia de WiFi a datos o pierde la señal, la app lo detecta y reconecta.',
    ],
  },
  {
    version: '1.0.7',
    date: '30 dic 2025',
    title: 'Spotify en Android (beta)',
    items: [
      'Ajustes → Integraciones: conectar Spotify vía web (PRO), ventana de chat tras regalo y reglas «pedir canción».',
      'El LIVE en el teléfono puede encolar canciones contra la API de ReadTik (Premium + cuenta conectada en la web).',
    ],
  },
  {
    version: '1.0.6',
    date: '23 dic 2025',
    title: 'Efectos, TTS más estable y regalos sin duplicar',
    items: [
      'Botón único «Efectos y comentarios»: alterna voz + sonido, solo voz, solo sonido o todo apagado (web y Android).',
      'Android: elige el motor TTS del sistema (Google, Vocalizer, etc.) y la voz en español, gratis.',
      'Menos cortes de voz en lives largos: recuperación automática del TTS y reconexión del stream si se pierde la red.',
      'Al volver a la app tras minimizar, se releen como máximo los 2 últimos comentarios (no todo el backlog).',
      'Una rosa u otro regalo en combo ya no suena ni cuenta dos veces; solo al cerrar el envío.',
      'Overlay OBS: mismas reglas para no duplicar alertas de regalo en pantalla.',
    ],
  },
  {
    version: '1.0.5',
    date: 'Dic 2025',
    title: 'Reglas de regalo y guardar en Android',
    items: [
      'Reglas de sonido por regalo alineadas con la web (elegir regalo y luego el sonido).',
      'Botón «Guardar y cerrar» en ajustes de la app.',
    ],
  },
  {
    version: '1.0.3',
    date: 'Dic 2025',
    title: 'Sonidos y audios PRO',
    items: [
      'Corrección: el sonido elegido (no siempre moneda) en regalos y alertas.',
      'Subir audios desde el teléfono y biblioteca en Supabase para usuarios PRO.',
    ],
  },
];