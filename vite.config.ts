import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function collectStaticAssets(dir: string, baseDir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full).replace(/\\/g, '/');
    if (rel.startsWith('assets/aistudio') || rel === 'sw.js') continue;
    if (entry.isDirectory()) {
      collectStaticAssets(full, baseDir, out);
    } else if (/\.(js|css|html|svg|png|webp|jpg|jpeg|woff2|webmanifest)$/i.test(entry.name)) {
      out.push(`./${rel}`);
    }
  }
  return out;
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }

          // Exclude attached private reference docs from public production dist/
          const distAttachedDocs = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distAttachedDocs)) {
            fs.rmSync(distAttachedDocs, { recursive: true, force: true });
          }

          // Inject exact built hashed asset list into dist/sw.js for warm offline reloads
          const distSwPath = path.resolve(distDir, 'sw.js');
          if (fs.existsSync(distSwPath)) {
            const assets = Array.from(new Set(['./', './index.html', ...collectStaticAssets(distDir, distDir)]));
            const buildStamp = Date.now().toString(36);
            const rawSw = fs.readFileSync(distSwPath, 'utf8');
            const injected = rawSw
              .replace(/__SB_CACHE_VERSION__/g, buildStamp)
              .replace('["/*__SB_PRECACHE_ASSETS__*/"]', JSON.stringify(assets));
            fs.writeFileSync(distSwPath, injected, 'utf8');
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('node_modules/qrcode')) {
              return 'vendor-qr';
            }
          },
        },
      },
    },
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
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
