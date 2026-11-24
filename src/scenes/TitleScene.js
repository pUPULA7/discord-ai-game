import Phaser from 'phaser';
import { CHARACTERS, buildCuteCharacter } from '../characters.js';

export const GAME_TITLE = 'ppl.io';

// タイトル画面：ゲーム名「ppl.io」と START ボタン。押すと MainScene（カウントダウン → 開始）へ
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const { width, height } = this.scale;
    this.starting = false;

    // 背景：青空 + 流れる雲 + 緑の丘（地上。コードで描画）
    const g = this.add.graphics();
    g.fillGradientStyle(0x6ec6ff, 0x6ec6ff, 0xc9eeff, 0xc9eeff, 1);
    g.fillRect(0, 0, width, height);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(680, 90, 34); // おひさま
    g.fillStyle(0xfff3a0, 1);
    g.fillCircle(680, 90, 28);
    g.fillStyle(0x8fd96c, 1);
    g.fillEllipse(170, height + 40, 620, 330);
    g.fillEllipse(640, height + 60, 700, 360);
    g.fillStyle(0x74c35a, 1);
    g.fillEllipse(400, height + 120, 1000, 330);
    // 草原の花
    const flowerColors = [0xffffff, 0xff9ebb, 0xffe14d];
    for (let i = 0; i < 40; i += 1) {
      const fx = Phaser.Math.Between(10, width - 10);
      const fy = Phaser.Math.Between(height - 110, height - 10);
      g.fillStyle(flowerColors[i % 3], 1);
      g.fillCircle(fx, fy, 3);
    }
    this.clouds = [];
    for (let i = 0; i < 6; i += 1) {
      const cx = Phaser.Math.Between(0, width);
      const cy = Phaser.Math.Between(30, 260);
      const s = Phaser.Math.FloatBetween(0.6, 1.2);
      const parts = [[-30, 6, 26], [0, -6, 32], [30, 6, 24], [0, 10, 28]].map(([dx, dy, r]) => this.add.circle(dx, dy, r, 0xffffff, 0.9));
      const cloud = this.add.container(cx, cy, parts).setScale(s);
      cloud.speed = Phaser.Math.FloatBetween(8, 24);
      this.clouds.push(cloud);
    }

    // ゲーム名
    const title = this.add.text(width / 2, 78, GAME_TITLE, {
      fontFamily: 'sans-serif', fontSize: '76px', fontStyle: 'bold', color: '#ffe27a',
      stroke: '#ff77a8', strokeThickness: 10,
    }).setOrigin(0.5).setShadow(0, 6, '#2e5a2a', 8, true, true);
    this.tweens.add({ targets: title, y: title.y - 10, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.createCharacterSelect();

    this.add.text(width / 2, 352, 'モードをえらんでね！', {
      fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#2e5a2a', strokeThickness: 5,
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
      fontFamily: 'sans-serif', fontSize: '14px', color: '#ffffff', stroke: '#2e5a2a', strokeThickness: 4,
    }).setOrigin(0.5);

    this.input.keyboard.on('keydown-ENTER', () => this.startGame(false));
    this.input.keyboard.on('keydown-M', () => this.startGame(true));
    this.input.keyboard.on('keydown-G', () => this.startGame(true, true));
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
      fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#2e5a2a', strokeThickness: 5,
    }).setOrigin(0.5);
    const previewColors = [0xffcc00, 0xff77a8, 0xe8a35a, 0x29adff];
    const cardW = 176;
    const gap = 10;
    const left = width / 2 - (cardW * 4 + gap * 3) / 2 + cardW / 2;
    this.cards = CHARACTERS.map((ch, i) => {
      const cx = left + i * (cardW + gap);
      const cy = 232;
      const bg = this.add.rectangle(cx, cy, cardW, 140, 0xffffff, 0.35).setStrokeStyle(3, 0xffffff, 0.8)
        .setInteractive({ useHandCursor: true });
      const cute = buildCuteCharacter(this, cx, cy - 30, previewColors[i], ch.id);
      cute.container.setScale(1.3).setDepth(1);
      this.tweens.add({ targets: cute.container, y: cy - 36, duration: 600 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.add.text(cx, cy + 12, `${ch.key}. ${ch.name}`, {
        fontFamily: 'sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#33203a', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(2);
      this.add.text(cx, cy + 34, ch.skillName, {
        fontFamily: 'sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#7affff', stroke: '#1d1d33', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(2);
      this.add.text(cx, cy + 54, `${ch.desc}（${ch.cooldown / 1000}秒）`, {
        fontFamily: 'sans-serif', fontSize: '11px', color: '#ffffff', stroke: '#1d1d33', strokeThickness: 3,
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
    const btn2 = this.add.text(width / 2, 318, '2P のキャラを変える ▶（2 人で遊ぶとき）', {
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
      c.bg.setFillStyle(p1 ? 0xffe27a : 0xffffff, p1 ? 0.55 : 0.3);
      c.bg.setStrokeStyle(p1 ? 5 : 3, p1 ? 0xff4d88 : 0xffffff, p1 ? 1 : 0.8);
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
