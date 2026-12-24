// Gives an account the admin panel. Usage: npm run make-admin -- <username>
import { initDb, q } from '../lib/db.js';
try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* use real environment */ }
const name = process.argv[2];
if (!name) { console.log('Usage: npm run make-admin -- <username>'); process.exit(1); }
await initDb();
const r = await q('update users set is_admin = true where lower(username) = lower($1) returning username', [name]);
console.log(r.rowCount ? `${r.rows[0].username} is now an admin.` : `No account called ${name}. Create it in the game first.`);
process.exit(r.rowCount ? 0 : 1);
