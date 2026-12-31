import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, Plugin} from 'vite';

function careflowPerformancePlugin(): Plugin {
  return {
    name: 'careflow-performance-html',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html, ctx) {
      let out = html;
      // Preload self-hosted Latin Inter Variable font so it fetches in parallel with JS/CSS
      const bundleKeys = ctx.bundle ? Object.keys(ctx.bundle) : [];
      const fontAsset = bundleKeys.find((k) => /inter-latin-wght-normal.*\.woff2$/i.test(k));
      if (fontAsset) {
        const href = `./${fontAsset.replace(/^\/+/, '')}`;
        out = out.replace(
          '</head>',
          `    <link rel="preload" as="font" type="font/woff2" href="${href}" crossorigin>\n  </head>`
        );
      }
      // Make main stylesheet non-render-blocking while preserving a noscript fallback.
      // index.html renders a complete inline-styled static login shell, and src/main.tsx waits for data-cf-css before replacing it.
      out = out.replace(
        /<link rel="stylesheet" crossorigin href="([^"]+)">/g,
        '<link rel="preload" as="style" crossorigin href="$1" data-cf-css onload="this.onload=null;this.rel=\'stylesheet\'">\n    <noscript><link rel="stylesheet" crossorigin href="$1"></noscript>'
      );
      return out;
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
    plugins: [react(), tailwindcss(), careflowPerformancePlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
