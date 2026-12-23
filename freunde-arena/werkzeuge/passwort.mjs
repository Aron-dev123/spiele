// Rechnet den Prüfwert für ein neues Passwort aus.
// Aufruf:  npm run passwort -- neuespasswort
import { createServer } from 'vite';

if (!process.argv[2]) throw new Error('Bitte ein Passwort angeben.');
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { pruefwert } = await vite.ssrLoadModule('/src/spiel/zugang.ts');
console.log(`Prüfwert für src/spiel/zugang.ts: ${pruefwert(process.argv[2])}`);
await vite.close();
