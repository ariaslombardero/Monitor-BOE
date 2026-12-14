/// <reference types="vitest/config" />
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * En desarrollo, /api/* se sirve con las mismas funciones que usa Vercel (api/*.ts), cargadas por Vite. Así no
 * hace falta `vercel dev` para probar la aplicación completa.
 */
function funcionesApi(): Plugin {
  return {
    name: 'monitor-boe-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const m = /^\/api\/(teju|edicto|pdf|cve)(?:\?|$)/.exec(req.url ?? '');
        if (!m) return next();
        try {
          const modulo = await server.ssrLoadModule(`/api/${m[1]}.ts`);
          const respuesta: Response = await modulo.GET(new Request(`http://${req.headers.host}${req.url}`, { method: req.method }));
          res.statusCode = respuesta.status;
          respuesta.headers.forEach((valor, clave) => res.setHeader(clave, valor));
          res.end(Buffer.from(await respuesta.arrayBuffer()));
        } catch (e) {
          server.ssrFixStacktrace(e as Error);
          res.statusCode = 500;
          res.end(String(e));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), funcionesApi()],
  server: {
    port: 3004,
    host: '127.0.0.1',
  },
  // Las pruebas del repositorio; las de pruebas/ (con edictos reales) se lanzan a mano
  test: { include: ['src/**/*.test.ts'] },
});
