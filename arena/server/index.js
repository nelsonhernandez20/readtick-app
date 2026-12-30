import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(); } catch { /* sin .env: valores por defecto */ }

// Importados después de cargar .env
const { default: express } = await import('express');
const { Server } = await import('socket.io');
const { createTikTokBridge } = await import('./tiktok.js');
const { GIFT_DIR, createGiftStore } = await import('./gifts.js');

const PORT = Number(process.env.GAME_PORT) || 3001;
const app = express();
const http = createServer(app);

// Solo páginas servidas desde esta máquina pueden abrir el socket
const isLocalOrigin = (origin) => !origin || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
const io = new Server(http, { allowRequest: (req, done) => done(null, isLocalOrigin(req.headers.origin)) });

const gifts = createGiftStore();
const tiktok = createTikTokBridge((channel, payload) => io.emit(channel, payload), async (connection) => {
  try {
    io.emit('gifts', await gifts.refresh(await connection.fetchAvailableGifts()));
  } catch (err) {
    console.warn('[Regalos] No se pudo leer el catálogo de TikTok:', err.message);
  }
});

const dist = fileURLToPath(new URL('../dist', import.meta.url));
if (existsSync(dist)) app.use(express.static(dist));
app.use('/gift-img', express.static(GIFT_DIR, { index: false }));
app.get('/health', (_req, res) => res.json({ ok: true, tiktok: tiktok.status }));

const { createSimulator } = await import('./simulator.js');
const { getConfig, setConfig } = await import('./config.js');
const { giftById, giftsFor } = await import('../shared/gifts.js');
const { gameById } = await import('../shared/games.js');
const simulator = createSimulator(
  (event) => io.emit('game', event),
  (kind) => gifts.featured[kind]?.image || '',
  (kind) => {
    const config = getConfig();
    const gift = giftById(giftsFor(config, gameById(config.game))[kind]);
    return gift ? { giftName: gift.name, giftPictureUrl: gift.image } : null;
  },
);

io.on('connection', (socket) => {
  socket.emit('status', tiktok.status);
  socket.emit('config', getConfig());
  socket.emit('gifts', gifts.featured);
  socket.emit('sim:auto', simulator.running);
  socket.on('tiktok:connect', (username) => tiktok.connect(username));
  socket.on('tiktok:disconnect', () => tiktok.disconnect());
  socket.on('config:set', (patch) => io.emit('config', setConfig(patch)));
  socket.on('restart', () => io.emit('restart'));
  socket.on('sim', (kind) => simulator.send(kind));
  socket.on('sim:auto', (on) => io.emit('sim:auto', simulator.auto(Boolean(on))));
});

http.listen(PORT, '127.0.0.1', () => {
  console.log(`Servidor del juego en http://localhost:${PORT}`);
  if (process.env.TIKTOK_USERNAME) tiktok.connect(process.env.TIKTOK_USERNAME);
});
