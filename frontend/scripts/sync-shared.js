// backend/shared is the source of truth. When both folders are present, refresh our copy.
// On Vercel only this folder is uploaded, so the committed copy in src/shared is used as is.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const from = fileURLToPath(new URL('../../backend/shared', import.meta.url)), to = fileURLToPath(new URL('../src/shared', import.meta.url));
if (fs.existsSync(from)) { fs.cpSync(from, to, { recursive: true }); console.log('shared code synced from backend'); }
