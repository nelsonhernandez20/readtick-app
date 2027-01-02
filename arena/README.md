# LiveArena

Plataforma local de juegos para TikTok Live: un panel, un simulador común y varios juegos.

```bash
npm install
npm run dev     # panel en http://localhost:5173
```

## Juegos
| Juego | Modo |
|---|---|
| Castillo de monedas | Tú contra el chat |
| Duelo de bandos | Equipo contra equipo |
| Palabra secreta | Palabras por chat |
| Coliseo | Último en pie |
| Broken Fly | Tú contra el agujero |
| La Puerta | El streamer contesta al chat y decide quién pasa; el personaje lo dice en voz alta |
| Carrera de bloques | Cada espectador corre en 3D; libre o rojo contra azul |

El narrador de Carrera de bloques usa la voz del navegador y, si no responde, sus grabaciones de
`client/public/narrador/`. Al cambiar una frase en `client/src/games/bloques/phrases.js` hay que grabarla:
`node --env-file=../.env.local scripts/narrador-voz.mjs` (necesita ffmpeg y `GEMINI_API_KEY`).

## Uso
1. Elige un juego en el panel. Cambiar de juego no desconecta TikTok.
2. Prueba con el simulador (botones, público automático o teclas 1-7 dentro del juego).
3. Activa o desactiva las acciones del público y los widgets.
4. Para el directo, abre `/play.html` en una ventana aparte y captúrala en OBS con
   **captura de ventana**. Cada ventana lleva su propia partida: juega en la que captures
   (la vista del panel es otra partida distinta).

## Añadir un juego
1. Decláralo en `shared/games.js` (nombre y qué hace cada acción).
2. Crea `client/src/games/<id>/index.js` con `mount({ stage, ui })`, que devuelve
   `{ handle, update, resize, restart, key?, destroy }`.
3. Regístralo en `LOADERS`, en `client/src/play/main.js`.
