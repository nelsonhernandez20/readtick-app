import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  base: '/arena/',
  build: {
    outDir: '../../public/arena',
    emptyOutDir: true,
    rolldownOptions: { input: ['index.html', 'play.html'] },
  },
  server: {
    port: 5174,
    strictPort: true,
    host: '127.0.0.1',
    allowedHosts: true,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
  plugins: [{
    name: 'arena-live',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/arena\/live(\/|$)/.test(req.url.split('?')[0])) req.url = '/arena/play.html';
        next();
      });
    },
  }],
});
