import { useState } from 'react';
import { FaGun, FaRightFromBracket } from 'react-icons/fa6';
import { useStore, set } from '../store.js';
import { net } from '../net.js';
import { OPTIONS, TEAMS } from '../shared/config.js';
import { MAPS } from '../shared/maps.js';
import { MapPicker } from './maps.jsx';
import { MicButton, Mouth } from './Voice.jsx';
import Ping from './Ping.jsx';
import { Chat } from './Hud.jsx';

export function inviteLink(code, lan) {
  const u = new URL(location.href); u.hash = ''; u.search = '?room=' + code;
  // friends cannot open "localhost", so hand out this computer's network address
  if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && lan) u.hostname = lan;
  return u.href;
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = 0; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
  }
}
export function Invite({ code }) {
  const lan = useStore(s => s.lan), [done, setDone] = useState(false), link = inviteLink(code, lan);
  return (
    <div className="invite"><span className="code" aria-label={'Room code ' + code.split('').join(' ')}>{code}</span>
      <div><code>{link}</code><button className="btn" onClick={async () => { if (await copy(link)) { setDone(true); setTimeout(() => setDone(false), 1800); } }}>{done ? 'Link copied' : 'Copy invite link'}</button></div></div>
  );
}
export const AMMO = ['Normal', 'Infinite', 'No reload'];
const LABEL = {
  map: ['Map', v => MAPS[v].name],
  minutes: ['Match time', v => v + ' min'], limit: ['Kill limit', v => (v ? v : 'None')], size: ['Fill teams with bots', v => (v ? `${v} v ${v}` : 'No bots')], skill: ['Bot skill', v => ['Easy', 'Normal', 'Hard'][v]], ammo: ['Ammo', v => AMMO[v]],
};
export const emptySide = lobby => [0, 1].some(t => !lobby?.players.some(p => p.team === t));
export default function Lobby({ game }) {
  const lobby = useStore(s => s.lobby), me = useStore(s => s.me), solo = useStore(s => s.solo);
  if (!lobby) return null;
  const host = lobby.host === me, mine = lobby.players.find(p => p.id === me)?.team, hostName = lobby.players.find(p => p.id === lobby.host)?.name;
  const empty = emptySide(lobby);
  return (
    <main className="lobby">
      <header>{solo ? <h1>Match against bots</h1> : <Invite code={lobby.code} />}<div className="side-acts">{!solo && <MicButton />}<button className="btn" onClick={() => set({ guns: true })}><FaGun aria-hidden="true" /> Guns and skins</button><button className="btn leave" onClick={() => game.leave()}><FaRightFromBracket aria-hidden="true" /> {solo ? 'Back to menu' : 'Leave room'}</button></div></header>
      <div className="teams">
        {TEAMS.map((t, i) => {
          const list = lobby.players.filter(p => p.team === i).sort((a, b) => a.bot - b.bot);
          return (
            <section key={t.name} className={'team t' + i}>
              <h2>{t.name}<small>{list.length}</small></h2>
              <ul>{list.map(p => <li key={p.id} className={(p.bot ? 'bot' : '') + (p.id === me ? ' me' : '')}>{p.name}<Mouth p={p} /><span>{p.bot ? 'Bot' : p.id === lobby.host ? 'Host' : ''}</span></li>)}{!list.length && <li className="bot">No one yet</li>}</ul>
              {mine !== i && <button className="btn" onClick={() => net.send({ t: 'team', team: i })}>Join {t.name}</button>}
            </section>
          );
        })}
        <section className="panel rules">
          <h2>Match{!solo && <Ping />}</h2>
          {Object.entries(LABEL).filter(([k]) => (k !== 'map' || !host) && lobby.opt[k] !== undefined && (lobby.bots || (k !== 'size' && k !== 'skill'))).map(([k, [label, f]]) => (
            <div className="opt" key={k}><span id={'o-' + k}>{label}</span>
              {host ? <select aria-labelledby={'o-' + k} value={lobby.opt[k]} onChange={e => net.send({ t: 'opt', k, v: +e.target.value })}>{OPTIONS[k].map(v => <option key={v} value={v}>{f(v)}</option>)}</select> : <b>{f(lobby.opt[k])}</b>}</div>
          ))}
          {host ? <button className="btn main" disabled={empty} onClick={() => net.send({ t: 'start' })}>Start match</button> : <p className="wait">Waiting for {hostName} to start the match.</p>}
          {host && empty && <p className="wait">{lobby.bots ? 'Both teams need at least one player. Add bots or switch sides.' : 'Each team needs at least one player. Send the invite link to a friend. Teams can be uneven, like 1 v 3.'}</p>}
        </section>
      </div>
      {host && <MapPicker value={lobby.opt.map} onPick={v => net.send({ t: 'opt', k: 'map', v })} />}
      {!solo && <Chat inline />}
    </main>
  );
}
