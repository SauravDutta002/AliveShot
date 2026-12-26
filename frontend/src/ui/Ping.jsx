import { useStore } from '../store.js';

/** How quickly the game server answers. Green is good, red will feel slow. */
export default function Ping() {
  const ping = useStore(s => s.ping), conn = useStore(s => s.conn);
  if (conn !== 'open') return <span className="ping wait"><i />{conn === 'waking' ? 'Server is waking up' : 'Connecting'}</span>;
  const how = !ping ? ['wait', 'Measuring'] : ping < 100 ? ['good', 'good'] : ping < 200 ? ['mid', 'okay'] : ['bad', 'slow'];
  return <span className={'ping ' + how[0]} title={ping ? `Ping ${ping} ms: ${how[1]}` : ''}><i />{ping ? <>Ping <b>{ping} ms</b></> : 'Measuring'}</span>;
}
