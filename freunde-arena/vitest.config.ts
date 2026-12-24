import { defineConfig } from 'vitest/config';

// Für die Tests gilt nur diese Datei, was in vite.config.ts unter `test` steht, wird nicht gelesen.
// Ein paar Regeltests spielen ganze Matches. Läuft nebenher etwas anderes, reichen fünf Sekunden nicht
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 20_000 } });
