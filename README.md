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
"Play against bots" on the menu is separate, for practice: choose 1 v 1 up to 6 v 6 and how good the bots are.
These matches run on the player's own device, so they have no ping and start even while the server is asleep.
They show in the admin panel but do not count for accounts, because the server cannot check what happened in them.

## Maps

Harbor 9, Sky Garden, Azure Bay, Sunstone Fort and Neon Heights (the one night map). The host picks the map on the menu,
in the lobby, or for the next match on the results screen.

A map has two parts: its walls, spawns and pickups in `backend/shared`, and its looks in `frontend/src/game/maps`.
After changing either, run `npm run checkmap` in `backend`, then `npm run bake` in `frontend`. Baking works out the soft
daylight once (it takes a few minutes), so the game does not have to. Commit the files in `frontend/src/assets/light`.

The menu and lobby theme is `frontend/src/assets/theme.mp3`, an original piece whose source is `frontend/tools/theme.js`.
Replace the file to change the music, and update `LEAD` and `LOOP` in `frontend/src/game/music.js` to match its length.

## Skins

Every gun has twelve looks, chosen on the *Guns and skins* screen (menu, lobby or pause). The choice is saved in the browser and
everybody in the match sees it. All of them are free for now.

To add one: put its name at the end of `SKINS` in `backend/shared/config.js` (the order is the id sent over the network, so never reorder),
paint it in `RECIPE` and `LOOK` in `frontend/src/game/skins.js`, then remake the small pictures with `frontend/tools/skin-pictures.js`.

Gunshots are mixed from [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library)
by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney, which is in the public domain (CC0).

## Ammo

The host picks it when making a room, or in the lobby: *Normal*, *Infinite* (guns reload but never run out) or *No reload*.

## Voice chat

Everybody in a room can talk to everybody, both teams, in the lobby and during matches. The microphone starts off: M turns it on or off,
B talks while held, and phones have a button. Players can mute each other. Browsers only allow microphones on `https://` or `localhost`.
Sound travels directly between players (which also means their internet addresses are visible to each other, as in most games with voice).
If a network blocks that, the game server passes the sound on instead, which uses about 30 MB per hour of talking for each listener.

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
- The server's region decides the ping. `render.yaml` asks for Singapore, the closest one to India.
- Rooms live in memory: run one instance, and expect a redeploy to end running matches.
- To accept players only from your site, set `ALLOWED_ORIGINS` on Render to your Vercel address.

### Moving the server to another region

Render cannot move a server, so make a second one and switch over:

1. Render: New > Web Service, pick the repo. Region: the one closest to your players. Root Directory: `backend`.
   Build Command: `npm ci`. Start Command: `npm start`. Instance type: Free.
2. Copy every value from the old server's Environment page to the new one.
3. Open the new address with `/health` at the end. It should say `"ok":true`.
4. Vercel: Settings > Environment Variables, set `VITE_SERVER_URL` to the new address, then redeploy.
5. When the game works, delete the old server. Free servers share 750 hours a month.

The menu shows the ping, so you can compare before and after.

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
For safety it needs a login from the last 12 hours. The *Security* tab lists who opened it and where password guessing was stopped.

## Checks

With the server running, in `backend`: `node tools/smoke.js` (match against bots), `node tools/smoke-rooms.js` (friend rooms)
and `node tools/smoke-cheat.js` (speed, flying, fire rate and room code guessing are refused, normal play is not).

## Changing the game

| What | Where |
| --- | --- |
| Gun damage, fire rate, recoil, match rules | `backend/shared/config.js` |
| Maps | See "Maps" above |
| Gun models and sights | `frontend/src/game/guns.js` |
| Skins | See "Skins" above |
| Gunshots | `frontend/tools/gun-sounds.py` (makes `assets/guns.mp3`) |
| How enemies stand out | `FOE` in `frontend/src/game/character.js` |
| Other sounds | `frontend/src/game/synth.js` |
| Bot behaviour | `backend/game/bots.js` |
| Running bot matches on the device | `frontend/src/solo.js` |

Edit the rules in `backend/shared` and the match code in `backend/game` only. `npm run dev` and `npm run build` copy them to
`frontend/src/shared` and `frontend/src/match`; commit the copies too, because Vercel only sees the `frontend` folder.
