import { FaMicrophone, FaMicrophoneSlash, FaVolumeHigh, FaVolumeXmark } from 'react-icons/fa6';
import { useStore } from '../store.js';
import { voice } from '../voice.js';

const SAY = { asking: 'Allow the microphone in your browser', blocked: 'Microphone is blocked. Allow it next to the web address, then try again', none: 'No microphone found. Voice also needs the https:// address' };
export function MicButton() {
  const mic = useStore(s => s.mic), on = mic === 'on';
  return <div className="mic"><button className={'btn' + (on ? ' live' : '')} aria-pressed={on} onClick={() => voice.toggle()}>{on ? <FaMicrophone aria-hidden="true" /> : <FaMicrophoneSlash aria-hidden="true" />} {on ? 'Microphone on' : 'Turn on microphone'}</button>{SAY[mic] && <p role="status">{SAY[mic]}</p>}</div>;
}
/** Small sign next to a name: talking, muted, or able to talk. Click to mute that player for yourself. */
export function Mouth({ p }) {
  const talking = useStore(s => !!s.talking[p.id]), muted = useStore(s => s.muted.includes(p.id)), me = useStore(s => s.me);
  if (p.bot || !p.v) return null; if (p.id === me) return p.v > 1 ? <FaMicrophone className="mouth" aria-label="Your microphone is on" /> : null;
  return <button className={'mouth' + (talking ? ' talks' : '')} aria-pressed={muted} aria-label={muted ? `Unmute ${p.name}` : `Mute ${p.name}`} title={muted ? 'Unmute' : 'Mute'} onClick={() => voice.mute(p.id)}>{muted ? <FaVolumeXmark /> : <FaVolumeHigh />}</button>;
}
/** During a match: who is talking, and whether you are. */
export function Talkers() {
  const talking = useStore(s => s.talking), lobby = useStore(s => s.lobby), mic = useStore(s => s.mic), held = useStore(s => s.held), touch = useStore(s => s.touch), others = lobby?.players.some(p => !p.bot && p.v && p.id !== undefined), l = lobby?.players.filter(p => talking[p.id]) || [], on = mic === 'on' || held;
  return <ul className="talkers">{l.map(p => <li key={p.id} className={'c' + p.team}><FaVolumeHigh aria-hidden="true" />{p.name}</li>)}{others && !touch && <li className={on ? 'own on' : 'own'}>{on ? <><FaMicrophone aria-hidden="true" />You can be heard</> : <><FaMicrophoneSlash aria-hidden="true" />M to talk</>}</li>}</ul>;
}
export function People() {
  const l = useStore(s => s.lobby)?.players.filter(p => !p.bot && p.v), me = useStore(s => s.me), rest = l?.filter(p => p.id !== me) || [];
  return <div className="people"><MicButton />{rest.length > 0 && <ul>{rest.map(p => <li key={p.id}><b className={'c' + p.team}>{p.name}</b><Mouth p={p} /></li>)}</ul>}</div>;
}
