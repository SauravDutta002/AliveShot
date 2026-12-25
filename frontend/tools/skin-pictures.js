// Makes the small pictures of every gun in every skin that the Guns screen shows (public/skins). Run it again after changing a gun or a skin:
// npm run dev, open the game, then in the browser console:  (await import('/tools/skin-pictures.js')).default(game)
// It returns [{ name, data }]; without a second argument it also downloads the files, to be moved into public/skins.
import { SKINS, WEAPONS } from '/src/shared/config.js';
import { wear, skinTime } from '/src/game/skins.js';
import { lowGuns } from '/src/game/character.js';

export default async function pictures(game, quiet) {
  const out = [], W = 440, H = 208, s = game.stand ??= game.makeStand(), R = game.r, frame = game.frame; cancelAnimationFrame(game.raf); game.frame = () => {}; R.setPixelRatio(1); R.setSize(W, H, false);
  for (let w = 0; w < WEAPONS.length; w++) {
    game.showGun(w); const gun = s.gun, box = lowGuns()[w].box, made = SKINS.map((_, k) => game.shop.get(w, k, box, 1024)); await game.shop.finish();
    SKINS.forEach((k, i) => {
      wear(gun.mat.skin, made[i]); skinTime.value = 1.1; const c = s.cam, look = game.world.look, half = Math.tan(7.5 * Math.PI / 180), d = Math.max(s.size[0] * 0.545 / (half * W / H), s.size[1] * 0.68 / half) * 1.02; s.scene.environment = look.env; s.scene.environmentIntensity = look.envIntensity * 0.95; s.hold.rotation.set(0, -0.32, 0); c.clearViewOffset(); c.fov = 15; c.aspect = W / H; c.position.set(-d, d * 0.13, 0); c.lookAt(0, 0, 0); c.updateProjectionMatrix();
      for (let n = 0; n < 2; n++) R.render(s.scene, c); out.push({ name: `${WEAPONS[w].id}-${k.id}.webp`, data: R.domElement.toDataURL('image/webp', 0.86) });
    });
  }
  game.showGun(); game.dress(); game.resize(); game.frame = frame; game.raf = requestAnimationFrame(frame);
  if (!quiet) for (const f of out) { const a = document.createElement('a'); a.href = f.data; a.download = f.name; a.click(); await new Promise(r => setTimeout(r, 120)); }
  return out;
}
