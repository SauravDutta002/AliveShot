import { useEffect, useRef, useState } from 'react';
import { useStore, set, get } from './store.js';
import { net } from './net.js';
import { hello, refreshAccount } from './account.js';
import { music } from './game/music.js';
import MusicButton from './ui/MusicButton.jsx';
import Admin from './ui/Admin.jsx';
import TouchEditor from './ui/TouchEditor.jsx';
import Menu from './ui/Menu.jsx';
import Backdrop from './ui/Backdrop.jsx';
import Prime from './ui/Prime.jsx';
import Lobby from './ui/Lobby.jsx';
import Hud from './ui/Hud.jsx';
import End from './ui/End.jsx';
import Guns from './ui/Guns.jsx';

const DEBUG = import.meta.env.DEV || location.hash === '#debug';
export default function App() {
  const canvas = useRef(null), [game, setGame] = useState(null), [fail, setFail] = useState('');
  const phase = useStore(s => s.phase), admin = useStore(s => s.admin && s.user?.admin), editing = useStore(s => s.editing), guns = useStore(s => s.guns);
  const loud = useStore(s => s.settings.music * s.settings.vol), calm = phase === 'menu' || phase === 'lobby';
  useEffect(() => { if (game) music.level(calm ? loud : 0); }, [game, calm, loud]);
  useEffect(() => { if (phase === 'menu' || phase === 'end') { const t = setTimeout(refreshAccount, 1500); return () => clearTimeout(t); } }, [phase]);

  useEffect(() => {
    let g, dead = false;
    net.opened = () => { net.send(hello()); refreshAccount(); };
    net.connect();
    (async () => {
      // stencils on the containers use the web font, so wait for it (but not forever)
      await Promise.race([Promise.all(['900 40px "Saira Condensed"', '700 20px "Saira Condensed"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
      if (dead) return;
      try {
        const { Game } = await import('./game/Game.js');
        if (dead) return;
        g = new Game(canvas.current); setGame(g);
        if (DEBUG) Object.assign(window, { game: g, net, music, setStore: set, getStore: get });
      } catch (e) { console.error(e); setFail('This browser could not start WebGL 2. Turn on hardware acceleration, or try an up-to-date Chrome, Edge or Firefox.'); }
    })();
    return () => { dead = true; g?.dispose(); };
  }, []);

  return (
    <>
      <canvas ref={canvas} className="stage" />
      <Backdrop ready={!!game} />
      {game && calm && <Prime />}
      {phase === 'menu' && !admin && !guns && <Menu game={game} fail={fail} />}
      {game && phase === 'lobby' && !guns && <Lobby game={game} />}
      {game && phase === 'play' && <Hud game={game} />}
      {game && phase === 'end' && <End game={game} />}
      {admin && phase === 'menu' && <Admin />}
      {game && phase === 'lobby' && !guns && <MusicButton />}
      {game && guns && phase !== 'end' && <Guns game={game} />}
      {editing && <TouchEditor />}
    </>
  );
}
