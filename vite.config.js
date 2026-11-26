import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = process.env.INVENTARIO_BASE ?? env.INVENTARIO_BASE ?? '/';
  if (!/^\/(?:[\w.-]+\/)*$/.test(base) || /(?:^|\/)\.{1,2}\//.test(base)) {
    throw new Error('INVENTARIO_BASE deve ser um caminho absoluto com barra final, como / ou /repositorio/.');
  }
  return {
    base,
    build: {
      outDir: 'docs',
      rollupOptions: { output: { manualChunks: { 'barcode-decoder': ['@zxing/browser'] } } },
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,
        scope: base,
        includeAssets: ['icons/apple-touch-icon.png'],
        manifest: {
          id: base,
          name: 'Inventário Patrimonial',
          short_name: 'Inventário',
          description: 'Levantamento patrimonial escolar',
          lang: 'pt-BR',
          display: 'standalone',
          start_url: base,
          scope: base,
          theme_color: '#104d48',
          background_color: '#f2f7f5',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          clientsClaim: true,
          globPatterns: ['**/*.{js,css,html,png,woff,woff2,webmanifest}'],
          navigateFallback: 'index.html',
        },
      }),
    ],
  };
});
