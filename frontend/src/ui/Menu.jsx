import { useState } from 'react';
import { useStore, set, get } from '../store.js';
import { net } from '../net.js';
import { MAPS } from '../shared/maps.js';
import { goFullscreen } from '../device.js';
import { audio } from '../game/audio.js';
import Account from './Account.jsx';
import Settings, { Controls } from './Settings.jsx';

const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 5);

export default function Menu({ game }) {
  const name = useStore(s => s.name), conn = useStore(s => s.conn), error = useStore(s => s.error), user = useStore(s => s.user), map = useStore(s => s.settings.map);
  const pick = i => { set({ settings: { ...get().settings, map: i } }); setTimeout(() => game.syncMap(), 30); };
  const [code, setCode] = useState(invited), [tab, setTab] = useState(null), [busy, setBusy] = useState(false);
  const waiting = busy && !error;
  const go = m => { audio.init(); goFullscreen(); setBusy(true); net.request({ ...m, name: name || 'Player' }); };
  const join = e => { e.preventDefault(); if (code.length === 5) go({ t: 'join', code }); else set({ error: 'Room codes are 5 characters long.' }); };
  const create = <button className={invited ? 'btn' : 'btn main'} disabled={waiting} onClick={() => go({ t: 'create', map })}>Create a room</button>;
  const joinForm = (
    <form className="join" onSubmit={join}>
      <input aria-label="Room code" placeholder="Room code" value={code} maxLength={5} autoComplete="off" spellCheck="false" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      <button className={invited ? 'btn main' : 'btn'} disabled={waiting}>{invited ? 'Join your friends' : 'Join'}</button>
    </form>
  );
  return (
    <main className="menu">
      <section className="menu-col">
        <h1>ALIVE<br />SHOT</h1>
        <p className="lead">{invited ? `You've been invited to room ${invited}.` : 'Team deathmatch. Pick a map, make a room, send the link.'}</p>
        <label className="field"><span>Your name</span><input value={name} maxLength={14} placeholder="Player" autoComplete="nickname" onChange={e => set({ name: e.target.value })} /></label>
        {!invited && <div className="pick" role="group" aria-label="Map">{MAPS.map((m, i) => <button key={m.id} className={m.id} aria-pressed={map === i} onClick={() => pick(i)}>{m.name}</button>)}</div>}
        {invited ? <>{joinForm}{create}</> : <>{create}{joinForm}</>}
        <button className="btn quiet" disabled={waiting} onClick={() => go({ t: 'create', quick: true, map })}>Play now against bots</button>
        <p className={'status' + (error ? ' bad' : '')} role="status">{error || (conn === 'waking' ? 'Reaching the game server. A sleeping server can take up to a minute to wake.' : conn === 'connecting' ? 'Connecting…' : waiting ? 'Joining…' : '')}</p>
        <nav>{[['acct', user ? user.name : 'Log in'], ['keys', 'Controls'], ['set', 'Settings']].map(([k, l]) => <button key={k} aria-expanded={tab === k} onClick={() => setTab(tab === k ? null : k)}>{l}</button>)}</nav>
      </section>
      {tab && <aside className="panel side"><h2>{{ keys: 'Controls', set: 'Settings', acct: 'Account' }[tab]}</h2>{tab === 'acct' ? <Account /> : tab === 'keys' ? <Controls /> : <Settings />}</aside>}
    </main>
  );
}
