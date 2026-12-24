# AliveShot

Team deathmatch FPS that runs in the browser. Make a room, send the link, pick a side.

- `backend/` Node + WebSocket game server (rooms, hits, scores, timer, bots)
- `frontend/` React + Vite + three.js client

## Play on this computer

```
cd backend
npm install
npm start
```

In a second terminal:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Friends on the same Wi-Fi can use the invite link shown in the lobby
(allow Node through the Windows Firewall if it asks).

## Rooms and teams

Rooms hold real players only, up to 12. Teams can be any split, such as 1 v 3, as long as each side has someone.
Players pick a side in the lobby, and can switch during a match from the pause menu or after it on the results screen.
"Play now against bots" on the menu is separate, for practice.

The menu and lobby theme is `frontend/src/assets/theme.mp3`, an original piece whose source is `frontend/tools/theme.js`.
Replace the file to change the music, and update `LEAD` and `LOOP` in `frontend/src/game/music.js` to match its length.

## Playing on a phone

Open the invite link and turn the phone sideways. Left thumb moves (push far forward to sprint), right thumb looks,
and the buttons can be held while dragging. Look sensitivity and auto-fire are in Settings.
On iPhone, Share > Add to Home Screen gives you full screen.

## Put it online

Push this folder to GitHub first.

**1. Backend on Render.** New > Blueprint, pick the repo. It reads `render.yaml`.
Copy the address you get, for example `https://aliveshot-server.onrender.com`.

**2. Frontend on Vercel.** Import the same repo and set:

- Root Directory: `frontend`
- Environment variable: `VITE_SERVER_URL` = the Render address

Deploy. Invite links now use your Vercel address and work for anyone.
If you change `VITE_SERVER_URL` later, redeploy, because it is read at build time.

Good to know:

- Render's free servers sleep when idle, so the first visit can take up to a minute. The menu says so and keeps retrying.
- Pick the Render region closest to your players. It is the biggest factor in ping.
- Rooms live in memory: run one instance, and expect a redeploy to end running matches.
- To accept players only from your site, set `ALLOWED_ORIGINS` on Render to your Vercel address.

## Accounts, Google login and the admin panel

Set these on Render under Environment (locally: copy `backend/.env.example` to `backend/.env`). Never commit real values.

| Key | Value |
| --- | --- |
| `DATABASE_URL` | Your Postgres connection string. Tables are created on first start. Without it, everyone plays as a guest. |
| `GOOGLE_CLIENT_ID` | Turns on the Google button. See below. |
| `ADMIN_EMAILS` | Google accounts allowed into the admin panel, comma separated. |

**Google login:** in Google Cloud Console open APIs & Services > Credentials, create an OAuth client ID of type
*Web application*, and add your Vercel address and `http://localhost:5173` under *Authorized JavaScript origins*.
Copy the client ID to `GOOGLE_CLIENT_ID`. The client secret is not needed.

**Admin with a username:** create the account in the game, then run `npm run make-admin -- <username>` in `backend`.
Admins see an *Open admin panel* button under their name in the menu.

## Changing the game

| What | Where |
| --- | --- |
| Gun damage, fire rate, recoil, match rules | `backend/shared/config.js` |
| Map | `backend/shared/map.js`, then `npm run checkmap` in `backend` |
| Bot behaviour | `backend/game/bots.js` |

Edit shared code in `backend/shared` only. `npm run dev` and `npm run build` copy it to `frontend/src/shared`;
commit both, because Vercel only sees the `frontend` folder.
