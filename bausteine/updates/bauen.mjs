// Setzt updates.mjs in das Einrichtungsprogramm ein. --pruefen: nur vergleichen (für die Tests)
import { readFileSync, writeFileSync } from 'node:fs';
const lies = n => readFileSync(new URL(n, import.meta.url), 'utf8');
const neu = lies('einrichten.vorlage.sh').replace('@@UPDATES@@', () => lies('updates.mjs').trimEnd());
if (process.argv.includes('--pruefen')) { if (lies('einrichten.sh') !== neu) { console.error('einrichten.sh ist veraltet: npm run updates-bauen'); process.exit(1); } }
else writeFileSync(new URL('einrichten.sh', import.meta.url), neu);
