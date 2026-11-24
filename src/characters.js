import Phaser from 'phaser';
// えらべるキャラ（見た目の耳などと、キャラごとに違うスキル）
// skill はスキルの種類（MainScene の trySkill で使い分ける）。cooldown はミリ秒
// attack は通常こうげき（Z / U / 「ビーム」ボタン）の種類。MainScene の beamOptions / createBeam で使い分ける
//   laser: まっすぐ速いレーザー（いままでのビーム） / twin: 2 発ずつ V 字に飛ぶ光の玉
//   boomerang: 敵をつらぬいて戻ってくる回転ノコ / ice: 当たった敵を凍らせる氷の玉
// interval は押しっぱなしの連射間隔の倍率（1 = 0.15 秒）
export const CHARACTERS = [
  {
    id: 'cat', name: 'ねこ', skill: 'meteor', skillName: 'にゃんこ流星群', cooldown: 6000,
    desc: '近くの敵に流れ星', key: '1',
    attack: 'laser', attackName: 'ねこレーザー', attackDesc: 'まっすぐ速いレーザー', interval: 1,
  },
  {
    id: 'rabbit', name: 'うさぎ', labelY: -46, skill: 'hop', skillName: 'ぴょんぴょんドスン', cooldown: 5000,
    desc: 'ジャンプして衝撃波', key: '2',
    attack: 'twin', attackName: 'ぴょこぴょこ2連弾', attackDesc: '光の玉を 2 発 V 字に', interval: 1.4,
  },
  {
    id: 'dog', name: 'いぬ', skill: 'dash', skillName: 'わんわん突進', cooldown: 4000,
    desc: '前へ突進して体当たり', key: '3',
    attack: 'boomerang', attackName: 'ほねブーメラン', attackDesc: 'つらぬいて戻ってくる', interval: 2.4,
  },
  {
    id: 'penguin', name: 'ペンギン', skill: 'blizzard', skillName: 'ペンギンブリザード', cooldown: 8000,
    desc: 'まわりを凍らせる', key: '4',
    attack: 'ice', attackName: 'こおりのつぶて', attackDesc: '当たった敵が凍る', interval: 1.3,
  },
];

export const CHARACTER_IDS = CHARACTERS.map((c) => c.id);

export function getCharacter(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

const OUTLINE = 0x1d1d33;

// キャラごとの耳（体と同じ色で塗る部分は colored に入れる）
function buildEars(scene, charId, color) {
  const add = scene.add;
  if (charId === 'rabbit') {
    // ながい うさみみ
    const earL = add.ellipse(-8, -26, 10, 26, color).setStrokeStyle(2, OUTLINE).setAngle(-12);
    const earR = add.ellipse(8, -26, 10, 26, color).setStrokeStyle(2, OUTLINE).setAngle(12);
    const inL = add.ellipse(-8, -25, 4, 17, 0xff9ebb).setAngle(-12);
    const inR = add.ellipse(8, -25, 4, 17, 0xff9ebb).setAngle(12);
    return { back: [earL, earR, inL, inR], front: [], colored: [earL, earR] };
  }
  if (charId === 'dog') {
    // たれみみ（体の横に垂れる）+ 黒いお鼻
    const earL = add.ellipse(-17, -2, 11, 22, color).setStrokeStyle(2, OUTLINE).setAngle(22);
    const earR = add.ellipse(17, -2, 11, 22, color).setStrokeStyle(2, OUTLINE).setAngle(-22);
    const inL = add.ellipse(-17, 0, 5, 13, 0x000000, 0.18).setAngle(22);
    const inR = add.ellipse(17, 0, 5, 13, 0x000000, 0.18).setAngle(-22);
    return { back: [], front: [earL, earR, inL, inR], colored: [earL, earR] };
  }
  if (charId === 'penguin') {
    // 体の横のパタパタする つばさ + 白いおなか
    const wingL = add.ellipse(-19, 5, 8, 18, color).setStrokeStyle(2, OUTLINE).setAngle(20);
    const wingR = add.ellipse(19, 5, 8, 18, color).setStrokeStyle(2, OUTLINE).setAngle(-20);
    const belly = add.ellipse(0, 5, 24, 22, 0xffffff, 0.9);
    return { back: [wingL, wingR], front: [belly], colored: [wingL, wingR], wings: [wingL, wingR] };
  }
  // ねこみみ（いままでのキャラ）
  const earL = add.triangle(-10, -12, -7, 6, 7, 6, -3, -8, color).setStrokeStyle(2, OUTLINE);
  const earR = add.triangle(10, -12, -7, 6, 7, 6, 3, -8, color).setStrokeStyle(2, OUTLINE);
  const earInL = add.triangle(-10, -11, -3, 4, 3, 4, -1.5, -3, 0xff9ebb);
  const earInR = add.triangle(10, -11, -3, 4, 3, 4, 1.5, -3, 0xff9ebb);
  return { back: [earL, earR, earInL, earInR], front: [], colored: [earL, earR] };
}

// 可愛いキャラの見た目を作る（耳・まるい体・キラキラの目・ほっぺ・にっこり口）
// TitleScene のキャラ選択と MainScene のプレイヤーで共通
export function buildCuteCharacter(scene, x, y, color, charId = 'cat') {
  const outline = OUTLINE;
  const c = scene.add.container(x, y).setDepth(10);

  // 足元の影
  const shadow = scene.add.ellipse(0, 19, 30, 8, 0x000000, 0.25);
  const ears = buildEars(scene, charId, color);
  // まるい体
  const body = scene.add.circle(0, 0, 18, color).setStrokeStyle(2, outline);
  // 体のツヤ
  const shine = scene.add.ellipse(-8, -9, 8, 5, 0xffffff, 0.55).setAngle(-30);

  // 顔（目・ほっぺ・口）はまとめて動かせるように別コンテナに
  const face = scene.add.container(0, 2);
  const eyeL = scene.add.ellipse(-7, -2, 6, 8, outline);
  const eyeR = scene.add.ellipse(7, -2, 6, 8, outline);
  const hiL = scene.add.circle(-6, -4, 1.6, 0xffffff);
  const hiR = scene.add.circle(8, -4, 1.6, 0xffffff);
  const cheekL = scene.add.ellipse(-12, 5, 7, 4, 0xff6f91, 0.7);
  const cheekR = scene.add.ellipse(12, 5, 7, 4, 0xff6f91, 0.7);
  const mouth = scene.add.graphics();
  mouth.lineStyle(2, outline, 1);
  mouth.beginPath();
  mouth.arc(-2, 4, 2, 0, Math.PI, false);
  mouth.strokePath();
  mouth.beginPath();
  mouth.arc(2, 4, 2, 0, Math.PI, false);
  mouth.strokePath();
  const extras = [];
  if (charId === 'dog') {
    extras.push(scene.add.ellipse(0, 2, 6, 4, outline)); // お鼻
  } else if (charId === 'penguin') {
    extras.push(scene.add.triangle(0, 3, -4, 0, 4, 0, 0, 5, 0xffa31a).setStrokeStyle(1, outline)); // くちばし
  } else if (charId === 'rabbit') {
    extras.push(scene.add.ellipse(0, 1.5, 3, 2.4, 0xff6f91)); // ピンクのお鼻
  }
  // 敵に触れている間の痛そうな顔（ぎゅっとつぶった ＞＜ の目・への字の口・汗）。ふだんは非表示
  const hurt = scene.add.graphics();
  hurt.lineStyle(2.2, outline, 1);
  hurt.beginPath();
  hurt.moveTo(-10, -5); hurt.lineTo(-5, -2); hurt.lineTo(-10, 1);
  hurt.moveTo(10, -5); hurt.lineTo(5, -2); hurt.lineTo(10, 1);
  hurt.strokePath();
  hurt.fillStyle(outline, 1);
  hurt.fillEllipse(0, 6, 7, 5);
  hurt.fillStyle(0xff6f91, 1);
  hurt.fillEllipse(0, 7.5, 4, 2);
  const sweat = scene.add.graphics();
  sweat.fillStyle(0x7fd8ff, 0.95);
  sweat.fillCircle(15, -10, 3);
  sweat.fillTriangle(12.4, -11.5, 17.6, -11.5, 15, -17);
  const hurtFace = scene.add.container(0, 0, [hurt, sweat]).setVisible(false);
  face.add([cheekL, cheekR, eyeL, eyeR, hiL, hiR, mouth, ...extras, hurtFace]);

  c.add([shadow, ...ears.back, body, ...ears.front, shine, face]);

  const cute = {
    container: c, body, ears: ears.colored, wings: ears.wings || null, face, eyes: [eyeL, eyeR], highlights: [hiL, hiR],
    mouth, cheeks: [cheekL, cheekR], hurtFace, sweat, hurt: false, charId,
  };

  // ときどきまばたき
  const blink = scene.time.addEvent({
    delay: 2600,
    loop: true,
    callback: () => {
      if (!c.active) { blink.remove(); return; }
      cute.eyes.forEach((e) => { e.scaleY = 0.15; });
      cute.highlights.forEach((h) => h.setVisible(false));
      scene.time.delayedCall(120, () => {
        cute.eyes.forEach((e) => { e.scaleY = 1; });
        cute.highlights.forEach((h) => h.setVisible(true));
      });
    },
  });
  return cute;
}

// キャラをドット絵風にする（WebGL のときだけ。2 px のドットに丸める = pixelfx のエフェクトと同じ粒の大きさ）
// Canvas 描画のブラウザでは何もしない（今までどおりなめらかな見た目）
export function pixelateCharacter(cute) {
  const c = cute.container;
  if (c.postFX && c.scene.game.renderer.type === Phaser.WEBGL) c.postFX.addPixelate(0);
  return cute;
}
