import { useState } from 'react';
import { FaGamepad, FaGear, FaGun, FaUser } from 'react-icons/fa6';
import { useStore, set, get } from '../store.js';
import { net } from '../net.js';
import { goFullscreen } from '../device.js';
import { audio } from '../game/audio.js';
import { MapPicker } from './maps.jsx';
import MusicButton from './MusicButton.jsx';
import Account from './Account.jsx';
import Settings, { Controls } from './Settings.jsx';

const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 5);

export default function Menu({ game, fail }) {
  const name = useStore(s => s.name), conn = useStore(s => s.conn), error = useStore(s => s.error), user = useStore(s => s.user), map = useStore(s => s.settings.map);
  const pick = i => { set({ settings: { ...get().settings, map: i } }); setTimeout(() => game?.syncMap(), 30); };
  const [code, setCode] = useState(invited), [tab, setTab] = useState(null), [busy, setBusy] = useState(false);
  const waiting = (busy && !error) || !!fail;
  const go = m => { audio.init(); goFullscreen(); setBusy(true); net.request({ ...m, name: name || 'Player', sk: get().settings.skins }); };
  const join = e => { e.preventDefault(); if (code.length === 5) go({ t: 'join', code }); else set({ error: 'Room codes are 5 characters long.' }); };
  const create = <button className={invited ? 'btn' : 'btn main big'} disabled={waiting} onClick={() => go({ t: 'create', map })}>Create a room</button>;
  const joinForm = (
    <form className="join" onSubmit={join}>
      <input aria-label="Room code" placeholder="Room code" value={code} maxLength={5} autoComplete="off" spellCheck="false" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      <button className={invited ? 'btn main' : 'btn'} disabled={waiting}>{invited ? 'Join your friends' : 'Join'}</button>
    </form>
  );
  const status = fail || error || (conn === 'waking' ? 'Reaching the game server. A sleeping server can take up to a minute to wake.' : conn === 'connecting' ? 'Connecting…' : waiting ? 'Joining…' : '');
  return (
    <main className="menu">
      <header>
        <nav><button className="guns-link" disabled={!game} onClick={() => { audio.init(); set({ guns: true }); }}><FaGun aria-hidden="true" />Guns and skins</button>{[['acct', user ? user.name : 'Log in', FaUser], ['keys', 'Controls', FaGamepad], ['set', 'Settings', FaGear]].map(([k, l, I]) => <button key={k} aria-expanded={tab === k} onClick={() => setTab(tab === k ? null : k)}><I aria-hidden="true" />{l}</button>)}</nav>
        <MusicButton />
      </header>
      <section className="start">
        <h1>ALIVE<br />SHOT</h1>
        <p className="lead">{invited ? `You've been invited to room ${invited}.` : 'Pick a map, make a room, send the link to your friends.'}</p>
        <label className="field"><span>Your name</span><input value={name} maxLength={14} placeholder="Player" autoComplete="nickname" onChange={e => set({ name: e.target.value })} /></label>
        {invited ? <>{joinForm}{create}</> : <>{create}{joinForm}</>}
        <button className="btn" disabled={waiting} onClick={() => go({ t: 'create', quick: true, map })}>Play now against bots</button>
        <p className={'status' + (fail || error ? ' bad' : '')} role="status">{status}</p>
      </section>
      {tab && <aside className="panel side"><h2>{{ keys: 'Controls', set: 'Settings', acct: 'Account' }[tab]}</h2>{tab === 'acct' ? <Account /> : tab === 'keys' ? <Controls /> : <Settings game={game} />}</aside>}
      {!invited && <MapPicker value={map} onPick={pick} />}
    </main>
  );
}
