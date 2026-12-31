import crypto from 'crypto';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, Plugin} from 'vite';

function careflowPerformanceAndCspPlugin(): Plugin {
  return {
    name: 'careflow-performance-and-csp-html',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml(html, ctx) {
      let out = html;

      // 1. Preload self-hosted Latin Inter Variable font so it fetches in parallel with JS/CSS
      const bundleKeys = ctx.bundle ? Object.keys(ctx.bundle) : [];
      const fontAsset = bundleKeys.find((k) => /inter-latin-wght-normal.*\.woff2$/i.test(k));
      if (fontAsset) {
        const href = `./${fontAsset.replace(/^\/+/, '')}`;
        out = out.replace(
          '</head>',
          `    <link rel="preload" as="font" type="font/woff2" href="${href}" crossorigin>\n  </head>`
        );
      }

      // 2. Replace render-blocking stylesheet link with preload + CSP-safe inline script listener (no onload= attribute)
      const cssLoaderScript =
        "document.addEventListener('load',function(e){var t=e&&e.target;if(t&&t.tagName==='LINK'&&t.hasAttribute('data-cf-css')){t.rel='stylesheet';}},true);" +
        "document.addEventListener('DOMContentLoaded',function(){var l=document.querySelector('link[data-cf-css]');if(l&&l.rel!=='stylesheet'){l.rel='stylesheet';}});";

      out = out.replace(
        /<link rel="stylesheet" crossorigin href="([^"]+)">/g,
        `<script>${cssLoaderScript}</script>\n    <link rel="preload" as="style" crossorigin href="$1" data-cf-css>\n    <noscript><link rel="stylesheet" crossorigin href="$1"></noscript>`
      );

      // 3. Compute exact SHA-256 hashes for every inline <script> tag so script-src needs no 'unsafe-inline' or 'unsafe-eval'
      const scriptHashes: string[] = [];
      for (const m of out.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
        const attrs = m[0].slice(0, m[0].indexOf('>'));
        const body = m[1];
        if (/\bsrc\s*=/i.test(attrs) || !body) continue;
        const hash = crypto.createHash('sha256').update(body, 'utf8').digest('base64');
        scriptHashes.push(`'sha256-${hash}'`);
      }

      const csp = [
        "default-src 'self'",
        `script-src 'self' ${scriptHashes.join(' ')}`.trim(),
        "style-src 'self' 'unsafe-inline'",
        "font-src 'self' data:",
        "img-src 'self' data: blob:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ') + ';';

      const cspMeta = `    <meta http-equiv="Content-Security-Policy" content="${csp}" />`;
      out = out.replace(
        /(<meta\s+name="viewport"[^>]*>)/i,
        `$1\n${cspMeta}`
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
    plugins: [react(), tailwindcss(), careflowPerformanceAndCspPlugin()],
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
