// The backend is the source of truth for the rules, the maps and the match itself. When both folders are present, refresh our copies.
// On Vercel only this folder is uploaded, so the committed copies in src/shared and src/match are used as they are.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL(p, import.meta.url));
for (const [from, to] of [['../../backend/shared', '../src/shared'], ['../../backend/game', '../src/match']]) if (fs.existsSync(at(from))) fs.cpSync(at(from), at(to), { recursive: true });
if (fs.existsSync(at('../../backend'))) console.log('shared code synced from backend');
