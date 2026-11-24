import Phaser from 'phaser';
import { createFrame, clearFrame, createFx, composite } from 'pixelfx';

// pixelfx のループするエフェクト（critters など）を、起動時に 1 回だけスプライトシートに焼いて
// Phaser のアニメーションとして使えるようにする。
//
//   const key = bakeLoop(scene, 'enemy-ghost', ghost, { palette: [...] });
//   this.add.sprite(x, y, key).setScale(PIXEL_SCALE).play(key);
//
// - 毎フレーム pixelfx で描くより軽いので、敵のように数が多いものに使う
// - 光（light）は色 + 透明度としてシートに焼き込まれる
// - 原点（足元など）は sprite の origin に合わせてある（setOrigin 済みの値を返り値の origin で受け取れる）
// - テクスチャはゲーム全体で共有（シーンをやり直しても作り直さない）
export function bakeLoop(scene, key, mod, opts = {}, { fps = 15 } = {}) {
  const meta = mod.meta;
  const [w, h] = meta.size;
  const origin = { x: meta.origin[0] / w, y: meta.origin[1] / h };
  if (scene.textures.exists(key)) {
    ensureAnim(scene, key, fps);
    return { key, origin };
  }
  const count = Math.max(1, Math.round(meta.duration * fps));
  const frame = createFrame(w, h);
  const fx = createFx(mod, { ...opts, x: meta.origin[0], y: meta.origin[1] });
  const tex = scene.textures.createCanvas(key, w * count, h);
  const ctx = tex.getContext();
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < count; i += 1) {
    if (i > 0) fx.update(1 / fps);
    clearFrame(frame);
    fx.draw(frame, 'back');
    fx.draw(frame, 'front');
    img.data.fill(0);
    composite(frame, img.data, null);
    ctx.putImageData(img, i * w, 0);
    tex.add(i, 0, i * w, 0, w, h);
  }
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  ensureAnim(scene, key, fps);
  return { key, origin };
}

function ensureAnim(scene, key, fps) {
  if (scene.anims.exists(key)) return;
  const frames = scene.textures.get(key).getFrameNames()
    .filter((n) => n !== '__BASE')
    .map((n) => Number(n))
    .sort((a, b) => a - b)
    .map((n) => ({ key, frame: n }));
  scene.anims.create({ key, frames, frameRate: fps, repeat: -1 });
}
