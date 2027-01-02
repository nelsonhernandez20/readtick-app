const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const xbogus = require('xbogus');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

const arenaDir = path.join(__dirname, 'arena');
if (fs.existsSync(arenaDir)) {
  const sendArenaLive = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(arenaDir, 'play.html'));
  };
  app.get(['/arena/live', '/arena/live/'], sendArenaLive);
  app.get('/arena/live/:user', sendArenaLive);
  app.use('/arena', express.static(arenaDir, {
    // La fuente de LIVE Studio guarda la caché en disco entre sesiones: sin esto sigue abriendo el juego viejo
    setHeaders(res, file) {
      res.setHeader('Cache-Control', file.endsWith('.html') ? 'no-store' : 'no-cache');
    },
  }));
}

// Un solo proceso en signer: cada usuario de TikTok tiene su propia partida.
const arenaSyncs = new Map();

function arenaUserOf(value) {
  const user = String(value || '').trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(user) ? user : '';
}

function arenaSyncOf(user) {
  let row = arenaSyncs.get(user);
  if (!row) {
    row = { game: '', state: null, at: 0, ver: 0, host: 0, seen: 0, voiced: 0 };
    arenaSyncs.set(user, row);
  }
  return row;
}

app.options(['/arena/sync', '/arena/sync/:user'], (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.status(204).end();
});

app.get(['/arena/sync', '/arena/sync/:user'], (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  const user = arenaUserOf(req.params.user);
  const arenaSync = user ? arenaSyncs.get(user) : null;
  if (arenaSync) {
    arenaSync.seen = Date.now();
    if (req.query.voice === '1') arenaSync.voiced = Date.now();
    else if (req.query.voice === '0') arenaSync.voiced = 0;
  }
  if (!arenaSync?.state || Date.now() - arenaSync.at > 15_000) {
    return res.json({ ok: false });
  }
  // Studio dice qué tiene ya: nada nuevo, o solo la escena. Render cobra lo que sale.
  if (Number(req.query.ver) === arenaSync.ver) return res.json({ ok: true, ver: arenaSync.ver });
  let { state } = arenaSync;
  if (state.dom && Number(req.query.dom) === state.dom) {
    const { stage, ui, ...rest } = state;
    state = rest;
  }
  const body = JSON.stringify({ ok: true, game: arenaSync.game, state, at: arenaSync.at, ver: arenaSync.ver });
  res.type('json');
  res.setHeader('Vary', 'Accept-Encoding');
  if (!/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return res.send(body);
  return zlib.gzip(body, { level: 4 }, (error, packed) => {
    if (error) return res.send(body);
    res.setHeader('Content-Encoding', 'gzip');
    return res.send(packed);
  });
});

app.post(['/arena/sync', '/arena/sync/:user'], (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const user = arenaUserOf(req.params.user);
  const { game, state, ver, host } = req.body || {};
  if (!user || !game || state === undefined) {
    return res.status(400).json({ ok: false, error: 'Faltan user, game o state' });
  }
  const arenaSync = arenaSyncOf(user);
  const watched = Date.now() - arenaSync.seen < 10_000;
  // Studio ya dice las frases en voz alta: el panel calla para que no se oigan dos veces
  const voiced = Date.now() - arenaSync.voiced < 5000;
  const incoming = Number(ver) || 0;
  const hostId = Number(host) || 0;
  // Con dos paneles del mismo usuario manda el último; si se cierra, a los 3 s vuelve a mandar el otro.
  const fresh = arenaSync.state && Date.now() - arenaSync.at < 3000;
  if (fresh && (hostId < arenaSync.host || (hostId === arenaSync.host && incoming > 0 && incoming < arenaSync.ver))) {
    return res.json({ ok: true, skipped: true, ver: arenaSync.ver, watched, voiced });
  }
  arenaSyncs.set(user, { game: String(game), state, at: Date.now(), ver: incoming || arenaSync.ver + 1, host: hostId, seen: arenaSync.seen, voiced: arenaSync.voiced });
  return res.json({ ok: true, ver: incoming || arenaSync.ver + 1, watched, voiced });
});

// Healthcheck
app.get('/', (req, res) => {
  res.json({
    name: 'ReadTik Signature Server',
    status: 'online',
    version: '1.0.0',
    endpoints: ['/tiktok/sign_url', '/webcast/anchors/:unique_id/room_id'],
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), commit: process.env.RENDER_GIT_COMMIT || '' });
});

// TikTok URL Signature Endpoint (required by tiktok-live-connector)
app.post('/tiktok/sign_url', (req, res) => {
  try {
    const { url, userAgent } = req.body;
    if (!url) {
      return res.status(400).json({ code: 400, message: 'URL is required' });
    }

    const ua =
      userAgent ||
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

    // Remove old tokens if present
    let cleanUrl = url
      .replace(/([&?])(X-Bogus|msToken|X-Gnarly)=[^&]*/g, '$1')
      .replace(/[&?]$/, '');

    // Generate cryptographic X-Bogus token
    const token = xbogus(cleanUrl, ua);
    const separator = cleanUrl.includes('?') ? '&' : '?';
    const signedUrl = `${cleanUrl}${separator}X-Bogus=${encodeURIComponent(token)}`;

    return res.json({
      code: 200,
      message: 'OK',
      response: {
        signedUrl,
        userAgent: ua,
        tokens: {
          'X-Bogus': token,
        },
      },
    });
  } catch (err) {
    console.error('Error signing URL:', err);
    return res.status(500).json({
      code: 500,
      message: err.message || 'Internal Signature Error',
    });
  }
});

// Anchor Room ID Resolution Endpoint (fallback for tiktok-live-connector)
app.get('/webcast/anchors/:unique_id/room_id', async (req, res) => {
  const uniqueId = (req.params.unique_id || '').trim().replace(/^@/, '');
  if (!uniqueId) {
    return res.status(400).json({ code: 400, message: 'unique_id is required', ok: false });
  }

  // If already numeric room ID, return directly
  if (/^\d{15,}$/.test(uniqueId)) {
    return res.json({ code: 200, ok: true, room_id: uniqueId });
  }

  try {
    const response = await fetch(`https://www.tiktok.com/@${uniqueId}/live`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      },
    });

    const html = await response.text();

    const match =
      html.match(/"roomId":"?(\d{15,})"?/) ||
      html.match(/"liveRoomId":"?(\d{15,})"?/) ||
      html.match(/room_id=(\d{15,})/) ||
      html.match(/"room_id":"?(\d{15,})"?/);

    if (match && match[1]) {
      return res.json({
        code: 200,
        ok: true,
        room_id: match[1],
        unique_id: uniqueId,
      });
    }

    return res.status(404).json({
      code: 404,
      ok: false,
      message: `@${uniqueId} is not currently broadcasting live or room ID could not be scraped.`,
    });
  } catch (err) {
    console.error(`Error resolving room ID for ${uniqueId}:`, err);
    return res.status(500).json({
      code: 500,
      ok: false,
      message: err.message || 'Error resolving room ID',
    });
  }
});

// TikTok Webcast Room Connect (called by tiktok-live-connector to fetch initial live messages & websocket params)
app.get('/webcast/rooms/:roomId/connect', async (req, res) => {
  const { roomId } = req.params;
  const queryString = new URLSearchParams(req.query).toString();
  const forwardUrl = `https://api.eulerstream.com/webcast/rooms/${roomId}/connect${queryString ? `?${queryString}` : ''}`;

  try {
    const upstreamRes = await fetch(forwardUrl, {
      headers: {
        Accept: req.headers['accept'] || 'application/protobuf,application/json',
        'User-Agent':
          req.headers['user-agent'] ||
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        // La librería manda la clave aquí: sin reenviarla, Euler aplica el cupo anónimo
        ...(req.headers['x-api-key'] && { 'x-api-key': req.headers['x-api-key'] }),
      },
    });

    res.status(upstreamRes.status);

    const cookie = upstreamRes.headers.get('x-set-tt-cookie') || upstreamRes.headers.get('set-cookie');
    if (cookie) {
      res.setHeader('x-set-tt-cookie', cookie);
    }
    const rId = upstreamRes.headers.get('x-room-id') || roomId;
    res.setHeader('x-room-id', rId);

    const contentType = upstreamRes.headers.get('content-type');
    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }

    const buffer = await upstreamRes.arrayBuffer();
    return res.send(Buffer.from(buffer));
  } catch (err) {
    console.error(`Error in /webcast/rooms/${roomId}/connect:`, err);
    return res.status(500).json({ error: 'Failed to connect to webcast room', details: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`[ReadTik Signer] Microservice running on http://localhost:${PORT}`);
});
