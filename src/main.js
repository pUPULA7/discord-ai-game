import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene.js';
import { MainScene } from './scenes/MainScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 800,
  height: 600,
  backgroundColor: '#1c1533',
  roundPixels: true,
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [TitleScene, MainScene], // 最初はタイトル画面
};

// ドットのフォント（DotGothic16）を読み込んでから始める（読み込めなくても 1.5 秒で始める）
function startGame() {
  new Phaser.Game(config);
}
const fontReady = document.fonts && document.fonts.load
  ? Promise.race([
    document.fonts.load('16px "DotGothic16"'),
    new Promise((resolve) => { setTimeout(resolve, 1500); }),
  ])
  : Promise.resolve();
fontReady.catch(() => {}).then(startGame);
