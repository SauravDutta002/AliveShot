import { FaRightFromBracket } from 'react-icons/fa6';
import { useStore } from '../store.js';
import { net } from '../net.js';
import { TEAMS } from '../shared/config.js';
import { Scores, Chat, SwitchTeam } from './Hud.jsx';
import { emptySide } from './Lobby.jsx';
import { MapPicker } from './maps.jsx';
import { MicButton } from './Voice.jsx';

export default function End({ game }) {
  const end = useStore(s => s.end), lobby = useStore(s => s.lobby), me = useStore(s => s.me), solo = useStore(s => s.solo);
  if (!end) return null;
  const mine = end.mine, empty = emptySide(lobby), host = lobby?.host === me, mvp = lobby?.players.find(p => p.id === end.mvp), ms = end.stats.find(s => s[0] === end.mvp);
  return (
    <main className={'end ' + (end.win < 0 ? 'draw' : 'w' + end.win)}>
      <h1>{end.win < 0 ? 'DRAW' : end.win === mine ? 'VICTORY' : 'DEFEAT'}</h1>
      <p className="lead">{end.win < 0 ? `Level at ${end.score[0]} each.` : <><b className={'c' + end.win}>{TEAMS[end.win].name}</b> wins {Math.max(...end.score)} to {Math.min(...end.score)}.</>}{mvp && <> Top player: <b className={'c' + mvp.team}>{mvp.name}</b> with {ms[1]} kills.</>}</p>
      <Scores />
      <div className="acts">{host ? <><button className="btn main" disabled={empty} onClick={() => net.send({ t: 'start' })}>Play again</button><button className="btn" onClick={() => net.send({ t: 'tolobby' })}>Back to lobby</button></> : <p className="wait">Waiting for the host to start the next match.</p>}<SwitchTeam />{!solo && <MicButton />}<button className="btn leave" onClick={() => game.leave()}><FaRightFromBracket aria-hidden="true" /> {solo ? 'Back to menu' : 'Leave room'}</button></div>
      {host && <MapPicker name="Next map" value={lobby.opt.map} onPick={v => net.send({ t: 'opt', k: 'map', v })} />}
      {host && empty && <p className="wait">Each team needs at least one player before you can play again.</p>}
      {!solo && <Chat inline />}
    </main>
  );
}
