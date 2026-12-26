import { useEffect, useRef, useState } from 'react';
import { useStore, set } from '../store.js';
import { signIn, signOut, api } from '../account.js';

let script = null;
const loadGoogle = () => (script ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = () => { script = null; no(); }; document.head.append(s); }));

function GoogleButton({ clientId, onError }) {
  const box = useRef(null);
  useEffect(() => {
    let live = true;
    loadGoogle().then(() => {
      if (!live || !box.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: r => signIn('google', { credential: r.credential }).catch(e => onError(e.message)) });
      window.google.accounts.id.renderButton(box.current, { theme: 'filled_black', size: 'large', width: Math.min(340, box.current.clientWidth || 320), text: 'continue_with' });
    }).catch(() => live && onError('Google login could not load. Use a username instead.'));
    return () => { live = false; };
  }, [clientId, onError]);
  return <div className="google" ref={box} />;
}
export default function Account() {
  const user = useStore(s => s.user), config = useStore(s => s.config);
  const [make, setMake] = useState(false), [username, setU] = useState(''), [password, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const others = async () => { setErr(''); setBusy(true); try { await api('logout-others', {}); setMsg('Every other device is logged out.'); } catch (x) { setErr(x.message); } setBusy(false); };
  if (user) {
    const kd = user.deaths ? (user.kills / user.deaths).toFixed(2) : user.kills;
    return (
      <div className="account"><p>Logged in as <b>{user.name}</b></p>
        <dl className="mine">{[['Kills', user.kills], ['Kills per death', kd], ['Matches', user.matches], ['Wins', user.wins]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p>Only matches in rooms count, not the ones against bots.</p>
        {user.admin && <button className="btn main" onClick={() => set({ admin: true })}>Open admin panel</button>}
        <button className="btn" onClick={signOut}>Log out</button><button className="btn quiet" disabled={busy} onClick={others}>Log out my other devices</button>{(err || msg) && <p className={'status' + (err ? ' bad' : '')} role="status">{err || msg}</p>}</div>
    );
  }
  if (!config?.accounts) return <p>{config ? 'Accounts are not available right now. You can still play as a guest.' : 'Connecting to the server…'}</p>;
  const go = async e => { e.preventDefault(); setErr(''); setBusy(true); try { await signIn(make ? 'register' : 'login', { username: username.trim(), password }); } catch (x) { setErr(x.message); } setBusy(false); };
  return (
    <div className="account">
      <p>An account saves your kills, wins and matches in rooms. You can also play without one.</p>
      {config.google && <GoogleButton clientId={config.google} onError={setErr} />}
      <form onSubmit={go}>
        <label className="field"><span>Username</span><input value={username} maxLength={14} autoComplete="username" autoCapitalize="none" spellCheck="false" required onChange={e => setU(e.target.value)} /></label>
        <label className="field"><span>Password</span><input type="password" value={password} minLength={make ? 8 : undefined} maxLength={100} autoComplete={make ? 'new-password' : 'current-password'} required onChange={e => setP(e.target.value)} /></label>
        {make && <small>At least 8 characters. There is no password reset, so keep it safe.</small>}
        {err && <p className="status bad" role="alert">{err}</p>}
        <button className="btn main" disabled={busy}>{busy ? 'One moment…' : make ? 'Create account' : 'Log in'}</button>
      </form>
      <button className="link" onClick={() => { setMake(!make); setErr(''); }}>{make ? 'I already have an account' : 'New here? Create an account'}</button>
    </div>
  );
}
