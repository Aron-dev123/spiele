import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` packt alles in eine einzige HTML-Datei, die per Doppelklick läuft.
export default defineConfig(({ command }) => ({
  base: './',
  plugins: command === 'build' ? [viteSingleFile()] : [],
  server: { port: 5180, strictPort: true },
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 20_000 },
}));
