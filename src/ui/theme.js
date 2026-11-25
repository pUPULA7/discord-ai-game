import Phaser from 'phaser';

// ゲーム全体の見た目（ドット絵の方向にそろえる）
//
// - 文字はドットのフォント「DotGothic16」（Google Fonts・SIL Open Font License）。読み込めないときはふつうの文字
// - 世界（背景・キャラ・敵・アイテム・エフェクト）は「ワールドカメラ」で描き、ピクセル化フィルターで
//   2 px のドットにそろえる（pixelfx のエフェクトと同じドットの大きさ）
// - 文字や HUD などの UI（depth が UI_DEPTH 以上）は「UI カメラ」でくっきり描く。UI カメラはスクロールしない
export const FONT = '"DotGothic16", "Hiragino Maru Gothic ProN", "Meiryo", sans-serif';
export const UI_DEPTH = 48;

// ドット絵っぽい配色（夕暮れの魔法の国）
export const COLORS = {
  ink: 0x14101f, // ふちどり・影
  panel: 0x1a1530, // パネルの地
  panelEdge: 0xf4e9ff, // パネルのふち
  gold: 0xffd45e,
  pink: 0xff5c9a,
  cyan: 0x5ef2ff,
  green: 0x6bf27a,
};

// 画面を 2 × 2 px のブロックごとに同じ色にする（ぼかさずにドット絵にする）フィルター
const PIXEL_SNAP_FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uSize;
varying vec2 outTexCoord;
void main() {
  vec2 p = floor(outTexCoord * uResolution / uSize) * uSize + 0.5;
  gl_FragColor = texture2D(uMainSampler, p / uResolution);
}
`;

export class PixelSnapPipeline extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) {
    super({ game, name: 'PixelSnap', fragShader: PIXEL_SNAP_FRAG });
  }

  onPreRender() {
    this.set2f('uResolution', this.renderer.width, this.renderer.height);
    this.set1f('uSize', PIXEL_SIZE);
  }
}

export const PIXEL_SIZE = 2;

// ワールドカメラ（main）+ UI カメラを用意する
export function setupCameras(scene, { pixelate = true } = {}) {
  const { width, height } = scene.scale;
  const world = scene.cameras.main;
  world.setRoundPixels(true);
  if (pixelate && scene.renderer && scene.renderer.type === Phaser.WEBGL) {
    const pipes = scene.renderer.pipelines;
    if (!pipes.postPipelineClasses.has('PixelSnap')) pipes.addPostPipeline('PixelSnap', PixelSnapPipeline);
    world.setPostPipeline('PixelSnap'); // 2 px のドット
  }
  const ui = scene.cameras.add(0, 0, width, height, false, 'ui');
  ui.transparent = true;
  scene.uiCam = ui;
  const route = () => {
    const list = scene.children.list;
    for (let i = 0; i < list.length; i += 1) {
      const obj = list[i];
      const isUi = obj.depth >= UI_DEPTH;
      if (obj.__ui !== isUi) {
        obj.__ui = isUi;
        obj.cameraFilter = isUi ? world.id : ui.id; // それぞれ「描かないカメラ」を指定
      }
    }
  };
  scene.routeCameras = route;
  scene.events.on('postupdate', route);
  scene.events.once('shutdown', () => scene.events.off('postupdate', route));
  return { world, ui };
}

// 両方のカメラをフェードする
export function fadeAll(scene, out, duration, onDone) {
  const cams = [scene.cameras.main, scene.uiCam].filter(Boolean);
  cams.forEach((c) => (out ? c.fadeOut(duration, 0, 0, 0) : c.fadeIn(duration, 0, 0, 0)));
  if (onDone) {
    const ev = out ? Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE : Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE;
    scene.cameras.main.once(ev, onDone);
  }
}

// ドット絵のパネル（四角 + 2 px のふち + 下に影）。depth は UI 用
export function pixelPanel(scene, x, y, w, h, { fill = COLORS.panel, alpha = 0.82, edge = COLORS.panelEdge, depth = UI_DEPTH + 1 } = {}) {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(COLORS.ink, 0.55);
  g.fillRect(x + 3, y + 3, w, h);
  g.fillStyle(fill, alpha);
  g.fillRect(x, y, w, h);
  g.fillStyle(edge, 0.9);
  g.fillRect(x + 2, y, w - 4, 2);
  g.fillRect(x + 2, y + h - 2, w - 4, 2);
  g.fillRect(x, y + 2, 2, h - 4);
  g.fillRect(x + w - 2, y + 2, 2, h - 4);
  return g;
}

// ドット絵のハート（白で描いてティントで色を変える）
export function ensurePixelHeart(scene, key = 'heart') {
  if (scene.textures.exists(key)) return key;
  const rows = [
    '.##...##.',
    '####.####',
    '#########',
    '#########',
    '.#######.',
    '..#####..',
    '...###...',
    '....#....',
  ];
  const s = 2;
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '#') {
      g.fillStyle(0xffffff, 1);
      g.fillRect(x * s + 2, y * s + 2, s, s);
    }
  }));
  g.fillStyle(0xffffff, 0.6);
  g.generateTexture(key, rows[0].length * s + 4, rows.length * s + 4);
  g.destroy();
  return key;
}
