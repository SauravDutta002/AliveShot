import { useEffect, useRef, useState } from 'react';
import { useStore, set, get } from '../store.js';
import { net } from '../net.js';
import { TEAMS, WEAPONS, RULES, GRENADE } from '../shared/config.js';
import Settings, { Controls } from './Settings.jsx';
import { FaGun, FaHeart, FaRightFromBracket, FaShieldHalved } from 'react-icons/fa6';
import { gunPicture } from './Guns.jsx';
import { Cross } from './Cross.jsx';
import Scope from './Scope.jsx';
import Touch from './Touch.jsx';
import { place } from './buttons.jsx';
import { People, Talkers } from './Voice.jsx';
import { Invite } from './Lobby.jsx';

/** Where the player put this card on a phone, if they moved it. */
const useSpot = id => { const touch = useStore(s => s.touch), layout = useStore(s => s.settings.layout); return touch ? place(layout, id) : undefined; };

const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const useTeam = () => useStore(s => s.lobby?.players.find(p => p.id === s.me)?.team ?? 0);

export function Chat({ inline }) {
  const chat = useStore(s => s.chat), open = useStore(s => s.chatOpen) || inline, [text, setText] = useState(''), ref = useRef(null), [, tick] = useState(0);
  useEffect(() => { if (open && !inline) ref.current?.focus(); }, [open, inline]);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 2000); return () => clearInterval(t); }, []);
  const list = open ? chat.slice(-7) : chat.filter(c => Date.now() - c.at < 8000).slice(-5);
  const resume = () => { set({ chatOpen: false }); if (get().touch) set({ locked: true }); else document.querySelector('.stage').requestPointerLock?.()?.catch?.(() => {}); };
  const send = e => { e.preventDefault(); if (text.trim()) net.send({ t: 'chat', m: text }); setText(''); if (!inline) resume(); };
  return (
    <div className={'chat' + (inline ? ' inline' : '')}>
      <ol aria-live="polite">{list.map(c => <li key={c.key}><b className={'c' + c.team}>{c.name}</b> {c.m}</li>)}</ol>
      {open && <form onSubmit={send}><input ref={ref} value={text} maxLength={120} placeholder={inline ? 'Message the room' : 'Message everyone, then Enter'} aria-label="Chat message" enterKeyHint="send" onBlur={() => { if (!inline && get().touch && get().chatOpen) resume(); }} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Escape' && !inline) set({ chatOpen: false }); }} /></form>}
    </div>
  );
}
export function Scores() {
  const lobby = useStore(s => s.lobby), stats = useStore(s => s.stats), score = useStore(s => s.score), me = useStore(s => s.me);
  return (
    <div className="scores">{TEAMS.map((t, i) => (
      <table key={t.name} className={'t' + i}>
        <thead><tr><th>{t.name}<strong>{score[i]}</strong></th><th>Kills</th><th>Deaths</th><th>Assists</th><th>Ping</th></tr></thead>
        <tbody>{lobby?.players.filter(p => p.team === i).map(p => ({ ...p, s: stats[p.id] || [0, 0, 0, 0] })).sort((a, b) => b.s[0] - a.s[0] || a.s[1] - b.s[1]).map(p => <tr key={p.id} className={p.id === me ? 'me' : ''}><td>{p.name}</td><td>{p.s[0]}</td><td>{p.s[1]}</td><td>{p.s[2]}</td><td>{p.bot ? 'Bot' : p.s[3] || '–'}</td></tr>)}</tbody>
      </table>))}
    </div>
  );
}
export function SwitchTeam() {
  const other = 1 - useTeam();
  return <button className="btn" onClick={() => net.send({ t: 'team', team: other })}>Switch to {TEAMS[other].name}</button>;
}
function Top() {
  const score = useStore(s => s.score), clock = useStore(s => s.clock), limit = useStore(s => s.limit), over = useStore(s => s.over), team = useTeam();
  const side = i => <div className={'side t' + i + (team === i ? ' mine' : '')}><span>{TEAMS[i].name}</span><b>{score[i]}</b></div>;
  return <div className="top">{side(0)}<div className={'clock' + (clock <= 10 || over ? ' hot' : '')}><b>{mmss(clock)}</b><span>{over ? 'Overtime' : limit ? `First to ${limit}` : 'Deathmatch'}</span></div>{side(1)}</div>;
}
function Feed() {
  const feed = useStore(s => s.feed), icons = useStore(s => s.icons);
  return <ol className="feed">{feed.map(f => <li key={f.key} className={f.mine ? 'mine' : ''}>{!f.self && <b className={'c' + f.kt}>{f.k}</b>}{icons && <img src={icons[f.w]} alt={WEAPONS[f.w]?.name || 'Grenade'} />}{f.head && <i title="Headshot">HS</i>}<b className={'c' + f.vt}>{f.v}</b></li>)}</ol>;
}
function Vitals() {
  const hp = useStore(s => s.hp), protect = useStore(s => s.protect), last = useRef(hp), healing = hp > last.current && hp < 100, spot = useSpot('vitals');
  useEffect(() => { last.current = hp; }, [hp]);
  const state = hp > 60 ? 'good' : hp > 30 ? 'mid' : 'low';
  return (
    <div className={`vitals ${state}${healing ? ' healing' : ''}`} style={spot}>
      <div className="hp"><FaHeart aria-hidden="true" /><b>{hp}</b>{protect && <span><FaShieldHalved aria-hidden="true" /> Protected</span>}</div>
      <div className="bar" role="meter" aria-label="Health" aria-valuenow={hp} aria-valuemin={0} aria-valuemax={100}><u style={{ width: hp + '%' }} /><i style={{ width: hp + '%' }} /></div>
    </div>
  );
}
function Ammo() {
  const w = useStore(s => s.w), mag = useStore(s => s.mag), res = useStore(s => s.res), nades = useStore(s => s.nades), rel = useStore(s => s.reloading), icons = useStore(s => s.icons), W = WEAPONS[w], spot = useSpot('ammo'), endless = useStore(s => s.lobby?.opt.ammo || 0);
  return (
    <div className="ammo" style={spot}>
      <ul key={w}>{WEAPONS.map((x, i) => <li key={x.id} className={i === w ? 'on' : ''}><kbd>{i + 1}</kbd>{icons && <img src={icons[i]} alt={x.name} />}</li>)}</ul>
      <div className="held">{icons && <img src={icons[w]} alt="" />}<span className={nades ? 'nade' : 'nade none'}>{icons && <img src={icons[GRENADE]} alt="Grenades" />}<b>{nades}</b><kbd>G</kbd></span></div>
      <div className={'count' + (endless < 2 && mag <= W.mag * 0.25 ? ' low' : '')}>{endless > 1 ? <b aria-label="Endless bullets">∞</b> : <><b>{mag}</b><span>{endless ? '∞' : res}</span></>}</div>
      <p>{W.name}</p><div className="reload">{rel > 0 && <i key={w + '-' + rel + '-' + mag} style={{ animationDuration: rel + 's' }} />}</div>
    </div>
  );
}
function Dead() {
  const d = useStore(s => s.dead), [left, setLeft] = useState(RULES.respawn);
  useEffect(() => { if (!d) return; const f = () => setLeft(Math.max(0, RULES.respawn - (performance.now() - d.at) / 1000)); f(); const t = setInterval(f, 100); return () => clearInterval(t); }, [d]);
  if (!d) return null;
  return <div className="dead"><p>{d.by ? <>Taken out by <b className={'c' + d.team}>{d.by}</b></> : 'You blew yourself up'}</p>{d.by && WEAPONS[d.w] && <img src={gunPicture(d.w, d.sk)} alt="" />}{d.by && <small>{WEAPONS[d.w]?.name || 'Grenade'}{d.head ? ', headshot' : ''}. They have {d.hp} health left.</small>}<div className="respawn"><i style={{ width: (1 - left / RULES.respawn) * 100 + '%' }} /></div><small>Back in {Math.ceil(left)}</small></div>;
}
function Pause({ game }) {
  const [tab, setTab] = useState('set'), code = useStore(s => s.lobby?.code), hostMe = useStore(s => s.lobby?.host === s.me), touch = useStore(s => s.touch), toast = useStore(s => s.toast), solo = useStore(s => s.solo);
  return (
    <div className="pause"><div className="panel">
      <button className="btn main" autoFocus onClick={() => game.lock()}>{touch ? 'Resume' : 'Click to play'}</button>
      <button className="btn" onClick={() => set({ guns: true })}><FaGun aria-hidden="true" /> Guns and skins</button><SwitchTeam />{toast && <p className="wait" role="status">{toast.text}</p>}
      <button className="btn leave" onClick={() => game.leave()}><FaRightFromBracket aria-hidden="true" /> Leave match</button>{hostMe && !solo && <p className="note">If you leave, someone else becomes host.</p>}
      {!solo && <><People /><Invite code={code || ''} /></>}
      <nav>{[['set', 'Settings'], ['keys', 'Controls']].map(([k, l]) => <button key={k} aria-expanded={tab === k} onClick={() => setTab(k)}>{l}</button>)}</nav>
      {tab === 'set' ? <Settings game={game} /> : <Controls />}
    </div></div>
  );
}
export default function Hud({ game }) {
  const banner = useStore(s => s.banner), toast = useStore(s => s.toast), count = useStore(s => s.count), scoped = useStore(s => s.scoped), scores = useStore(s => s.showScores), locked = useStore(s => s.locked), chatOpen = useStore(s => s.chatOpen), dead = useStore(s => s.dead), show = useStore(s => s.settings.fps), fps = useStore(s => s.fps), ping = useStore(s => s.ping), touch = useStore(s => s.touch), guns = useStore(s => s.guns), team = useTeam();
  const reg = k => el => { game.ui[k] = el; };
  return (
    <div className={'hud' + (touch ? ' mobile' : '') + (guns ? ' hushed' : '')}>
      <div className="hurt" ref={reg('hurt')} />{scoped && <Scope reg={reg} />}
      <Cross reg={reg('cross')} />
      <div className="hitmark" ref={reg('hit')}><i /><i /><i /><i /></div>
      <div className="numbers" ref={reg('numbers')} /><div className="dmg" ref={reg('dmg')} />
      <Top /><Feed /><Talkers />{!dead && <><Vitals /><Ammo /></>}<Dead />
      {banner && !dead && <div className="banner" key={banner.key}><b>{banner.title}</b><span>{banner.sub}</span></div>}
      {toast && (locked || chatOpen) && <div className="toast" key={toast.key}>{toast.text}</div>}
      {count > 0 && <div className="countdown"><p>You are <b className={'c' + team}>{TEAMS[team].name}</b></p><strong key={count}>{count}</strong></div>}
      {scores && <div className="board"><Scores /></div>}
      {show && <div className="perf">{fps} FPS&ensp;{ping} ms</div>}
      {touch && locked && <Touch game={game} />}
      <Chat />{!locked && !chatOpen && !guns && <Pause game={game} />}
      {touch && <div className="rotate"><b>Turn your phone sideways</b><p>If the screen does not turn, switch off rotation lock.</p></div>}
    </div>
  );
}
