import { useStore, set, get, DEFAULT_SETTINGS } from '../store.js';
import { FaVolumeHigh, FaVolumeXmark } from 'react-icons/fa6';

export default function MusicButton() {
  const on = useStore(s => s.settings.music > 0);
  return <button className="music" aria-pressed={on} onClick={() => set({ settings: { ...get().settings, music: on ? 0 : DEFAULT_SETTINGS.music } })}>{on ? <FaVolumeHigh aria-hidden="true" /> : <FaVolumeXmark aria-hidden="true" />} {on ? 'Music on' : 'Music off'}</button>;
}
