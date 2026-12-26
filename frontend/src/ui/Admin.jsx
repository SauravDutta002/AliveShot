import { useEffect, useState } from 'react';
import { set } from '../store.js';
import { api } from '../account.js';
import { TEAMS } from '../shared/config.js';

const n = v => Number(v).toLocaleString();
const dayName = d => new Date(d + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const hourName = t => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: new Date(t).getMinutes() ? '2-digit' : undefined });
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const span = s => (s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 90 ? 'Just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
const ratio = a => a.kills / Math.max(1, a.deaths);

/** One bar per day or hour. rows: { key, name, players, more: [[label, value]] } */
function Bars({ title, first, rows, every }) {
  const [on, setOn] = useState(null), top = Math.max(4, ...rows.map(d => d.players)), W = 560, H = 190, base = 160, step = W / rows.length, bw = Math.min(24, step - 6), d = rows[on];
  const bar = (x, h) => { const r = Math.min(4, h), y = base - h; return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${y + r}V${base}Z`; };
  const best = rows.reduce((a, b, i) => (b.players > rows[a].players ? i : a), 0), none = !rows[best].players;
  return (
    <figure className="days"><figcaption>{title}</figcaption>
      <div className="plot" onPointerLeave={() => setOn(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={none ? `${title}: nobody yet.` : `${title}. Highest was ${rows[best].players}, ${rows[best].name}.`}>
          <line x1="0" x2={W} y1={base - 130} y2={base - 130} className="grid" /><line x1="0" x2={W} y1={base} y2={base} className="axis" />
          <text x="0" y={base - 135}>{top}</text>
          {none && <text x={W / 2} y={base - 55} textAnchor="middle">Nobody has played in this time</text>}
          {rows.map((v, i) => { const x = i * step + (step - bw) / 2, h = v.players / top * 130; return <g key={v.key} className={on === i ? 'on' : ''}>
            {v.players > 0 && <path d={bar(x, h)} />}{v.players > 0 && i === best && h < 126 && <text x={x + bw / 2} y={base - h - 6} textAnchor="middle" className="val">{v.players}</text>}
            {i % every === 1 && <text x={x + bw / 2} y={base + 20} textAnchor="middle">{v.name}</text>}
            <rect x={i * step} y="0" width={step} height={H} fill="transparent" onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)} /></g>; })}
        </svg>
        {d && <div className="tip" style={{ left: `${Math.max(16, Math.min(84, (on + 0.5) / rows.length * 100))}%` }}><b>{d.name}</b><span>{n(d.players)} played</span>{d.more.map(([k, v]) => <span key={k}>{k}: {n(v)}</span>)}</div>}
      </div>
      <details><summary>Show as table</summary><table><thead><tr><th>{first}</th><th>Played</th>{rows[0].more.map(([k]) => <th key={k}>{k}</th>)}</tr></thead><tbody>{[...rows].reverse().map(v => <tr key={v.key}><td>{v.name}</td><td>{v.players}</td>{v.more.map(([k, x]) => <td key={k}>{x}</td>)}</tr>)}</tbody></table></details>
    </figure>
  );
}
function Room({ r }) {
  return (
    <article className="room">
      <header><h3>{r.code} <small>{r.map}</small></h3><span className={'state is-' + r.state}>{r.state === 'play' ? `Playing, ${mmss(r.left)} left` : r.state === 'end' ? 'Match finished' : 'In lobby'}</span></header>
      <div>{TEAMS.map((t, i) => { const list = r.players.filter(p => p.team === i).sort((a, b) => b.kills - a.kills); return (
        <section key={t.name} className={'t' + i}><h4>{t.name}{r.state !== 'lobby' && <b>{r.score[i]}</b>}</h4>
          <ul>{list.map((p, k) => <li key={k}><span>{p.name}{!p.account && <small> guest</small>}</span>{r.state !== 'lobby' && <small>{p.kills} kills</small>}<small>{p.ping ? p.ping + ' ms' : ''}</small></li>)}{!list.length && <li><small>No players</small></li>}</ul></section>); })}</div>
      {r.bots > 0 && <p>Practice match with {r.bots} bots</p>}
    </article>
  );
}
function Overview({ data }) {
  const today = data.days.at(-1), before = data.days.at(-2), { live } = data;
  return <>
    <section className="block"><h2>Rooms right now</h2>{live.rooms.length ? <div className="rooms">{live.rooms.map(r => <Room key={r.code} r={r} />)}</div> : <p>No rooms are open. They show up here as soon as someone starts one.</p>}</section>
    <div className="tiles">{[['Played today', today.players, `Yesterday: ${n(before.players)}`], ['Visitors today', today.visitors, `Yesterday: ${n(before.visitors)}`], ['Matches today', today.matches, `All time: ${n(data.totals.matches)}`], ['Most at once', data.peak.ever, `Today: ${n(data.peak.today)}`], ['Players so far', data.totals.players, 'Guests included'], ['Accounts', data.totals.accounts, `New today: ${n(data.totals.newAccounts)}`]].map(([k, v, s]) => <section key={k}><h2>{k}</h2><b>{n(v)}</b><p>{s}</p></section>)}</div>
    <div className="pair">
      <Bars title="Players per day, last 14 days" first="Day" every={3} rows={data.days.map(d => ({ key: d.day, name: dayName(d.day), players: d.players, more: [['Opened the game', d.visitors], ['Matches', d.matches]] }))} />
      <Bars title="Players per hour, last 24 hours" first="Hour" every={5} rows={data.hours.map(d => ({ key: d.hour, name: hourName(d.hour), players: d.players, more: [['Opened the game', d.visitors]] }))} />
    </div>
  </>;
}
const COLS = [['name', 'Name', a => a.name.toLowerCase()], ['via', 'Login', a => a.via], ['matches', 'Matches'], ['wins', 'Wins'], ['kills', 'Kills'], ['deaths', 'Deaths'], ['kd', 'K/D', ratio], ['seconds', 'Time played'], ['created', 'Joined', a => +new Date(a.created)], ['seen', 'Last seen', a => +new Date(a.seen)]];
function Accounts({ list, total }) {
  const [find, setFind] = useState(''), [by, setBy] = useState('seen'), [up, setUp] = useState(false);
  const val = COLS.find(c => c[0] === by)[2] || (a => a[by]), text = by === 'name' || by === 'via';
  const rows = list.filter(a => a.name.toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * (up ? 1 : -1); });
  if (!list.length) return <section className="block"><h2>Accounts</h2><p>No accounts yet. Guests are counted on the Overview tab but not listed here.</p></section>;
  return (
    <section className="block"><div className="find"><h2>{n(total)} {total === 1 ? 'account' : 'accounts'}</h2><input type="search" aria-label="Search accounts by name" placeholder="Search by name" value={find} onChange={e => setFind(e.target.value)} /></div>
      {total > list.length && <p>Showing the {n(list.length)} seen most recently.</p>}
      {rows.length ? <div className="scroll"><table><thead><tr>{COLS.map(([k, l]) => <th key={k} aria-sort={by === k ? (up ? 'ascending' : 'descending') : undefined}><button onClick={() => { if (by === k) setUp(!up); else { setBy(k); setUp(k === 'name' || k === 'via'); } }}>{l}<i aria-hidden="true">{by === k ? (up ? '▲' : '▼') : ''}</i></button></th>)}</tr></thead>
        <tbody>{rows.map(a => <tr key={a.name}><td><b>{a.name}</b></td><td>{a.via}</td><td>{n(a.matches)}</td><td>{n(a.wins)}</td><td>{n(a.kills)}</td><td>{n(a.deaths)}</td><td>{ratio(a).toFixed(2)}</td><td>{span(a.seconds)}</td><td>{new Date(a.created).toLocaleDateString()}</td><td>{ago(a.seen)}</td></tr>)}</tbody></table></div> : <p>No account matches “{find}”.</p>}
    </section>
  );
}
function Matches({ list }) {
  return (
    <section className="block"><h2>Latest matches</h2>
      {list.length ? <div className="scroll"><table><thead><tr><th>Ended</th><th>Room</th><th>Players</th><th>Bots</th><th>{TEAMS[0].name}</th><th>{TEAMS[1].name}</th><th>Winner</th><th>Length</th></tr></thead>
        <tbody>{list.map(m => { const w = m.ember === m.tide ? -1 : m.ember > m.tide ? 0 : 1; return <tr key={m.id}><td>{ago(m.ended)}</td><td>{m.code}</td><td>{m.humans}</td><td>{m.bots || 'None'}</td><td>{m.ember}</td><td>{m.tide}</td><td>{w < 0 ? 'Draw' : <b className={'c' + w}>{TEAMS[w].name}</b>}</td><td>{mmss(m.seconds)}</td></tr>; })}</tbody></table></div> : <p>No finished matches yet.</p>}
    </section>
  );
}
function Security({ list }) {
  return (
    <section className="block"><h2>Security</h2><p>Who opened this panel, who was refused, and where password guessing was stopped. Only part of each address is kept, for 90 days.</p>
      {list.length ? <div className="scroll"><table><thead><tr><th>When</th><th>What happened</th><th>Name</th><th>Address</th></tr></thead><tbody>{list.map(e => <tr key={e.id}><td>{ago(e.at)}</td><td>{e.event}</td><td>{e.who}</td><td>{e.address}</td></tr>)}</tbody></table></div> : <p>Nothing has happened yet.</p>}
    </section>
  );
}
export default function Admin() {
  const [data, setData] = useState(null), [err, setErr] = useState(''), [tab, setTab] = useState('over');
  useEffect(() => {
    let live = true, t; const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    const load = async () => { try { if (!document.hidden) { const v = await api('admin?tz=' + tz); if (live) { setData(v); setErr(''); } } } catch (e) { if (live) setErr(e.message); } if (live) t = setTimeout(load, 10000); };
    load(); const esc = e => e.key === 'Escape' && set({ admin: false }); addEventListener('keydown', esc); return () => { live = false; clearTimeout(t); removeEventListener('keydown', esc); };
  }, []);
  return (
    <main className="admin"><div>
      <header><h1>Admin</h1><button className="btn" onClick={() => set({ admin: false })}>Back to game</button></header>
      {err && <p className="status bad" role="alert">{err}{data && ' The numbers below may be out of date.'}</p>}{!data && !err && <p>Loading…</p>}
      {data && <>
        <div className={'now' + (data.live.playing ? ' busy' : '')}><b>{n(data.live.playing)}</b><div><h2>playing right now</h2><p>{n(data.live.online)} with the game open, {n(data.live.rooms.length)} {data.live.rooms.length === 1 ? 'room' : 'rooms'} open{data.live.solo > 0 && `, ${n(data.live.solo)} playing against bots`}. Counts include you. Updates every 10 seconds.</p></div></div>
        <nav>{[['over', 'Overview'], ['acc', 'Accounts'], ['match', 'Matches'], ['sec', 'Security']].map(([k, l]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{l}</button>)}</nav>
        {tab === 'over' ? <Overview data={data} /> : tab === 'acc' ? <Accounts list={data.accounts} total={data.totals.accounts} /> : tab === 'sec' ? <Security list={data.security || []} /> : <Matches list={data.matches} />}
      </>}
    </div></main>
  );
}
