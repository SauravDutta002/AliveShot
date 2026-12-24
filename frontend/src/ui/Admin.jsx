import { useEffect, useState } from 'react';
import { set } from '../store.js';
import { api } from '../account.js';
import { TEAMS } from '../shared/config.js';

const n = v => Number(v).toLocaleString();
const dayName = d => new Date(d + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 90 ? 'Just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };

function Days({ days }) {
  const [on, setOn] = useState(null), top = Math.max(4, ...days.map(d => d.players)), W = 700, H = 190, base = 160, step = W / days.length, bw = Math.min(24, step - 8), d = days[on];
  const bar = (x, h) => { const r = Math.min(4, h), y = base - h; return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${y + r}V${base}Z`; };
  const best = days.reduce((a, b, i) => (b.players > days[a].players ? i : a), 0);
  return (
    <figure className="days"><figcaption>Players per day, last 14 days</figcaption>
      <div className="plot" onPointerLeave={() => setOn(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Players per day. Highest was ${days[best].players} on ${dayName(days[best].day)}.`}>
          <line x1="0" x2={W} y1={base - 130} y2={base - 130} className="grid" /><line x1="0" x2={W} y1={base} y2={base} className="axis" />
          <text x="0" y={base - 135}>{top}</text>
          {days.map((v, i) => { const x = i * step + (step - bw) / 2, h = v.players / top * 130; return <g key={v.day} className={on === i ? 'on' : ''}>
            {v.players > 0 && <path d={bar(x, h)} />}{v.players > 0 && (i === best || i === days.length - 1) && h < 126 && <text x={x + bw / 2} y={base - h - 6} textAnchor="middle" className="val">{v.players}</text>}
            {i % 3 === 1 && <text x={x + bw / 2} y={base + 20} textAnchor="middle">{dayName(v.day)}</text>}
            <rect x={i * step} y="0" width={step} height={H} fill="transparent" onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)} /></g>; })}
        </svg>
        {d && <div className="tip" style={{ left: `${Math.max(12, Math.min(88, (on + 0.5) / days.length * 100))}%` }}><b>{dayName(d.day)}</b><span>{n(d.players)} played</span><span>{n(d.visitors)} opened the game</span><span>{n(d.matches)} matches</span></div>}
      </div>
      <details><summary>Show as table</summary><table><thead><tr><th>Day</th><th>Played</th><th>Opened the game</th><th>Matches</th></tr></thead><tbody>{[...days].reverse().map(v => <tr key={v.day}><td>{dayName(v.day)}</td><td>{v.players}</td><td>{v.visitors}</td><td>{v.matches}</td></tr>)}</tbody></table></details>
    </figure>
  );
}
export default function Admin() {
  const [data, setData] = useState(null), [err, setErr] = useState('');
  useEffect(() => {
    let live = true, t; const tz = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    const load = async () => { try { if (!document.hidden) { const v = await api('admin?tz=' + tz); if (live) { setData(v); setErr(''); } } } catch (e) { if (live) setErr(e.message); } if (live) t = setTimeout(load, 10000); };
    load(); const esc = e => e.key === 'Escape' && set({ admin: false }); addEventListener('keydown', esc); return () => { live = false; clearTimeout(t); removeEventListener('keydown', esc); };
  }, []);
  const today = data?.days.at(-1);
  return (
    <main className="admin"><div>
      <header><h1>Admin</h1><p>{data && !err ? 'Updates every 10 seconds. Counts include you.' : ''}</p><button className="btn" onClick={() => set({ admin: false })}>Back to game</button></header>
      {err && <p className="status bad" role="alert">{err}</p>}{!data && !err && <p>Loading…</p>}
      {data && <>
        <div className="tiles">{[['Playing now', data.live.playing, `Game open for ${n(data.live.online)}`], ['Played today', today.players, `${n(today.visitors)} opened the game`], ['Most at once', data.peak.ever, `${n(data.peak.today)} today`], ['Players so far', data.totals.players, `Accounts: ${n(data.totals.accounts)}`], ['Matches so far', data.totals.matches, `${n(today.matches)} today`]].map(([k, v, s]) => <section key={k}><h2>{k}</h2><b>{n(v)}</b><p>{s}</p></section>)}</div>
        <Days days={data.days} />
        <section className="block"><h2>Rooms right now</h2>
          {data.live.rooms.length ? <div className="scroll"><table><thead><tr><th>Room</th><th>Status</th><th>Players</th><th>Bots</th><th>Score</th></tr></thead><tbody>{data.live.rooms.map(r => <tr key={r.code}><td>{r.code}</td><td>{r.state === 'play' ? `Playing, ${Math.ceil(r.left / 60)} min left` : r.state === 'end' ? 'Match finished' : 'In lobby'}</td><td>{r.players.map(p => p.name + (p.account ? '' : ' (guest)')).join(', ')}</td><td>{r.bots}</td><td>{TEAMS[0].name} {r.score[0]}, {TEAMS[1].name} {r.score[1]}</td></tr>)}</tbody></table></div> : <p>No rooms are open.</p>}</section>
        <section className="block"><h2>Accounts, most recent first</h2>
          {data.accounts.length ? <div className="scroll"><table><thead><tr><th>Name</th><th>Login</th><th>Matches</th><th>Wins</th><th>Kills</th><th>Deaths</th><th>Time played</th><th>Joined</th><th>Last seen</th></tr></thead><tbody>{data.accounts.map(a => <tr key={a.name}><td>{a.name}</td><td>{a.via}</td><td>{n(a.matches)}</td><td>{n(a.wins)}</td><td>{n(a.kills)}</td><td>{n(a.deaths)}</td><td>{Math.round(a.seconds / 60)} min</td><td>{new Date(a.created).toLocaleDateString()}</td><td>{ago(a.seen)}</td></tr>)}</tbody></table></div> : <p>No accounts yet.</p>}</section>
      </>}
    </div></main>
  );
}
