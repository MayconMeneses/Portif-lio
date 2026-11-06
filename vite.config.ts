import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { injectThemeStyle, type Theme } from './src/shared/theme'
import { parseSiteBase, viteBase } from './src/shared/base'

// Mesmos cabeçalhos de segurança do Master. A CSP só vale no build (preview):
// o servidor de desenvolvimento usa script inline do React Fast Refresh.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ')

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

// Prefixo do site (SITE_BASE): "/marca" por padrão, "/" na raiz do domínio. O servidor lê a MESMA variável com a MESMA função.
const SITE_BASE = parseSiteBase(process.env.SITE_BASE)

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'painel-em-dev',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && new RegExp(`^${SITE_BASE}/admin(/|\\?|$)`).test(req.url)) req.url = `${SITE_BASE}/admin.html`;
          next();
        });
      },
    },
    {
      // Em desenvolvimento, o servidor do site (4414) injeta o tema salvo na própria resposta; aqui o Vite serve o HTML,
      // então buscamos o tema na API e aplicamos a mesma função. Nunca no painel. Falhou a busca: segue com as cores padrão.
      name: 'tema-em-dev',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        async handler(html, ctx) {
          if (/admin\.html$/.test(ctx.path)) return html;
          try {
            const res = await fetch(`http://127.0.0.1:4414${SITE_BASE}/api/theme`);
            if (!res.ok) return html;
            const { theme } = (await res.json()) as { theme: Theme };
            return injectThemeStyle(html, theme);
          } catch {
            return html;
          }
        },
      },
    },
  ],
  base: viteBase(SITE_BASE),
  build: {
    assetsInlineLimit: file => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    // Duas entradas: o site público e o painel de edição (bundle separado: o público não carrega nada do painel).
    rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), admin: resolve(import.meta.dirname, 'admin.html') } },
  },
  // Em desenvolvimento, a API vem do servidor do site (porta 4414): npm run server.
  server: { headers: SECURITY_HEADERS, proxy: { [`${SITE_BASE}/api`]: 'http://127.0.0.1:4414', [`${SITE_BASE}/media`]: 'http://127.0.0.1:4414' } },
  preview: { headers: { ...SECURITY_HEADERS, 'Content-Security-Policy': CONTENT_SECURITY_POLICY } },
})
