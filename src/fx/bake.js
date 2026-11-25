import { createFrame, clearFrame, createFx, composite } from 'pixelfx';

// pixelfx のループするエフェクト（クリーチャーなど）を、起動時に 1 回だけ Phaser のスプライトシートに焼き込む。
//
//   bakeLoop(this, 'enemy-ghost', ghost, { fps: 12 });   // テクスチャとアニメ 'enemy-ghost' ができる
//   this.add.sprite(x, y, 'enemy-ghost').play('enemy-ghost');
//
// - 毎フレーム描き直すより軽いので、たくさん出てくる敵に使う（エフェクトの見た目はそのまま）
// - 1 コマの大きさはエフェクトの size、スプライトの原点は opts.origin（0〜1）か、エフェクトの origin
// - 同じ key がすでにあれば何もしない（シーンのやり直しでも 1 回だけ）
export function bakeLoop(scene, key, mod, { fps = 12, options = {}, origin = null } = {}) {
  const meta = mod.meta;
  const [w, h] = meta.size;
  const [ox, oy] = meta.origin ?? [w / 2, h / 2];
  const count = Math.max(1, Math.round((meta.duration ?? 1) * fps));
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w * count, h);
    const ctx = tex.getContext();
    const frame = createFrame(w, h);
    const img = ctx.createImageData(w, h);
    const fx = createFx(mod, { ...options, x: ox, y: oy });
    // 粒子をシミュレーションするエフェクトは 1 周ぶん先に回して、粒子がそろった状態から焼く
    if (mod.create) {
      for (let i = 0; i < count; i += 1) fx.update(1 / fps);
    }
    for (let i = 0; i < count; i += 1) {
      clearFrame(frame);
      fx.draw(frame, 'back');
      fx.draw(frame, 'front');
      composite(frame, img.data, null);
      ctx.putImageData(img, i * w, 0);
      tex.add(i, 0, i * w, 0, w, h);
      fx.update(1 / fps);
    }
    tex.refresh();
    tex.setFilter(1); // NEAREST（ドット絵をくっきり）
  }
  if (!scene.anims.exists(key)) {
    scene.anims.create({
      key,
      frames: Array.from({ length: count }, (_, i) => ({ key, frame: i })),
      frameRate: fps,
      repeat: -1,
    });
  }
  return { key, w, h, originX: origin ? origin[0] : ox / w, originY: origin ? origin[1] : oy / h };
}
