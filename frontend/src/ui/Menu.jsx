import { useState } from 'react';
import { FaGamepad, FaGear, FaGun, FaUser } from 'react-icons/fa6';
import { useStore, set, get } from '../store.js';
import { net } from '../net.js';
import { goFullscreen } from '../device.js';
import { audio } from '../game/audio.js';
import { OPTIONS } from '../shared/config.js';
import { MapPicker } from './maps.jsx';
import MusicButton from './MusicButton.jsx';
import Ping from './Ping.jsx';
import { AMMO } from './Lobby.jsx';
import Account from './Account.jsx';
import Settings, { Controls } from './Settings.jsx';

const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 5);

export default function Menu({ game, fail }) {
  const name = useStore(s => s.name), conn = useStore(s => s.conn), error = useStore(s => s.error), user = useStore(s => s.user), map = useStore(s => s.settings.map), size = useStore(s => s.settings.botSize), skill = useStore(s => s.settings.botSkill), ammo = useStore(s => s.settings.ammo);
  const put = (k, v) => set({ settings: { ...get().settings, [k]: v } });
  const pick = i => { set({ settings: { ...get().settings, map: i } }); setTimeout(() => game?.syncMap(), 30); };
  const [code, setCode] = useState(invited), [tab, setTab] = useState(null), [busy, setBusy] = useState(false);
  const waiting = (busy && !error) || !!fail, asleep = !fail && conn === 'waking'; // bot matches do not need the server
  const go = m => { audio.init(); goFullscreen(); setBusy(true); net.request({ ...m, name: name || 'Player', sk: get().settings.skins }); };
  const join = e => { e.preventDefault(); if (code.length === 5) go({ t: 'join', code }); else set({ error: 'Room codes are 5 characters long.' }); };
  const create = <button className={invited ? 'btn' : 'btn main big'} disabled={waiting} onClick={() => go({ t: 'create', map, ammo })}>Create a room</button>;
  const joinForm = (
    <form className="join" onSubmit={join}>
      <input aria-label="Room code" placeholder="Room code" value={code} maxLength={5} autoComplete="off" spellCheck="false" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
      <button className={invited ? 'btn main' : 'btn'} disabled={waiting}>{invited ? 'Join your friends' : 'Join'}</button>
    </form>
  );
  const status = fail || error || (conn === 'waking' ? 'Reaching the game server. A sleeping server can take up to a minute to wake. You can play against bots right away.' : conn === 'connecting' ? 'Connecting…' : waiting ? 'Joining…' : '');
  return (
    <main className="menu">
      <header>
        <Ping />
        <nav><button className="guns-link" disabled={!game} onClick={() => { audio.init(); set({ guns: true }); }}><FaGun aria-hidden="true" />Guns and skins</button>{[['acct', user ? user.name : 'Log in', FaUser], ['keys', 'Controls', FaGamepad], ['set', 'Settings', FaGear]].map(([k, l, I]) => <button key={k} aria-expanded={tab === k} onClick={() => setTab(tab === k ? null : k)}><I aria-hidden="true" />{l}</button>)}</nav>
        <MusicButton />
      </header>
      <section className="start">
        <h1>ALIVE<br />SHOT</h1>
        <p className="lead">{invited ? `You've been invited to room ${invited}.` : 'Pick a map, make a room, send the link to your friends.'}</p>
        <div className="who"><label className="field"><span>Your name</span><input value={name} maxLength={14} placeholder="Player" autoComplete="nickname" onChange={e => set({ name: e.target.value })} /></label>
          {!invited && <label className="field"><span>Ammo</span><select value={ammo} title="Infinite: you still reload but never run out. No reload: just keep shooting." onChange={e => put('ammo', +e.target.value)}>{AMMO.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>}</div>
        {invited ? <>{joinForm}{create}</> : <>{create}{joinForm}</>}
        <div className="bots" role="group" aria-label="Practice against bots">
          <button className="btn" disabled={waiting && !asleep} onClick={() => go({ t: 'create', quick: true, map, size, skill, ammo })}>Play against bots</button>
          <select aria-label="Team size" value={size} onChange={e => put('botSize', +e.target.value)}>{OPTIONS.size.filter(Boolean).map(n => <option key={n} value={n}>{n} v {n}</option>)}</select>
          <select aria-label="How good the bots are" value={skill} onChange={e => put('botSkill', +e.target.value)}>{['Easy', 'Normal', 'Hard'].map((n, i) => <option key={n} value={i}>{n}</option>)}</select>
        </div>
        <p className={'status' + (fail || error ? ' bad' : '')} role="status">{status}</p>
      </section>
      {tab && <aside className="panel side"><h2>{{ keys: 'Controls', set: 'Settings', acct: 'Account' }[tab]}</h2>{tab === 'acct' ? <Account /> : tab === 'keys' ? <Controls /> : <Settings game={game} />}</aside>}
      {!invited && <MapPicker value={map} onPick={pick} />}
    </main>
  );
}
