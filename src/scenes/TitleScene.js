import Phaser from 'phaser';
import { CHARACTERS, buildCuteCharacter } from '../characters.js';
import { PixelFxLayer } from '../fx/PixelFxLayer.js';
import { bakeLoop } from '../fx/bake.js';
import * as fireflies from 'pixelfx/fx/weather/fireflies';
import * as ghostCritter from 'pixelfx/fx/critters/ghost';
import * as batCritter from 'pixelfx/fx/critters/bat';
import * as slimeCritter from 'pixelfx/fx/critters/slime';
import {
  FONT, UI_DEPTH, setupCameras, fadeAll,
} from '../ui/theme.js';

export const GAME_TITLE = 'ppl.io';

const UI = UI_DEPTH + 2; // 文字（くっきり描く）

// タイトル画面：夕暮れのドット絵の空 + ゲーム名「ppl.io」+ キャラ選択 + モードのボタン
// 押すと MainScene（カウントダウン → 開始）へ
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const { width, height } = this.scale;
    this.starting = false;
    setupCameras(this);

    this.drawBackdrop();

    // ゲーム名（ドットのフォント・金色 + ピンクのふち）
    const title = this.add.text(width / 2, 70, GAME_TITLE, {
      fontFamily: FONT, fontSize: '80px', color: '#ffd45e', stroke: '#ff5c9a', strokeThickness: 10,
    }).setOrigin(0.5).setShadow(6, 6, '#14101f', 0, true, true).setDepth(UI);
    this.tweens.add({ targets: title, y: title.y - 8, duration: 1200, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [6] });
    this.createCharacterSelect();

    this.add.text(width / 2, 364, '― モードをえらんでね ―', {
      fontFamily: FONT, fontSize: '20px', color: '#f4e9ff', stroke: '#14101f', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(UI);

    // モードのボタン（15 秒 / 時間無制限 / ローグライト）
    const makeButton = (x, label, sub, color, hover, onPress) => {
      const y = 432;
      const w = 236;
      const h = 74;
      const shadow = this.add.rectangle(x + 5, y + 5, w, h, 0x14101f, 0.7).setDepth(UI - 1);
      const btn = this.add.rectangle(x, y, w, h, color).setStrokeStyle(4, 0xf4e9ff).setDepth(UI - 1)
        .setInteractive({ useHandCursor: true });
      const text = this.add.text(x, y - 12, label, {
        fontFamily: FONT, fontSize: '26px', color: '#ffffff', stroke: '#14101f', strokeThickness: 5,
      }).setOrigin(0.5).setDepth(UI);
      const subText = this.add.text(x, y + 20, sub, {
        fontFamily: FONT, fontSize: '12px', color: '#ffffff', stroke: '#14101f', strokeThickness: 3,
        align: 'center', wordWrap: { width: w - 16, useAdvancedWrap: true },
      }).setOrigin(0.5).setDepth(UI);
      this.tweens.add({ targets: [btn, text, subText, shadow], y: '-=3', duration: 700, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
      btn.on('pointerover', () => btn.setFillStyle(hover));
      btn.on('pointerout', () => btn.setFillStyle(color));
      btn.on('pointerdown', onPress);
    };
    makeButton(width / 2 - 248, 'START（15秒）', '15 秒でどれだけ敵をたおせるか！', 0xd43d7a, 0xff5c9a,
      () => this.startGame('short'));
    makeButton(width / 2, '時間無制限', '時間切れなし・体力がなくなるまで', 0x2f8f5a, 0x3fbf6f,
      () => this.startGame('endless'));
    makeButton(width / 2 + 248, 'ローグライト', 'たおしてレベルアップ・スキルを育てる・つながった大きなマップ', 0x5a3fbf, 0x7a5cff,
      () => this.startGame('rogue'));

    this.add.text(width / 2, height - 26,
      'キャラ: 1P は ← → / 1〜4　2P は J L（クリックでも）　Enter: 15 秒　M: 時間無制限　R: ローグライト', {
        fontFamily: FONT, fontSize: '13px', color: '#f4e9ff', stroke: '#14101f', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(UI);

    this.input.keyboard.on('keydown-ENTER', () => this.startGame('short'));
    this.input.keyboard.on('keydown-M', () => this.startGame('endless'));
    this.input.keyboard.on('keydown-R', () => this.startGame('rogue'));
    this.routeCameras();
  }

  // 背景：夕暮れのグラデーション（段々）+ 星 + お月さま + 丘のシルエット + ホタル・おばけ・コウモリ（pixelfx）
  drawBackdrop() {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(-10);
    const bands = [0x231a45, 0x2d2257, 0x3a2a69, 0x4f3277, 0x6b3a80, 0x8c4683, 0xb05a7f, 0xd8767a, 0xf09a78];
    const bandH = Math.ceil((height * 0.72) / bands.length);
    bands.forEach((c, i) => {
      g.fillStyle(c, 1);
      g.fillRect(0, i * bandH, width, bandH + 2);
      // 段の境目をギザギザ（ディザ）にしてドット絵っぽく
      if (i > 0) {
        g.fillStyle(bands[i - 1], 1);
        for (let x = 0; x < width; x += 8) g.fillRect(x + ((x / 8) % 2) * 4, i * bandH, 4, 4);
      }
    });
    // 星
    for (let i = 0; i < 70; i += 1) {
      const sx = Phaser.Math.Between(0, width / 2) * 2;
      const sy = Phaser.Math.Between(0, (height * 0.45) / 2) * 2;
      g.fillStyle(0xffffff, Phaser.Math.FloatBetween(0.4, 1));
      g.fillRect(sx, sy, 2, 2);
    }
    // お月さま
    g.fillStyle(0xfff1c2, 1);
    g.fillCircle(660, 110, 38);
    g.fillStyle(0xffe08a, 1);
    g.fillCircle(648, 100, 8);
    g.fillCircle(676, 126, 6);
    // 丘のシルエット（奥 → 手前）
    const hill = (color, baseY, amp, freq, phase) => {
      g.fillStyle(color, 1);
      for (let x = 0; x < width; x += 4) {
        const y = Math.round((baseY + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase) * amp * 0.3) / 4) * 4;
        g.fillRect(x, y, 4, height - y);
      }
    };
    hill(0x3b2a5e, height * 0.62, 26, 0.008, 1);
    hill(0x2b2048, height * 0.72, 20, 0.012, 3);
    hill(0x1c1533, height * 0.83, 14, 0.018, 5);

    // pixelfx のホタルと、ふわふわ飛ぶ敵たち
    this.pfx = new PixelFxLayer(this, { depth: -5 });
    this.pfx.play(fireflies, 200, 590, { seed: 3 });
    this.pfx.play(fireflies, 600, 590, { seed: 9, flip: true });
    bakeLoop(this, 'enemy-ghost', ghostCritter);
    bakeLoop(this, 'enemy-bat', batCritter);
    bakeLoop(this, 'enemy-slime', slimeCritter, {
      options: { palette: ['#1a0612', '#3d0c2a', '#7a1f50', '#c23d7a', '#ff77a8', '#ffb3d1', '#fff0f6'] },
    });
    this.critters = [
      { key: 'enemy-ghost', x: 70, y: 380, s: 1.2 },
      { key: 'enemy-bat', x: 740, y: 300, s: 1 },
      { key: 'enemy-slime', x: 740, y: 520, s: 1.1 },
      { key: 'enemy-bat', x: 110, y: 200, s: 0.7 },
    ].map((c, i) => {
      const sp = this.add.sprite(c.x, c.y, c.key).setScale(c.s).setDepth(-4);
      sp.play(c.key);
      sp.anims.setProgress(i * 0.3);
      sp.baseX = c.x;
      sp.baseY = c.y;
      sp.phase = i * 1.7;
      return sp;
    });
  }

  // 画面を切り替えて MainScene を始める（mode: 'short' 15 秒 / 'endless' 時間無制限 / 'rogue' ローグライト）
  startGame(mode) {
    if (this.starting) return;
    this.starting = true;
    fadeAll(this, true, 300, () => {
      this.scene.start('MainScene', { mode, chars: this.picks.map((i) => CHARACTERS[i].id) });
    });
  }

  // キャラ選択：4 体のカード（見た目・名前・スキル・通常こうげき）。1P はカードをクリック / ← → / 1〜4、2P は J L
  createCharacterSelect() {
    const { width } = this.scale;
    // 前回えらんだキャラを覚えておく（このタブの間だけ）
    this.picks = TitleScene.lastPicks ? [...TitleScene.lastPicks] : [0, 1];
    this.add.text(width / 2, 134, '― キャラをえらんでね（スキルと通常こうげきがちがうよ）―', {
      fontFamily: FONT, fontSize: '18px', color: '#f4e9ff', stroke: '#14101f', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(UI);
    const previewColors = [0xffcc00, 0xff77a8, 0xe8a35a, 0x29adff];
    const cardW = 182;
    const cardH = 168;
    const gap = 8;
    const left = width / 2 - (cardW * 4 + gap * 3) / 2 + cardW / 2;
    this.cards = CHARACTERS.map((ch, i) => {
      const cx = left + i * (cardW + gap);
      const cy = 236;
      this.add.rectangle(cx + 4, cy + 4, cardW, cardH, 0x14101f, 0.6).setDepth(0);
      const bg = this.add.rectangle(cx, cy, cardW, cardH, 0x1a1530, 0.85).setStrokeStyle(3, 0xf4e9ff, 0.8)
        .setDepth(0).setInteractive({ useHandCursor: true });
      const cute = buildCuteCharacter(this, cx, cy - 46, previewColors[i], ch.id);
      cute.container.setScale(1.3).setDepth(1);
      this.tweens.add({ targets: cute.container, y: cy - 52, duration: 600 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.add.text(cx, cy + 2, `${ch.key}. ${ch.name}`, {
        fontFamily: FONT, fontSize: '18px', color: '#ffffff', stroke: '#14101f', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(UI);
      this.add.text(cx, cy + 24, `スキル ${ch.skillName}`, {
        fontFamily: FONT, fontSize: '13px', color: '#5ef2ff', stroke: '#14101f', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(UI);
      this.add.text(cx, cy + 41, `${ch.desc}（${ch.cooldown / 1000}秒）`, {
        fontFamily: FONT, fontSize: '11px', color: '#d8d0ff', stroke: '#14101f', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(UI);
      this.add.text(cx, cy + 59, `こうげき ${ch.shotName}`, {
        fontFamily: FONT, fontSize: '13px', color: '#ffd45e', stroke: '#14101f', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(UI);
      this.add.text(cx, cy + 75, ch.shotDesc, {
        fontFamily: FONT, fontSize: '10px', color: '#d8d0ff', stroke: '#14101f', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(UI);
      const tag1 = this.add.text(cx - cardW / 2 + 6, cy - cardH / 2 + 4, '1P', {
        fontFamily: FONT, fontSize: '15px', color: '#ffffff', backgroundColor: '#ff4d88', padding: { x: 5, y: 1 },
      }).setDepth(UI);
      const tag2 = this.add.text(cx + cardW / 2 - 6, cy - cardH / 2 + 4, '2P', {
        fontFamily: FONT, fontSize: '15px', color: '#ffffff', backgroundColor: '#2f8fe0', padding: { x: 5, y: 1 },
      }).setOrigin(1, 0).setDepth(UI).setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => this.pick(0, i));
      tag2.on('pointerdown', (pointer, lx, ly, event) => { event.stopPropagation(); this.pick(1, i); });
      return { bg, cute, tag1, tag2 };
    });
    // 2P のキャラ：カード右上の「2P」を押すか、下の「2P のキャラを変える」で順番に
    const btn2 = this.add.text(width / 2, 335, '2P のキャラを変える ▶（2 人で遊ぶとき）', {
      fontFamily: FONT, fontSize: '14px', color: '#ffffff', backgroundColor: '#2f8fe0', padding: { x: 8, y: 3 },
    }).setOrigin(0.5).setDepth(UI).setInteractive({ useHandCursor: true });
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
      c.bg.setFillStyle(p1 ? 0x4a2f6e : 0x1a1530, p1 ? 0.95 : 0.85);
      c.bg.setStrokeStyle(p1 ? 5 : 3, p1 ? 0xffd45e : 0xf4e9ff, p1 ? 1 : 0.6);
      c.tag1.setVisible(p1);
      c.tag2.setAlpha(p2 ? 1 : 0.25);
    });
  }

  update(time) {
    // 敵たちがふわふわ漂う
    (this.critters || []).forEach((c) => {
      c.x = c.baseX + Math.sin(time * 0.0006 + c.phase) * 24;
      c.y = c.baseY + Math.sin(time * 0.0011 + c.phase) * 10;
      c.setFlipX(Math.cos(time * 0.0006 + c.phase) < 0);
    });
  }
}
