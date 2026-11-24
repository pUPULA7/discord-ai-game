import Phaser from 'phaser';
import { CHARACTERS, buildCuteCharacter, pixelateCharacter } from '../characters.js';
import { PixelFxLayer } from '../fx/PixelFxLayer.js';
import * as shootingStars from 'pixelfx/fx/weather/shooting-stars';

export const GAME_TITLE = 'ppl.io';

// タイトル画面：ゲーム名「ppl.io」と START ボタン。押すと MainScene（カウントダウン → 開始）へ
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const { width, height } = this.scale;
    this.starting = false;

    // 背景：ドット絵の夜空（星・月・丘）+ pixelfx の流れ星（weather/shooting-stars）
    this.add.image(0, 0, this.ensureTitleBg()).setOrigin(0).setScale(2);
    this.pfx = new PixelFxLayer(this, { depth: 0 });
    this.pfx.play(shootingStars, width / 2, 300, {});
    this.clouds = [];

    // ゲーム名
    const title = this.add.text(width / 2, 78, GAME_TITLE, {
      fontFamily: 'sans-serif', fontSize: '76px', fontStyle: 'bold', color: '#ffe27a',
      stroke: '#ff4d88', strokeThickness: 10,
    }).setOrigin(0.5).setShadow(0, 6, '#120a2a', 0, true, true).setDepth(5);
    this.tweens.add({ targets: title, y: title.y - 10, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.createCharacterSelect();

    this.add.text(width / 2, 352, 'モードをえらんでね！', {
      fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0b1a', strokeThickness: 5,
    }).setOrigin(0.5);

    // モードのボタン（15 秒モード / 時間無制限モード / ローグライトモード）
    const makeButton = (y, label, sub, color, hover, onPress) => {
      const btn = this.add.rectangle(width / 2, y, 320, 54, color)
        .setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
      const text = this.add.text(width / 2, y - 8, label, {
        fontFamily: 'sans-serif', fontSize: '25px', fontStyle: 'bold', color: '#ffffff',
        stroke: '#33203a', strokeThickness: 5,
      }).setOrigin(0.5);
      const subText = this.add.text(width / 2, y + 16, sub, {
        fontFamily: 'sans-serif', fontSize: '13px', color: '#ffffff', stroke: '#33203a', strokeThickness: 3,
      }).setOrigin(0.5);
      this.tweens.add({ targets: [btn, text, subText], scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      btn.on('pointerover', () => btn.setFillStyle(hover));
      btn.on('pointerout', () => btn.setFillStyle(color));
      btn.on('pointerdown', onPress);
    };
    makeButton(394, 'START（15 秒）', '15 秒でどれだけ敵をたおせるか！', 0xff77a8, 0xff99c0,
      () => this.startGame(false));
    makeButton(456, '時間無制限', '時間切れなし・体力がなくなるまで遊べる', 0x3fae5a, 0x5cc977,
      () => this.startGame(true));
    makeButton(518, 'ローグライト', 'レベルアップでスキルをえらぶ・広いマップを冒険', 0x8a5cd6, 0xa47ce8,
      () => this.startGame(true, true));

    this.add.text(width / 2, height - 22, 'キャラ: 1P は ← → / 1〜4　2P は J L（クリックでも）　Enter: 15 秒　M: 時間無制限　G: ローグライト', {
      fontFamily: 'sans-serif', fontSize: '14px', color: '#ffffff', stroke: '#0b0b1a', strokeThickness: 4,
    }).setOrigin(0.5);

    this.input.keyboard.on('keydown-ENTER', () => this.startGame(false));
    this.input.keyboard.on('keydown-M', () => this.startGame(true));
    this.input.keyboard.on('keydown-G', () => this.startGame(true, true));
  }

  // タイトルの背景（400 × 300 のドット絵を 2 倍に拡大して表示）：夜空のグラデーション・星・月・丘のシルエット
  ensureTitleBg() {
    const key = 'title-bg';
    if (this.textures.exists(key)) return key;
    const w = 400;
    const h = 300;
    const tex = this.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();
    // 空：上は濃い紺、下は紫（4 px ごとの帯 + ディザで段々に）
    const top = [11, 11, 26];
    const bottom = [74, 44, 110];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const t = Math.min(1, y / 220 + (((x + y) & 1) ? 0.02 : -0.02));
        const k = Math.round(t * 10) / 10;
        ctx.fillStyle = `rgb(${top.map((c, i) => Math.round(c + (bottom[i] - c) * k)).join(',')})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // 星
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i += 1) {
      const sx = Math.floor(rnd() * w);
      const sy = Math.floor(rnd() * 200);
      ctx.fillStyle = rnd() < 0.2 ? '#fff3a6' : rnd() < 0.5 ? '#ffffff' : '#8a7cff';
      ctx.fillRect(sx, sy, 1, 1);
    }
    // 月（ドットの円 + かげ）
    const mx = 330;
    const my = 46;
    for (let y = -14; y <= 14; y += 1) {
      for (let x = -14; x <= 14; x += 1) {
        const d = x * x + y * y;
        if (d <= 196) {
          ctx.fillStyle = (x + 5) * (x + 5) + (y - 4) * (y - 4) < 30 ? '#d9cfa0' : d > 150 ? '#f0e4b0' : '#fff6d0';
          ctx.fillRect(mx + x, my + y, 1, 1);
        }
      }
    }
    // 丘のシルエット（2 段）
    const hill = (base, amp, freq, phase, color) => {
      ctx.fillStyle = color;
      for (let x = 0; x < w; x += 1) {
        const y = Math.round(base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase) * amp * 0.3);
        ctx.fillRect(x, y, 1, h - y);
      }
    };
    hill(236, 12, 0.018, 1.2, '#2a1f4a');
    hill(258, 9, 0.026, 3.4, '#171230');
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return key;
  }

  // 画面を切り替えて MainScene を始める（endless = true で時間無制限モード、rogue = true でローグライトモード）
  startGame(endless, rogue = false) {
    if (this.starting) return;
    this.starting = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('MainScene', { endless, rogue, chars: this.picks.map((i) => CHARACTERS[i].id) });
    });
  }

  // キャラ選択：4 体のカード（見た目・名前・スキル）。1P はカードをクリック / ← → / 1〜4、2P は J L
  createCharacterSelect() {
    const { width } = this.scale;
    // 前回えらんだキャラを覚えておく（このタブの間だけ）
    this.picks = TitleScene.lastPicks ? [...TitleScene.lastPicks] : [0, 1];
    this.add.text(width / 2, 140, 'キャラをえらんでね！（スキルがちがうよ）', {
      fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0b1a', strokeThickness: 5,
    }).setOrigin(0.5);
    const previewColors = [0xffcc00, 0xff77a8, 0xe8a35a, 0x29adff];
    const cardW = 176;
    const gap = 10;
    const left = width / 2 - (cardW * 4 + gap * 3) / 2 + cardW / 2;
    this.cards = CHARACTERS.map((ch, i) => {
      const cx = left + i * (cardW + gap);
      const cy = 232;
      const bg = this.add.rectangle(cx, cy + 6, cardW, 152, 0x1d1736, 0.8).setStrokeStyle(3, 0x8a7cff, 0.8)
        .setInteractive({ useHandCursor: true }).setDepth(1);
      const cute = pixelateCharacter(buildCuteCharacter(this, cx, cy - 30, previewColors[i], ch.id));
      cute.container.setScale(1.3).setDepth(1);
      this.tweens.add({ targets: cute.container, y: cy - 36, duration: 600 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.add.text(cx, cy + 12, `${ch.key}. ${ch.name}`, {
        fontFamily: 'sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#33203a', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(2);
      this.add.text(cx, cy + 34, ch.skillName, {
        fontFamily: 'sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#7affff', stroke: '#1d1d33', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(2);
      this.add.text(cx, cy + 52, `${ch.desc}（${ch.cooldown / 1000}秒）`, {
        fontFamily: 'sans-serif', fontSize: '11px', color: '#ffffff', stroke: '#1d1d33', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(2);
      // 通常こうげき（キャラごとに違う）
      this.add.text(cx, cy + 70, `こうげき: ${ch.attackName}`, {
        fontFamily: 'sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#ffe27a', stroke: '#1d1d33', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(2);
      const tag1 = this.add.text(cx - cardW / 2 + 6, cy - 66, '1P', {
        fontFamily: 'sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#ff4d88', padding: { x: 5, y: 1 },
      }).setDepth(3);
      const tag2 = this.add.text(cx + cardW / 2 - 6, cy - 66, '2P', {
        fontFamily: 'sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#2f8fe0', padding: { x: 5, y: 1 },
      }).setOrigin(1, 0).setDepth(3).setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => this.pick(0, i));
      tag2.on('pointerdown', (pointer, lx, ly, event) => { event.stopPropagation(); this.pick(1, i); });
      return { bg, cute, tag1, tag2 };
    });
    // 2P のキャラ：カード右上の「2P」を押すか、下の「2P のキャラを変える」で順番に
    const btn2 = this.add.text(width / 2, 326, '2P のキャラを変える ▶（2 人で遊ぶとき）', {
      fontFamily: 'sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#2f8fe0', padding: { x: 8, y: 3 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    btn2.on('pointerdown', () => this.pick(1, (this.picks[1] + 1) % CHARACTERS.length));
    const kb = this.input.keyboard;
    kb.on('keydown-LEFT', () => this.pick(0, (this.picks[0] + CHARACTERS.length - 1) % CHARACTERS.length));
    kb.on('keydown-RIGHT', () => this.pick(0, (this.picks[0] + 1) % CHARACTERS.length));
    kb.on('keydown-J', () => this.pick(1, (this.picks[1] + CHARACTERS.length - 1) % CHARACTERS.length));
    kb.on('keydown-L', () => this.pick(1, (this.picks[1] + 1) % CHARACTERS.length));
    ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((k, i) => kb.on(`keydown-${k}`, () => this.pick(0, i)));
    this.refreshCards();
  }

  pick(who, index) {
    if (this.starting) return;
    this.picks[who] = index;
    TitleScene.lastPicks = [...this.picks];
    this.refreshCards();
    const card = this.cards[index];
    this.tweens.add({ targets: card.cute.body, scale: { from: 1.3, to: 1 }, duration: 220, ease: 'Back.Out' });
  }

  refreshCards() {
    this.cards.forEach((c, i) => {
      const p1 = this.picks[0] === i;
      const p2 = this.picks[1] === i;
      c.bg.setFillStyle(p1 ? 0x3a2a6a : 0x1d1736, p1 ? 0.92 : 0.78);
      c.bg.setStrokeStyle(p1 ? 5 : 3, p1 ? 0xff4d88 : 0x8a7cff, p1 ? 1 : 0.8);
      c.tag1.setVisible(p1);
      c.tag2.setAlpha(p2 ? 1 : 0.25);
    });
  }

  update(time, delta) {
    const { width } = this.scale;
    this.clouds.forEach((c) => {
      c.x += (c.speed * delta) / 1000;
      if (c.x > width + 80) c.x = -80;
    });
  }
}
