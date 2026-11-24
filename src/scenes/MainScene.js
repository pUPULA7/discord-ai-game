import Phaser from 'phaser';
import { PixelFxLayer, PIXEL_SCALE, rampFrom } from '../fx/PixelFxLayer.js';
import * as collectBurst from 'pixelfx/fx/pickups/collect-burst';
import * as manaBurst from 'pixelfx/fx/arcane/mana-burst';
import * as starFall from 'pixelfx/fx/arcane/star-fall';
import * as laserBolt from 'pixelfx/fx/projectiles/laser-bolt';
import * as plasmaShot from 'pixelfx/fx/projectiles/plasma-shot';
import * as hitSpark from 'pixelfx/fx/impacts/hit-spark';
import * as plasmaExplosion from 'pixelfx/fx/explosions/plasma-explosion';
import * as zapHit from 'pixelfx/fx/lightning/zap-hit';
import * as snowflakeBurst from 'pixelfx/fx/ice/snowflake-burst';
import * as swordSlash from 'pixelfx/fx/melee/sword-slash';
import * as doubleSlash from 'pixelfx/fx/melee/double-slash';
import * as groundSlam from 'pixelfx/fx/impacts/ground-slam';
import * as frostNova from 'pixelfx/fx/ice/frost-nova';
import * as cartoonPow from 'pixelfx/fx/explosions/cartoon-pow';
import * as energyDisc from 'pixelfx/fx/projectiles/energy-disc';
import * as poof from 'pixelfx/fx/spawn/poof';
import * as spawnPortal from 'pixelfx/fx/spawn/spawn-portal';
import * as critterGhost from 'pixelfx/fx/critters/ghost';
import * as critterBat from 'pixelfx/fx/critters/bat';
import * as critterEyeball from 'pixelfx/fx/critters/eyeball';
import * as critterSlime from 'pixelfx/fx/critters/slime';
import * as critterSkull from 'pixelfx/fx/critters/flying-skull';
import * as critterButterfly from 'pixelfx/fx/critters/butterfly';
import { bakeLoop } from '../fx/bakeSprites.js';
import {
  buildCuteCharacter, getCharacter, CHARACTER_IDS, pixelateCharacter,
} from '../characters.js';
import {
  START_AREA, WORLD_COLS, WORLD_ROWS, areaAt, ensureAreaTexture, BG_PIXEL,
} from './world.js';

const PLAYER_SIZE = 32;
const PLAYER_SPEED = 200; // px/秒
const PLAYER_DASH_SPEED = 400; // シフトを押している間の速さ（px/秒）
// 色ボタンで順番に切り替わるプレイヤーの色（1P は黄色、2P は青から始まる）
const PLAYER_COLORS = [0xffcc00, 0xff004d, 0x00e436, 0x29adff, 0xff77a8, 0xffffff];
const P2_START_COLOR_INDEX = 3;

// スマホ用タッチ UI の配置（ゲーム座標 800 × 600 基準）
const STICK_X = 120;
const STICK_Y = 480;
const STICK_RADIUS = 70; // スティックの土台の半径
const STICK_KNOB_RADIUS = 30;
const STICK_DEAD_ZONE = 10; // これより小さい傾きは無視（px）
const BUTTON_RADIUS = 44;
const COLOR_BUTTON = { x: 590, y: 510 };
const DASH_BUTTON = { x: 710, y: 430 };
const BEAM_BUTTON = { x: 710, y: 540 };

// ビーム
const BEAM_SPEED = 700; // px/秒
const BEAM_LENGTH = 28;
const BEAM_INTERVAL = 150; // 押しっぱなしのときの連射間隔（ミリ秒）

// ゲーム時間・スコア
const GAME_TIME = 15000; // 1 ゲームの時間（ミリ秒）
const SCORE_PER_ENEMY = 100; // 敵 1 体あたりのスコア

// 敵
const ENEMY_RADIUS = 16;
const ENEMY_SPEED = 70; // px/秒
const ENEMY_SPAWN_INTERVAL = 1500; // ミリ秒
const ENEMY_MAX = 8;
const ENEMY_COLOR = 0x8e44ad;
// 敵の種類（r: 半径 / speed: px/秒 / hp: ビーム何発でたおれるか / weight: 出やすさ）
// 見た目は pixelfx の critters（おばけ・コウモリ・目玉・スライム・燃えるドクロ）。bakeEnemyArt で用意する
const ENEMY_TYPES = {
  normal: { name: 'おばけ', r: ENEMY_RADIUS, speed: ENEMY_SPEED, hp: 1, weight: 45, color: ENEMY_COLOR },
  speedy: { name: 'コウモリ', r: 12, speed: 135, hp: 1, weight: 22, color: 0xffa300 },
  tank: { name: 'ギョロ目', r: 23, speed: 42, hp: 3, weight: 15, color: 0x5f8f3a },
  slime: { name: 'ぷるぷるスライム', r: 17, speed: 58, hp: 1, weight: 18, color: 0xff77a8 },
  mini: { name: 'ミニスライム', r: 10, speed: 100, hp: 1, weight: 0, color: 0xffb3d1 },
  boss: { name: 'ほのおドクロ大王', r: 44, speed: 36, hp: 30, weight: 0, color: 0xff8a2a },
};

// ボス（ほのおドクロ大王）
const BOSS_NAME = ENEMY_TYPES.boss.name;
const BOSS_TIMED_AT = 8000; // 15 秒モード：のこりこの時間で 1 回出てくる（ミリ秒）
const BOSS_TIMED_HP = 24;
const BOSS_ENDLESS_FIRST = 40000; // 時間無制限モード：この時間ごとに出てくる（ミリ秒）
const BOSS_ROGUE_EVERY = 5; // ローグライト：レベル 5, 10, 15 … で出てくる
const BOSS_WARN_TIME = 1200; // 「ボスあらわる！」の予告から出てくるまで（ミリ秒）
const BOSS_ATTACK_INTERVAL = 2300; // こうげきの間隔（ミリ秒）
const BOSS_HIT_DAMAGE = 2; // スキル・爆発・えいせいなどが当たったときのダメージ（ビームは 1）
const BOSS_SPECIAL_DAMAGE = 12; // 必殺技のダメージ
const BOSS_GUARD = 220; // ビーム以外で続けてダメージを受けない時間（ミリ秒）
const BOSS_SCORE = 10; // たおすと「たおした敵」が +10
const BOSS_SHOT_SPEED = 180; // 火の玉の速さ（px/秒）
const BOSS_SHOT_R = 9;
const BOSS_SHOT_MAX = 48;
const BOSS_RING = 10; // 全方位の火の玉の数
const BOSS_BAR = { x: 255, y: 508, w: 290, h: 10 }; // 画面下の体力バー

// 通常こうげき（キャラごと）
const TWIN_SPLIT = 0.16; // うさぎ：2 発の開き（ラジアン）
const ICE_SHOT_FREEZE = 1400; // ペンギン：当たった敵が凍る時間（ミリ秒。ボスは半分）
const ENEMY_SPAWN_KEYS = Object.keys(ENEMY_TYPES).filter((k) => ENEMY_TYPES[k].weight > 0);
const SLIME_SPLIT_COUNT = 2; // スライムをたおすと出てくるミニスライムの数

// アイテム（敵を倒すとドロップ。拾うと一定時間ビームが変化する。何種類でも重ねがけできる）
const ITEM_DROP_CHANCE = 0.35; // ドロップする確率
const ITEM_RADIUS = 13;
const ITEM_LIFETIME = 8000; // 地面に落ちてから消えるまで（ミリ秒）
const POWER_DURATION = 10000; // 拾ってから効果が続く時間（ミリ秒）
const ITEM_TYPES = {
  spread: { name: '散弾', mark: '散', color: 0xff9f1c, desc: '3 方向に発射' },
  homing: { name: 'ホーミング弾', mark: '追', color: 0x2ee6d6, desc: '近くの敵へ曲がる' },
  rapid: { name: '連射', mark: '連', color: 0xffe14d, desc: '連射が約 2 倍速' },
  big: { name: '巨大弾', mark: '巨', color: 0xff5e5e, desc: '弾が 2 倍の大きさ' },
  pierce: { name: '貫通弾', mark: '貫', color: 0xb8f35a, desc: '敵を倒しても消えない' },
  back: { name: 'うしろ撃ち', mark: '後', color: 0x9aa8ff, desc: '後ろにも発射' },
  ring: { name: '全方位', mark: '全', color: 0xffb3f0, desc: '8 方向に発射' },
  wave: { name: 'ウェーブ弾', mark: '波', color: 0x4dd2ff, desc: 'くねくね進む' },
  bounce: { name: 'はね返り弾', mark: '跳', color: 0x7cff9b, desc: '画面の端で 3 回はね返る' },
  fast: { name: '高速弾', mark: '速', color: 0xfff6a8, desc: '弾の速さ 1.8 倍' },
  explode: { name: '爆発弾', mark: '爆', color: 0xff7a2e, desc: '当たると周りも爆発' },
  split: { name: '分裂弾', mark: '裂', color: 0xd98cff, desc: '当たると 3 つに分裂' },
  side: { name: 'よこ撃ち', mark: '横', color: 0x8fe3c0, desc: '左右にも発射' },
  twin: { name: 'ツイン', mark: '双', color: 0x66b3ff, desc: '2 本並んで発射' },
  chain: { name: 'いなずま', mark: '雷', color: 0xfff23d, desc: '近くの敵 2 体に連鎖' },
  freeze: { name: 'こおり弾', mark: '氷', color: 0xbfefff, desc: '周りの敵を 3 秒凍らせる' },
  rainbow: { name: 'にじ色弾', mark: '虹', color: 0xff77a8, desc: '虹色 + 当たり判定 1.25 倍' },
  boomerang: { name: 'ブーメラン', mark: '戻', color: 0xe8c07a, desc: '途中で戻ってくる' },
  orbit: { name: 'えいせい', mark: '衛', color: 0xc6ff4d, desc: 'まわりを玉が 2 つ回る' },
  long: { name: 'ロングレーザー', mark: '長', color: 0xff4dd2, desc: 'ビームが 3 倍長い' },
  magnet: { name: '磁石', mark: '磁', color: 0xff3b3b, desc: 'アイテムを吸い寄せる' },
};
const ITEM_KEYS = Object.keys(ITEM_TYPES);
// 回復アイテム（ドロップしたアイテムのうち約 1/10 が回復アイテムになる。回復量 1〜3、大きいほど出にくい）
const HEAL_ITEM_CHANCE = 0.1;
const HEAL_ITEM_COLOR = 0xff5c8a;
const HEAL_WEIGHTS = [[1, 60], [2, 30], [3, 10]]; // [回復量, 重み]（1: 60% / 2: 30% / 3: 10%）
const SPREAD_ANGLES = [-16, 0, 16]; // 散弾の広がり（度）
const HOMING_SPEED = 520; // ホーミング弾の速さ（px/秒）
const HOMING_TURN_RATE = 6; // ホーミング弾が曲がる速さ（ラジアン/秒）
const RAPID_INTERVAL = 70; // 連射アイテム中の連射間隔（ミリ秒）
const FAST_MULT = 1.8;
const BIG_SCALE = 2;
const LONG_MULT = 3;
const RING_DIRS = 8;
const TWIN_OFFSET = 8; // ツインの左右のずれ（px）
const WAVE_AMP = 16; // ウェーブ弾の揺れ幅（px）
const WAVE_FREQ = 0.018; // ウェーブ弾の揺れの速さ（ラジアン/ミリ秒）
const BOUNCE_MAX = 3;
const EXPLODE_RADIUS = 70;
const SPLIT_ANGLES = [-35, 0, 35];
const CHAIN_RANGE = 170;
const CHAIN_JUMPS = 2;
const FREEZE_RADIUS = 100;
const FREEZE_TIME = 3000;
const BOOMERANG_TURN_TIME = 420; // 発射からこの時間で戻り始める（ミリ秒）
const BOOMERANG_TURN_RATE = 10; // 戻るときの曲がる速さ（ラジアン/秒）
const ORBIT_RADIUS = 48;
const ORBIT_COUNT = 2;
const ORBIT_SPEED = 0.006; // ラジアン/ミリ秒
const ORBIT_SIZE = 8;
const MAGNET_SPEED = 320; // 磁石で吸い寄せられるアイテムの速さ（px/秒）
const HURT_MARGIN = 18; // 敵の半径 + これより近いと「触れている」（痛そうな顔になる。ふつうの敵は 34 px）
// にじ色弾の色（pixelfx のパレット。色相を 12 段階で回す）
const RAINBOW_STEPS = 12;
const EXPLODE_PALETTE = ['#1f0b10', '#4a1118', '#8c1d1c', '#cc3a1a', '#f2701f', '#ffae35', '#ffe27a', '#fff8d6'];
const EXPLODE_ACCENT = ['#2a0a0a', '#7a1a10', '#e0561e', '#ffc46a', '#fff3d0'];
const MAX_BEAMS = 300; // 重ねがけで弾が増えすぎないための上限
const TEST_ENEMY_MAX = 30; // テストパネルの「敵+5」で出せる上限

// 体力（敵に触れると 1 ずつ減り、0 になるとダウン。全員ダウンでゲームオーバー）
const PLAYER_MAX_HP = 5;
const INVINCIBLE_TIME = 1500; // ダメージを受けたあと無敵になる時間（ミリ秒）
const KNOCKBACK_DIST = 60; // ダメージを受けたとき、触れていた敵を押し返す距離（px）
const HP_ROW_H = 24; // 体力ハートの行の高さ（「たおした敵」の下に 1P・2P の順で並ぶ）

// 必殺技
const SPECIAL_MAX = 10; // 敵をこの数たおすとゲージが満タンになり、必殺技が使える
const SPECIAL_CUTIN_TIME = 1300; // カットイン演出の長さ（ミリ秒）。この間は敵が止まる
const SPECIAL_NAME = 'ねこみみ 乱れ斬り！！';
const SPECIAL_BUTTON = { x: 590, y: 400 };
const GAUGE_X = 310; // 画面下中央の必殺ゲージの位置（1P が下、2P がその上）
const GAUGE_Y = 578;
const GAUGE_W = 150;
const GAUGE_H = 12;

// オリジナルスキル「にゃんこ流星群」（C キー / 2P は H キー / スマホは「スキル」ボタン。クールタイムあり）
const SKILL_RANGE = 340; // 流れ星で狙う敵の範囲（プレイヤーからの距離 px）
const SKILL_TARGETS = 5; // 狙う敵の最大数
const SKILL_MIN_STRIKES = 3; // 敵が少なくても最低この数の流れ星を落とす
const SKILL_RADIUS = 80; // 流れ星 1 つが敵をたおす範囲（半径 px）
const SKILL_STRIKE_GAP = 170; // 流れ星どうしの間隔（ミリ秒）
const SKILL_LAND_DELAY = 480; // 流れ星のエフェクト開始から着弾まで（ミリ秒）
const SKILL_BUTTON = { x: 710, y: 320 };

// キャラごとのスキル（キャラとクールタイムは src/characters.js）
const HOP_TIME = 460; // うさぎ：ジャンプして着地するまで（ミリ秒）
const HOP_HEIGHT = 70; // うさぎ：ジャンプの高さ（見た目 px）
const HOP_RADIUS = 150; // うさぎ：着地の衝撃波で敵をたおす範囲
const HOP_PUSH_RADIUS = 260; // うさぎ：この範囲の残った敵は押し返す
const DASH_TIME = 240; // いぬ：突進する時間（ミリ秒）
const DASH_SPEED = 1100; // いぬ：突進の速さ（px/秒）
const DASH_HIT = 34; // いぬ：突進中に触れた敵をたおす距離（+ 敵の半径）
const DASH_POW_RADIUS = 80; // いぬ：突進の最後の「WAN!」でたおす範囲
const BLIZZARD_RADIUS = 130; // ペンギン：まわりの敵をたおす範囲
const BLIZZARD_FREEZE = 4000; // ペンギン：画面の残りの敵を凍らせる時間（ミリ秒）
const SKILL_GUARD = 300; // スキルの動きの間（+ この時間）はダメージを受けない

// マップ移動（画面の端から出るととなりのエリアへ）
const AREA_FADE_TIME = 160; // 暗転の時間（ミリ秒）

// ローグライトモード（敵をたおして経験値 → レベルアップ → スキルをえらぶ。マップはシームレス）
const ROGUE_XP = { normal: 1, speedy: 1, tank: 3, slime: 2, mini: 1, boss: 20 }; // 敵の種類ごとの経験値
const ROGUE_SKILL_MAX = 5; // スキルの最大レベル
const ROGUE_CHOICES = 3; // レベルアップでえらべるスキルの数
const XP_BAR = { x: 250, y: 536, w: 290, h: 12 }; // 画面下（必殺ゲージの上）の経験値バー
// ローグライトのスキル（レベル 1〜5。2 人のときは 2 人ともに効く）
const ROGUE_SKILLS = [
  {
    id: 'multi', name: 'マルチショット', mark: '多', color: 0xff9a3c,
    desc: (lv) => ['ビームが 2 本並ぶ（ツイン）', 'うしろにも撃つ', 'よこにも撃つ', 'ビームが長くなる（ロング）', '8 方向に撃つ（全方位）'][lv - 1],
  },
  { id: 'orbit', name: 'えいせい', mark: '衛', color: 0x7ee8ff, desc: (lv) => `まわりを回る玉が ${lv + 1} 個` },
  {
    id: 'thunder', name: 'かみなり', mark: '雷', color: 0xffe14d,
    desc: (lv) => `${(rogueThunderInterval(lv) / 1000).toFixed(1)} 秒ごとに近くの敵へ雷（${lv} 体まで連鎖）`,
  },
  { id: 'speed', name: 'はやあし', mark: '足', color: 0x7dffb0, desc: (lv) => `移動の速さ +${lv * 10}%` },
  { id: 'rapid', name: 'ラピッド', mark: '連', color: 0xff77a8, desc: (lv) => `ビームの連射の間隔 -${lv * 12}%` },
  {
    id: 'bomb', name: 'ばくはつ', mark: '爆', color: 0xff5533,
    desc: (lv) => (lv === 1 ? 'ビームが当たると爆発する' : `爆発の大きさ +${(lv - 1) * 20}%`),
  },
  { id: 'cool', name: 'クールダウン', mark: '冷', color: 0x8fb8ff, desc: (lv) => `キャラのスキルのクールタイム -${lv * 12}%` },
  {
    id: 'regen', name: 'リジェネ', mark: '癒', color: 0xff9ebb,
    desc: (lv) => `${rogueRegenInterval(lv) / 1000} 秒ごとに体力 +1（とったときも +1）`,
  },
];
const ROGUE_HEAL_CHOICE = { id: 'heal', name: '体力 全回復', mark: '♥', color: 0xff5c8a, desc: () => '体力を 5 まで回復する' };
// マルチショットのレベルごとに付くビームの性質（アイテムと同じ種類）
const MULTI_GRANTS = ['twin', 'back', 'side', 'long', 'ring'];

function rogueThunderInterval(lv) { return 4000 - (lv - 1) * 500; }
function rogueRegenInterval(lv) { return 25000 - (lv - 1) * 3000; }
function rogueXpToNext(level) { return 2 + level * 3; }
// レベルに合わせて敵が増える（出てくる間隔・同時に出る数）
function rogueSpawnInterval(level) { return Math.max(380, 1400 - (level - 1) * 80); }
function rogueEnemyMax(level) { return Math.min(30, ENEMY_MAX + (level - 1) * 2); }

// 点 (px, py) と線分 (ax, ay)-(bx, by) の距離
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

// スマホ・タブレットなどタッチ操作の端末かどうか
function isTouchDevice(game) {
  const coarse = typeof window !== 'undefined' && window.matchMedia
    && window.matchMedia('(pointer: coarse)').matches;
  return Boolean(coarse || !game.device.os.desktop);
}

export class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
  }

  // TitleScene から { endless: true } が来たら「時間無制限モード」
  init(data) {
    // { rogue: true } は「ローグライトモード」（時間無制限 + レベルアップ + シームレスなマップ）
    this.rogue = !!(data && data.rogue);
    this.endless = this.rogue || !!(data && data.endless);
    // TitleScene でえらんだキャラ（[1P, 2P]）。無ければ 1P = ねこ、2P = うさぎ
    const chars = data && Array.isArray(data.chars) ? data.chars : [];
    this.charIds = [0, 1].map((i) => (CHARACTER_IDS.includes(chars[i]) ? chars[i] : CHARACTER_IDS[i]));
  }

  create() {
    const { width, height } = this.scale;

    // 今いるエリア（地上マップ 3 × 3。最初は真ん中の「はじまりの草原」）
    this.area = { ...START_AREA };
    this.areaSerial = 0; // エリアを移動するたびに +1（移動前の演出の続きを止める用）
    this.areaChanging = false;
    // マップの大きさ。ローグライトモードは 3 × 3 エリアを 1 枚につなげた広いマップ（カメラがプレイヤーを追いかける）
    this.worldW = this.rogue ? width * WORLD_COLS : width;
    this.worldH = this.rogue ? height * WORLD_ROWS : height;
    this.physics.world.setBounds(0, 0, this.worldW, this.worldH);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, this.worldH);
    const startX = this.rogue ? width * START_AREA.x + width / 2 : width / 2;
    const startY = this.rogue ? height * START_AREA.y + height / 2 : height / 2;
    cam.centerOn(startX, startY);

    // 背景（地上のマップ）
    this.createBackground();

    // pixelfx のドット絵エフェクトを重ねるレイヤー（キャラより手前・UI より奥）
    this.pfx = new PixelFxLayer(this);
    // 敵の見た目（pixelfx の critters をスプライトシートに焼く。2 回目からは使い回し）
    this.bakeEnemyArt();
    // ボス
    this.boss = null;
    this.bossShots = [];
    this.bossWarning = false;
    this.bossCount = 0;
    this.bossTimedDone = false;
    this.bossTimer = BOSS_ENDLESS_FIRST;
    this.nextBossLevel = BOSS_ROGUE_EVERY;

    // 1P（最初からいる）。2P は 2P 用のキーを押すと参加する
    this.players = [this.createPlayer(0, startX, startY, 0)];
    this.beams = [];
    this.enemies = [];
    this.items = [];

    // 入力：1P は 矢印キー + WASD / 2P は IJKL
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.p2Keys = this.input.keyboard.addKeys('I,J,K,L,U,O');
    this.beamKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Z);

    // 必殺技：X キー = 1P / P キー = 2P（ゲージが満タンのときだけ）
    this.cutinActive = false;
    this.gameOver = false;
    this.countdownActive = true; // 3, 2, 1 のカウントダウン中は動けない・敵も出ない
    this.timeLeft = GAME_TIME;
    this.elapsed = 0; // 時間無制限モードで遊んだ時間（ミリ秒）
    this.physics.resume(); // リトライ直後（ゲームオーバーで止めた物理を戻す）
    this.input.keyboard.on('keydown-X', (event) => {
      if (!event.repeat) this.trySpecial(this.players[0]);
    });
    this.input.keyboard.on('keydown-P', (event) => {
      if (event.repeat) return;
      if (!this.players[1]) { this.joinP2(); return; } // 最初の 1 回は参加だけ
      this.trySpecial(this.players[1]);
    });

    // オリジナルスキル：C キー = 1P / H キー = 2P（クールタイムが終わっていれば何度でも）
    this.input.keyboard.on('keydown-C', (event) => {
      if (!event.repeat) this.trySkill(this.players[0]);
    });
    this.input.keyboard.on('keydown-H', (event) => {
      if (event.repeat) return;
      if (!this.players[1]) { this.joinP2(); return; } // 最初の 1 回は参加だけ
      this.trySkill(this.players[1]);
    });

    // スペースキー：1P の色を切り替える / O キー：2P の色を切り替える
    this.input.keyboard.on('keydown-SPACE', (event) => {
      if (event.repeat) return; // 押しっぱなしでは連続で変えない
      this.nextColor(this.players[0]);
    });
    this.input.keyboard.on('keydown-O', (event) => {
      if (event.repeat) return;
      if (!this.players[1]) { this.joinP2(); return; } // 最初の 1 回は参加だけ
      this.nextColor(this.players[1]);
    });

    // シフトキー：押している間だけ速く動く（左シフト = 1P、右シフト = 2P）
    this.input.keyboard.on('keydown', (event) => {
      if (event.code === 'ShiftLeft') this.players[0].shiftDown = true;
      if (event.code === 'ShiftRight') this.joinP2().shiftDown = true;
      if (['KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyU'].includes(event.code)) this.joinP2();
    });
    this.input.keyboard.on('keyup', (event) => {
      if (event.code === 'ShiftLeft') this.players[0].shiftDown = false;
      if (event.code === 'ShiftRight' && this.players[1]) this.players[1].shiftDown = false;
    });
    // ウィンドウからフォーカスが外れたら押しっぱなし扱いを解除
    const onBlur = () => {
      this.players.forEach((p) => { p.shiftDown = false; });
      this.touchBeamDown = false;
    };
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    // リトライ（シーンの再スタート）のときにゲーム全体のイベントを外す
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, onBlur));

    this.touchBeamDown = false;

    this.isTouch = isTouchDevice(this.game);
    const rogueHelp = this.rogue ? (this.isTouch ? '\nレベルアップしたらカードをタップしてスキルをえらぶ' : '\nローグライト: 敵をたおしてレベルアップ → 1 / 2 / 3 キーでスキルをえらぶ') : '';
    const helpText = (this.isTouch
      ? 'スティックで移動（画面の端からとなりのエリアへ）　「加速」で加速　「色」で色チェンジ　「ビーム」で発射　「スキル」でにゃんこ流星群　「必殺」で必殺技'
      : '1P: 矢印/WASD 移動　左シフト 加速　スペース 色　Z ビーム　C スキル　X 必殺\n'
        + '2P(押すと参加): IJKL 移動 右シフト 加速 O 色 U ビーム H スキル P 必殺') + rogueHelp;
    const helpShown = this.rogue ? helpText.replace('（画面の端からとなりのエリアへ）', '') : helpText;

    // スマホのときだけタッチ操作 UI を出す（1P を操作）
    this.stickVector = new Phaser.Math.Vector2(0, 0);
    this.touchDashDown = false;
    if (this.isTouch) this.createTouchControls();

    const help = this.add.text(12, 12, helpShown, {
      fontFamily: 'sans-serif',
      fontSize: '16px',
      color: '#ffffff',
      lineSpacing: 4,
      stroke: '#0b0b1a',
      strokeThickness: 3,
      wordWrap: { width: 600, useAdvancedWrap: true }, // 右上の のこり時間 と重ならない幅
    }).setDepth(50);
    this.scoreText = this.add.text(12, help.y + help.height + 6, '', {
      fontFamily: 'sans-serif',
      fontSize: '16px',
      color: '#ffe27a',
      stroke: '#0b0b1a',
      strokeThickness: 3,
    }).setDepth(50);
    this.updateScoreText();
    this.powerText = this.add.text(12, this.scoreText.y + 22, '', {
      fontFamily: 'sans-serif',
      fontSize: '15px',
      color: '#ffffff',
      stroke: '#0b1030',
      strokeThickness: 3,
      wordWrap: { width: 700, useAdvancedWrap: true }, // 右上のミニマップと重ならない幅
    }).setDepth(50);

    // 必殺ゲージ（画面下）とカットイン演出の準備
    this.createSpecialUI();

    // 体力ハート（「たおした敵」の下）・ダメージ時の赤いフラッシュ
    this.createHpUI();

    // テスト用パネル（右上の「テスト」ボタン / T キー）
    this.createTestUI();

    // 敵：一定間隔で画面の端から出てくる
    this.time.addEvent({
      delay: ENEMY_SPAWN_INTERVAL,
      loop: true,
      callback: () => {
        if (this.rogue) return; // ローグライトモードはレベルに合わせて update の中で出す（rogueSpawn）
        if (this.enemies.length < ENEMY_MAX && !this.cutinActive && !this.gameOver && !this.countdownActive
          && !this.areaChanging) this.spawnEnemy();
      },
    });

    // のこり時間・スコア（右上）とカウントダウン
    this.createTimerUI();
    this.createMinimap();
    if (this.rogue) this.createRogue();
    this.cameras.main.fadeIn(250, 0, 0, 0);
    this.startCountdown();
  }

  // 今カメラに映っている範囲（ワールド座標）。ふつうのモードはいつも 0, 0, 800, 600
  view() {
    const cam = this.cameras.main;
    return { x: cam.scrollX, y: cam.scrollY, w: this.scale.width, h: this.scale.height };
  }

  // ===== ローグライトモード =====

  createRogue() {
    this.level = 1;
    this.xp = 0;
    this.pendingLevelUps = 0;
    this.levelUpActive = false;
    this.rogueSkills = {}; // { スキルの id: レベル }（2 人のときは 2 人で共通）
    this.rogueGrants = new Set(); // スキルで付いたビームの性質（アイテムと同じ種類。ずっと続く）
    this.rogueSpawnAcc = 0;
    // UI（カメラが動いても画面に固定する。depth 50〜52 と 100 以上は UI として扱う → fixUiToScreen）
    this.events.on('prerender', this.fixUiToScreen, this);
    const font = { fontFamily: 'sans-serif', stroke: '#0b1030', strokeThickness: 3 };
    this.xpFrame = this.add.rectangle(XP_BAR.x, XP_BAR.y, XP_BAR.w, XP_BAR.h, 0x0b1030, 0.75)
      .setOrigin(0, 0.5).setStrokeStyle(2, 0xffffff, 0.8).setDepth(50);
    this.xpFill = this.add.rectangle(XP_BAR.x + 2, XP_BAR.y, 0, XP_BAR.h - 4, 0x7ee8ff).setOrigin(0, 0.5).setDepth(51);
    this.xpText = this.add.text(XP_BAR.x + XP_BAR.w / 2, XP_BAR.y, '', { ...font, fontSize: '11px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5).setDepth(52);
    this.levelText = this.add.text(XP_BAR.x - 6, XP_BAR.y, '', { ...font, fontSize: '17px', fontStyle: 'bold', color: '#7ee8ff' })
      .setOrigin(1, 0.5).setDepth(52);
    this.rogueSkillText = this.add.text(788, 184, '', {
      ...font, fontSize: '13px', fontStyle: 'bold', color: '#ffffff', align: 'right', lineSpacing: 2,
    }).setOrigin(1, 0).setDepth(50);
    // レベルアップのカード：1 / 2 / 3 キー（クリック・タップでも）
    ['ONE', 'TWO', 'THREE'].forEach((k, i) => this.input.keyboard.on(`keydown-${k}`, (event) => {
      if (!event.repeat) this.chooseLevelUp(i);
    }));
    this.updateRogueUI();
  }

  // UI を画面に固定する（カメラがスクロールしても動かない）
  fixUiToScreen() {
    this.children.list.forEach((o) => {
      if (o.scrollFactorX !== 0 && (o.depth >= 100 || (o.depth >= 50 && o.depth < 60))) o.setScrollFactor(0);
    });
  }

  rogueLv(id) {
    return (this.rogueSkills && this.rogueSkills[id]) || 0;
  }

  // アイテムの効果 + ローグライトのスキルで付いた効果
  hasEffect(player, type) {
    return this.hasPower(player, type) || (this.rogueGrants ? this.rogueGrants.has(type) : false);
  }

  updateRogueUI() {
    if (!this.rogue) return;
    const need = rogueXpToNext(this.level);
    this.levelText.setText(`Lv ${this.level}`);
    this.xpText.setText(`けいけんち ${this.xp} / ${need}`);
    this.xpFill.setSize(((XP_BAR.w - 4) * Math.min(1, this.xp / need)), XP_BAR.h - 4);
    const lines = ROGUE_SKILLS.filter((sk) => this.rogueLv(sk.id) > 0)
      .map((sk) => `${sk.name} Lv${this.rogueLv(sk.id)}${this.rogueLv(sk.id) >= ROGUE_SKILL_MAX ? '(MAX)' : ''}`);
    this.rogueSkillText.setText(lines.length ? ['スキル', ...lines].join('\n') : '');
  }

  // 敵をたおしたら経験値。たまったらレベルアップ（いくつか同時に上がったら順番にえらぶ）
  addXp(n) {
    if (!this.rogue || this.gameOver) return;
    this.xp += n;
    while (this.xp >= rogueXpToNext(this.level)) {
      this.xp -= rogueXpToNext(this.level);
      this.level += 1;
      this.pendingLevelUps += 1;
    }
    this.updateRogueUI();
  }

  // レベルアップ画面を開く（ゲームは止まる）。まだ MAX でないスキルから 3 つ（足りなければ「体力 全回復」）
  openLevelUp() {
    this.pendingLevelUps -= 1;
    this.levelUpActive = true;
    this.levelUpStart = this.time.now;
    this.physics.pause();
    this.time.paused = true; // 流れ星などの予約もいったん止める
    this.players.forEach((p) => p.rect.body.setVelocity(0, 0));
    const pool = Phaser.Utils.Array.Shuffle(ROGUE_SKILLS.filter((sk) => this.rogueLv(sk.id) < ROGUE_SKILL_MAX));
    const choices = pool.slice(0, ROGUE_CHOICES);
    while (choices.length < ROGUE_CHOICES) choices.push(ROGUE_HEAL_CHOICE);
    this.levelUpChoices = choices;

    const { width, height } = this.scale;
    const objs = [];
    const shade = this.add.rectangle(width / 2, height / 2, width, height, 0x0b1030, 0.6).setDepth(280).setInteractive();
    objs.push(shade);
    const title = this.add.text(width / 2, 112, `レベルアップ！  Lv ${this.level - this.pendingLevelUps}`, {
      fontFamily: 'sans-serif', fontSize: '40px', fontStyle: 'bold', color: '#7ee8ff', stroke: '#1d1d33', strokeThickness: 8,
    }).setOrigin(0.5).setDepth(282).setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 300, ease: 'Back.Out' });
    objs.push(title);
    objs.push(this.add.text(width / 2, 160, this.isTouch ? 'スキルをえらんでね（タップ）' : 'スキルをえらんでね（1 / 2 / 3 キー・クリック）', {
      fontFamily: 'sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#1d1d33', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(282));
    choices.forEach((sk, i) => {
      const cx = width / 2 + (i - 1) * 245;
      const cy = 340;
      const lv = sk.id === 'heal' ? 0 : this.rogueLv(sk.id);
      const card = this.add.rectangle(cx, cy, 220, 250, 0xfffaf0, 0.97).setStrokeStyle(5, sk.color).setDepth(281)
        .setInteractive({ useHandCursor: true });
      card.on('pointerover', () => card.setFillStyle(0xfff1c9, 1));
      card.on('pointerout', () => card.setFillStyle(0xfffaf0, 0.97));
      card.on('pointerdown', () => this.chooseLevelUp(i));
      const parts = [
        card,
        this.add.text(cx - 96, cy - 112, `${i + 1}`, {
          fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#9a8f86',
        }).setDepth(282),
        this.add.circle(cx, cy - 62, 34, sk.color).setStrokeStyle(4, 0xffffff).setDepth(282),
        this.add.text(cx, cy - 62, sk.mark, {
          fontFamily: 'sans-serif', fontSize: '32px', fontStyle: 'bold', color: '#ffffff', stroke: '#1d1d33', strokeThickness: 5,
        }).setOrigin(0.5).setDepth(283),
        this.add.text(cx, cy - 6, sk.name, {
          fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#33203a',
        }).setOrigin(0.5).setDepth(282),
        this.add.text(cx, cy + 26, sk.id === 'heal' ? '' : (lv === 0 ? 'NEW!  Lv 1' : `Lv ${lv} → ${lv + 1}`), {
          fontFamily: 'sans-serif', fontSize: '17px', fontStyle: 'bold', color: lv === 0 ? '#ff4f8b' : '#2a7de1',
        }).setOrigin(0.5).setDepth(282),
        this.add.text(cx, cy + 70, sk.desc(lv + 1), {
          fontFamily: 'sans-serif', fontSize: '15px', color: '#33203a', align: 'center',
          wordWrap: { width: 190, useAdvancedWrap: true },
        }).setOrigin(0.5).setDepth(282),
      ];
      parts.forEach((o) => { o.setAlpha(0); o.y += 30; });
      this.tweens.add({ targets: parts, alpha: 1, y: '-=30', duration: 260, delay: 80 + i * 90, ease: 'Back.Out' });
      objs.push(...parts);
    });
    this.levelUpObjs = objs;
    // うっかり連打でえらばないよう、少しだけ待ってから受け付ける
    this.levelUpReadyAt = this.time.now + 350;
  }

  chooseLevelUp(i) {
    if (!this.levelUpActive || this.time.now < this.levelUpReadyAt) return;
    const sk = this.levelUpChoices[i];
    if (!sk) return;
    if (sk.id === 'heal') {
      this.players.forEach((p) => { if (!p.down) this.healPlayer(p, { x: p.rect.x, y: p.rect.y, heal: PLAYER_MAX_HP, destroy() {} }); });
    } else {
      const lv = this.rogueLv(sk.id) + 1;
      this.rogueSkills[sk.id] = lv;
      if (sk.id === 'multi') MULTI_GRANTS.slice(0, lv).forEach((t) => this.rogueGrants.add(t));
      if (sk.id === 'bomb') this.rogueGrants.add('explode');
      if (sk.id === 'regen') {
        this.players.forEach((p) => {
          if (!p.down) this.healPlayer(p, { x: p.rect.x, y: p.rect.y, heal: 1, destroy() {} });
          p.nextRegenAt = this.time.now + rogueRegenInterval(lv);
        });
      }
    }
    this.levelUpObjs.forEach((o) => o.destroy());
    this.levelUpObjs = null;
    // 止めていた時間の分だけ、時間で切れるもの（アイテム効果・クールタイム・凍る時間など）をのばす
    const paused = this.time.now - this.levelUpStart;
    this.players.forEach((p) => {
      Object.keys(p.powers).forEach((t) => { if (p.powers[t] !== Infinity) p.powers[t] += paused; });
      p.skillReadyAt += paused;
      p.invincibleUntil += paused;
      p.guardUntil += paused;
      if (p.nextThunderAt) p.nextThunderAt += paused;
      if (p.nextRegenAt && sk.id !== 'regen') p.nextRegenAt += paused;
    });
    this.items.forEach((it) => { it.expireAt += paused; });
    this.enemies.forEach((e) => { if (e.frozenUntil) e.frozenUntil += paused; });
    this.levelUpActive = false;
    this.time.paused = false;
    this.physics.resume();
    // スキル名をプレイヤーの頭の上に出す
    const p1 = this.players[0];
    const shout = this.add.text(p1.rect.x, p1.rect.y - 50, sk.id === 'heal' ? sk.name : `${sk.name} Lv${this.rogueLv(sk.id)}!`, {
      fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold',
      color: Phaser.Display.Color.IntegerToColor(sk.color).rgba, stroke: '#1d1d33', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: shout, y: shout.y - 40, alpha: 0, duration: 900, delay: 400, onComplete: () => shout.destroy() });
    this.updateRogueUI();
  }

  // ローグライトモードの毎フレームの処理（カメラ・エリア・敵の出現・かみなり・リジェネ）
  updateRogue(time, delta) {
    // カメラ：生きているプレイヤーの真ん中を追いかける（2 人のときは画面から出ないようにする）
    const alive = this.players.filter((p) => !p.down);
    const list = alive.length ? alive : this.players;
    const tx = list.reduce((s2, p) => s2 + p.rect.x, 0) / list.length;
    const ty = list.reduce((s2, p) => s2 + p.rect.y, 0) / list.length;
    const cam = this.cameras.main;
    const k = Math.min(1, delta * 0.012);
    const { width, height } = this.scale;
    cam.setScroll(
      Phaser.Math.Clamp(cam.scrollX + (tx - width / 2 - cam.scrollX) * k, 0, this.worldW - width),
      Phaser.Math.Clamp(cam.scrollY + (ty - height / 2 - cam.scrollY) * k, 0, this.worldH - height),
    );
    // 今いるエリア（1P の位置）。新しいエリアに入ったら名前を出す
    const p1 = this.players[0];
    const ax = Phaser.Math.Clamp(Math.floor(p1.rect.x / width), 0, WORLD_COLS - 1);
    const ay = Phaser.Math.Clamp(Math.floor(p1.rect.y / height), 0, WORLD_ROWS - 1);
    if (ax !== this.area.x || ay !== this.area.y) {
      this.area = { x: ax, y: ay };
      this.visited.add(`${ax},${ay}`);
      this.updateMinimap();
      this.showAreaName();
    }
    if (this.cutinActive) return;
    // 敵：レベルが上がるほど早く・たくさん出る。画面から遠くはなれた敵は消す
    this.rogueSpawnAcc += delta;
    const interval = rogueSpawnInterval(this.level);
    if (this.rogueSpawnAcc >= interval) {
      this.rogueSpawnAcc -= interval;
      if (this.enemies.length < rogueEnemyMax(this.level)) this.spawnEnemy();
    }
    const v = this.view();
    this.enemies.forEach((e) => {
      if (!e.dead && !e.boss && (e.x < v.x - 500 || e.x > v.x + v.w + 500 || e.y < v.y - 500 || e.y > v.y + v.h + 500)) {
        e.dead = true;
        e.destroy();
      }
    });
    this.enemies = this.enemies.filter((e) => !e.dead);
    // かみなり・リジェネ（スキル）
    const thunder = this.rogueLv('thunder');
    const regen = this.rogueLv('regen');
    this.players.forEach((p) => {
      if (p.down) return;
      if (thunder > 0) {
        if (!p.nextThunderAt) p.nextThunderAt = time + rogueThunderInterval(thunder);
        if (time >= p.nextThunderAt) {
          p.nextThunderAt = time + rogueThunderInterval(thunder);
          this.rogueThunder(p, thunder);
        }
      }
      if (regen > 0) {
        if (!p.nextRegenAt) p.nextRegenAt = time + rogueRegenInterval(regen);
        if (time >= p.nextRegenAt) {
          p.nextRegenAt = time + rogueRegenInterval(regen);
          if (p.hp < PLAYER_MAX_HP) this.healPlayer(p, { x: p.rect.x, y: p.rect.y, heal: 1, destroy() {} });
        }
      }
    });
  }

  // かみなり：画面の中の近い敵に空から雷が落ち、lv 体まで連鎖する
  rogueThunder(player, lv) {
    const v = this.view();
    let fx = player.rect.x;
    let fy = player.rect.y - 400; // 1 体目は空から
    let range = 420;
    for (let i = 0; i < lv; i += 1) {
      let target = null;
      let best = range;
      const ox = i === 0 ? player.rect.x : fx;
      const oy = i === 0 ? player.rect.y : fy;
      this.enemies.forEach((e) => {
        if (e.dead || e.x < v.x || e.x > v.x + v.w || e.y < v.y || e.y > v.y + v.h) return;
        const d = Phaser.Math.Distance.Between(ox, oy, e.x, e.y);
        if (d < best) { best = d; target = e; }
      });
      if (!target) return;
      this.pfx.play(zapHit, target.x, target.y, {
        angle: Math.atan2(target.y - fy, target.x - fx), seed: Phaser.Math.Between(1, 99999),
      });
      if (i === 0) this.cameras.main.shake(90, 0.004);
      fx = target.x;
      fy = target.y;
      range = CHAIN_RANGE;
      this.defeatEnemy(target, player);
    }
  }

  // 右上（テストボタンの下）に のこり時間 と SCORE を出す
  createTimerUI() {
    const font = { fontFamily: 'sans-serif', stroke: '#0b1030', strokeThickness: 4 };
    this.timerText = this.add.text(788, 46, '', {
      ...font, fontSize: '24px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(1, 0).setDepth(50);
    this.totalScoreText = this.add.text(788, 78, '', {
      ...font, fontSize: '20px', fontStyle: 'bold', color: '#ffe27a',
    }).setOrigin(1, 0).setDepth(50);
    this.updateTimerUI();
  }

  // 1:23.4 のような表示
  formatTime(ms) {
    const total = Math.max(0, ms) / 1000;
    const m = Math.floor(total / 60);
    const sec = total - m * 60;
    return m > 0 ? `${m}:${sec.toFixed(1).padStart(4, '0')}` : `${sec.toFixed(1)} 秒`;
  }

  totalScore() {
    return this.players.reduce((sum, p) => sum + p.score, 0) * SCORE_PER_ENEMY;
  }

  updateTimerUI() {
    if (!this.timerText) return;
    if (this.endless) {
      // 時間無制限モード：あそんだ時間を表示（時間切れなし）
      this.timerText.setText(`∞ むせいげん  ${this.formatTime(this.elapsed)}`);
      this.timerText.setColor('#ffffff');
    } else {
      const sec = Math.max(0, this.timeLeft) / 1000;
      this.timerText.setText(`のこり ${sec.toFixed(1)} 秒`);
      this.timerText.setColor(sec <= 5 ? '#ff4466' : '#ffffff');
    }
    this.totalScoreText.setText(`SCORE ${this.totalScore()}`);
  }

  // 画面中央に 3 → 2 → 1 → START! を出してからゲーム開始
  startCountdown() {
    const { width, height } = this.scale;
    const shade = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.35).setDepth(250);
    const text = this.add.text(width / 2, height / 2, '', {
      fontFamily: 'sans-serif', fontSize: '140px', fontStyle: 'bold', color: '#ffe27a',
      stroke: '#ff77a8', strokeThickness: 12,
    }).setOrigin(0.5).setDepth(251);
    const show = (label, color) => {
      text.setText(label).setColor(color).setScale(1.8).setAlpha(1);
      this.tweens.add({ targets: text, scale: 1, duration: 350, ease: 'Back.Out' });
      this.tweens.add({ targets: text, alpha: 0, duration: 250, delay: 700 });
    };
    ['3', '2', '1'].forEach((n, i) => this.time.delayedCall(i * 1000, () => show(n, '#ffe27a')));
    this.time.delayedCall(3000, () => {
      show('START!', '#7affb0');
      this.countdownActive = false;
      this.tweens.add({ targets: shade, alpha: 0, duration: 300, onComplete: () => shade.destroy() });
      this.time.delayedCall(1000, () => text.destroy());
    });
  }

  // プレイヤーを 1 人作る（当たり判定の四角 + 可愛いキャラの見た目）
  createPlayer(index, x, y, colorIndex) {
    // 当たり判定（32 × 32 の四角。見た目は可愛いキャラで、こちらは非表示）
    const rect = this.add.rectangle(x, y, PLAYER_SIZE, PLAYER_SIZE, PLAYER_COLORS[colorIndex]);
    rect.setVisible(false);
    this.physics.add.existing(rect);
    rect.body.setCollideWorldBounds(true);
    const player = {
      index,
      rect,
      colorIndex,
      cute: null,
      facing: 0, // 顔の向き（-1 左 〜 1 右）
      aimDir: new Phaser.Math.Vector2(index === 1 ? -1 : 1, 0), // 1P は右、2P は左向きから
      lastBeamTime: -Infinity,
      shiftDown: false,
      dash: false,
      score: 0,
      special: 0, // 必殺ゲージ（0〜SPECIAL_MAX）
      skillReadyAt: 0, // この時刻からスキルが使える（クールタイム）
      char: getCharacter(this.charIds[index]), // えらんだキャラ（スキルが違う）
      guardUntil: 0, // スキルの動きの間はダメージを受けない（点滅はしない）
      dashUntil: 0, // いぬの突進中
      dashDir: null,
      hopOffset: 0, // うさぎのジャンプの高さ（見た目だけ）
      moveX: 0, // 今押している移動の向き（エリア移動の判定用）
      moveY: 0,
      hp: PLAYER_MAX_HP, // 体力（0 でダウン）
      invincibleUntil: 0, // この時刻までは無敵（ダメージ直後）
      down: false, // 体力 0 でダウン中
      label: null,
      powers: {}, // 持っているアイテム効果 { 種類: 効果が切れる時刻 }（重ねがけ可。テストで付けたものは Infinity）
      sats: null, // えいせいの玉
    };
    player.cute = this.createCuteCharacter(x, y, PLAYER_COLORS[colorIndex], player.char.id);
    // 2 人で遊んでいるときに見分けられるよう頭の上に「1P」「2P」を出す
    player.label = this.add.text(x, y - 34, `${index + 1}P`, {
      fontFamily: 'sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#1d1d33',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(11).setVisible(index > 0);
    return player;
  }

  // 2P を参加させる（まだいなければ作る）。2P を返す
  joinP2() {
    if (this.players[1]) return this.players[1];
    const { width, height } = this.scale;
    // ローグライトモードは 1P のとなりに出る
    const p1 = this.players[0];
    const p2x = this.rogue ? Phaser.Math.Clamp(p1.rect.x + 80, 20, this.worldW - 20) : width / 2 + 80;
    const p2y = this.rogue ? p1.rect.y : height / 2;
    const p2 = this.createPlayer(1, p2x, p2y, P2_START_COLOR_INDEX);
    this.players.push(p2);
    this.players[0].label.setVisible(true);
    this.updateSpecialUI();
    this.updateHpUI();
    this.tweens.add({ targets: p2.cute.container, scale: { from: 0, to: 1 }, duration: 300, ease: 'Back.Out' });
    this.updateScoreText();
    return p2;
  }

  // 可愛いキャラの見た目を作る（キャラごとの耳など。src/characters.js）
  createCuteCharacter(x, y, color, charId) {
    return pixelateCharacter(buildCuteCharacter(this, x, y, color, charId));
  }

  // 色を次に切り替える（スペース / O キー・「色」ボタン共通）
  nextColor(player) {
    player.colorIndex = (player.colorIndex + 1) % PLAYER_COLORS.length;
    const color = PLAYER_COLORS[player.colorIndex];
    player.rect.setFillStyle(color);
    player.cute.body.setFillStyle(color);
    player.cute.ears.forEach((ear) => ear.setFillStyle(color));
    // 色が変わったらぴょこっと弾む
    this.tweens.add({ targets: player.cute.body, scale: { from: 1.2, to: 1 }, duration: 200, ease: 'Back.Out' });
    // 新しい色のキラッ（pixelfx の collect-burst。原点は光の中心の 30 ドット下なので、その分ずらす）
    this.pfx.play(collectBurst, player.rect.x, player.rect.y + 30 * PIXEL_SCALE, { palette: rampFrom(color) });
  }

  // 見た目のキャラを当たり判定の位置に合わせ、動きに応じてぴょこぴょこさせる
  updateCuteCharacter(player, vx, vy, time) {
    const { container, face } = player.cute;
    container.setPosition(player.rect.x, player.rect.y);
    const moving = vx !== 0 || vy !== 0;
    if (moving) {
      // 歩くたびに弾む（上下 + ちょっと潰れる）
      const t = time * (player.dash ? 0.03 : 0.02) + player.index;
      const hop = Math.abs(Math.sin(t));
      container.y -= hop * 4;
      container.scaleX = 1 + (1 - hop) * 0.08;
      container.scaleY = 1 - (1 - hop) * 0.08;
      container.angle = Math.sin(t) * 6;
    } else {
      // 止まっているときはゆっくり呼吸
      const b = Math.sin(time * 0.004 + player.index) * 0.03;
      container.scaleX = 1 - b;
      container.scaleY = 1 + b;
      container.angle = 0;
    }
    // うさぎのジャンプ中は上に浮かぶ / ペンギンのつばさはパタパタ
    if (player.hopOffset) container.y -= player.hopOffset;
    if (player.cute.wings) {
      const flap = Math.sin(time * (moving ? 0.03 : 0.008) + player.index) * (moving ? 18 : 6);
      player.cute.wings[0].setAngle(20 + flap);
      player.cute.wings[1].setAngle(-20 - flap);
    }
    // 進む方向に顔を向ける
    const targetFacing = vx === 0 ? 0 : Math.sign(vx);
    player.facing += (targetFacing - player.facing) * 0.2;
    face.x = player.facing * 3;
    face.y = 2 + (vy > 0 ? 1.5 : vy < 0 ? -1.5 : 0);
    // 敵に触れている間は痛そうな顔 + ぷるぷる震える
    const touching = this.enemies.filter((e) => !e.dead
      && Phaser.Math.Distance.Between(e.x, e.y, player.rect.x, player.rect.y) < e.r + HURT_MARGIN);
    if (touching.length && !player.down) this.damagePlayer(player, touching, time);
    const hurt = player.down || touching.length > 0;
    this.setHurtFace(player.cute, hurt);
    // 無敵中はチカチカ点滅（ダメージを受けた合図）
    if (player.down) container.setAlpha(0.4);
    else if (time < player.invincibleUntil) container.setAlpha(Math.floor(time / 80) % 2 ? 0.25 : 1);
    else container.setAlpha(1);
    if (hurt && !player.down) {
      container.x += Math.sin(time * 0.09) * 1.5;
      player.cute.sweat.y = Math.sin(time * 0.012) * 1.5;
    }
    player.label.setPosition(player.rect.x, container.y + (player.char.labelY || -34));
  }

  // ふつうの顔 ⇔ 痛そうな顔 の切り替え
  setHurtFace(cute, hurt) {
    if (cute.hurt === hurt) return;
    cute.hurt = hurt;
    cute.hurtFace.setVisible(hurt);
    cute.mouth.setVisible(!hurt);
    cute.eyes.forEach((e) => e.setVisible(!hurt));
    cute.highlights.forEach((h) => h.setAlpha(hurt ? 0 : 1));
    cute.cheeks.forEach((ch) => ch.setFillStyle(hurt ? 0xff3355 : 0xff6f91, hurt ? 0.9 : 0.7));
    if (hurt) this.tweens.add({ targets: cute.body, scale: { from: 0.85, to: 1 }, duration: 160, ease: 'Back.Out' });
  }

  // スマホ用：バーチャルスティック + 「色」「加速」「ビーム」ボタン（1P を操作）
  createTouchControls() {
    // 指 2 本以上の同時操作（移動しながら加速など）に対応
    this.input.addPointer(2);

    const depth = 100;
    this.add.circle(STICK_X, STICK_Y, STICK_RADIUS, 0xffffff, 0.15)
      .setStrokeStyle(3, 0xffffff, 0.4).setDepth(depth);
    this.stickKnob = this.add.circle(STICK_X, STICK_Y, STICK_KNOB_RADIUS, 0xffffff, 0.45)
      .setDepth(depth + 1);
    this.stickPointerId = null;

    const makeButton = ({ x, y }, label) => {
      const btn = this.add.circle(x, y, BUTTON_RADIUS, 0xffffff, 0.2)
        .setStrokeStyle(3, 0xffffff, 0.5).setDepth(depth).setInteractive();
      this.add.text(x, y, label, { fontFamily: 'sans-serif', fontSize: '20px', color: '#ffffff' })
        .setOrigin(0.5).setDepth(depth + 1);
      return btn;
    };

    const colorBtn = makeButton(COLOR_BUTTON, '色');
    colorBtn.on('pointerdown', () => {
      colorBtn.setFillStyle(0xffffff, 0.45);
      this.nextColor(this.players[0]);
    });
    const releaseColor = () => colorBtn.setFillStyle(0xffffff, 0.2);
    colorBtn.on('pointerup', releaseColor);
    colorBtn.on('pointerout', releaseColor);

    const dashBtn = makeButton(DASH_BUTTON, '加速');
    this.dashPointerId = null;
    dashBtn.on('pointerdown', (pointer) => {
      this.dashPointerId = pointer.id;
      this.touchDashDown = true;
      dashBtn.setFillStyle(0xffffff, 0.45);
    });
    this.dashBtn = dashBtn;

    const beamBtn = makeButton(BEAM_BUTTON, 'ビーム');
    this.beamPointerId = null;
    beamBtn.on('pointerdown', (pointer) => {
      this.beamPointerId = pointer.id;
      this.touchBeamDown = true;
      beamBtn.setFillStyle(0xffffff, 0.45);
    });
    this.beamBtn = beamBtn;

    const skillBtn = makeButton(SKILL_BUTTON, 'スキル');
    skillBtn.on('pointerdown', () => this.trySkill(this.players[0]));
    this.skillBtn = skillBtn;

    const specialBtn = makeButton(SPECIAL_BUTTON, '必殺');
    specialBtn.on('pointerdown', () => this.trySpecial(this.players[0]));
    this.specialBtn = specialBtn;

    // スティック：画面の左半分（ボタン以外）を触ると反応
    this.input.on('pointerdown', (pointer, over) => {
      if (this.stickPointerId !== null || over.length > 0) return;
      if (pointer.x > this.scale.width / 2) return;
      this.stickPointerId = pointer.id;
      this.updateStick(pointer);
    });
    this.input.on('pointermove', (pointer) => {
      if (pointer.id === this.stickPointerId) this.updateStick(pointer);
    });
    const release = (pointer) => {
      if (pointer.id === this.stickPointerId) this.resetStick();
      if (pointer.id === this.dashPointerId) this.releaseDash();
      if (pointer.id === this.beamPointerId) this.releaseBeam();
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    const onBlur = () => {
      this.resetStick();
      this.releaseDash();
      this.releaseBeam();
    };
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, onBlur));
  }

  releaseBeam() {
    this.beamPointerId = null;
    this.touchBeamDown = false;
    if (this.beamBtn) this.beamBtn.setFillStyle(0xffffff, 0.2);
  }

  hasPower(player, type) {
    return player.powers[type] !== undefined;
  }

  // ビームを撃つ（持っているアイテム効果をすべて重ねて反映する）
  fireBeam(player) {
    if (player.down || this.gameOver || this.countdownActive) return;
    const has = (t) => this.hasEffect(player, t);
    const base = Math.atan2(player.aimDir.y, player.aimDir.x);
    // 撃つ向き：全方位 > （正面 + うしろ + よこ）。散弾はそれぞれを 3 方向に広げる
    let dirs;
    if (has('ring')) {
      dirs = Array.from({ length: RING_DIRS }, (_, i) => base + (Math.PI * 2 * i) / RING_DIRS);
    } else {
      dirs = [base];
      if (has('back')) dirs.push(base + Math.PI);
      if (has('side')) dirs.push(base - Math.PI / 2, base + Math.PI / 2);
    }
    if (has('spread')) dirs = dirs.flatMap((a) => SPREAD_ANGLES.map((d) => a + Phaser.Math.DegToRad(d)));
    // うさぎの通常こうげき：1 方向につき 2 発を V 字に
    if (player.char.attack === 'twin') dirs = dirs.flatMap((a) => [a - TWIN_SPLIT / 2, a + TWIN_SPLIT / 2]);
    const offsets = has('twin') ? [-TWIN_OFFSET, TWIN_OFFSET] : [0];
    const opts = this.beamOptions(player);
    dirs.forEach((a) => offsets.forEach((o) => {
      if (this.beams.length < MAX_BEAMS) this.createBeam(player, a, opts, o);
    }));
    // 発射の反動でキャラがちょっと縮む
    this.tweens.add({ targets: player.cute.body, scale: { from: 0.9, to: 1 }, duration: 120 });
  }

  // 1 本ごとのビームの性質（アイテム効果の組み合わせ）
  // キャラごとの通常こうげき（player.char.attack）の性質も、ここでアイテム効果と重ねる
  beamOptions(player) {
    const has = (t) => this.hasEffect(player, t);
    const homing = has('homing');
    const attack = player.char.attack || 'laser';
    // 弾の速さの倍率：うさぎの光の玉・ペンギンの氷の玉は少しゆっくり
    const attackSpeed = { twin: 0.85, ice: 0.72 }[attack] || 1;
    return {
      attack,
      chill: attack === 'ice',
      homing,
      pierce: has('pierce') || attack === 'boomerang',
      wave: has('wave'),
      bounce: has('bounce'),
      explode: has('explode'),
      split: has('split'),
      chain: has('chain'),
      freeze: has('freeze'),
      rainbow: has('rainbow'),
      boomerang: has('boomerang') || attack === 'boomerang',
      scale: has('big') ? BIG_SCALE : 1,
      length: has('long') ? BEAM_LENGTH * LONG_MULT : BEAM_LENGTH,
      speed: (homing ? HOMING_SPEED : BEAM_SPEED) * (has('fast') ? FAST_MULT : 1) * attackSpeed,
    };
  }

  // ビームを 1 本作る（そのプレイヤーの今の色・指定した向き）
  // offset: 進行方向に対して横にずらす量 / x, y: 発射位置（省略時はプレイヤーの前）
  createBeam(player, angle, opts, offset = 0, x = null, y = null) {
    const color = PLAYER_COLORS[player.colorIndex];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const startX = x ?? player.rect.x + cos * 22 - sin * offset;
    const startY = y ?? player.rect.y + sin * 22 + cos * offset;
    const len = opts.length;
    // 見た目は pixelfx の弾。container は位置と当たり判定用
    //   ねこ: laser-bolt / うさぎ: 小さな plasma-shot / いぬ: 回る energy-disc / ペンギン: 氷色の plasma-shot / 巨大弾: 大きな plasma-shot
    const beam = this.add.container(startX, startY).setRotation(angle).setScale(opts.scale);
    beam.palette = rampFrom(color);
    beam.headOffset = (opts.length * opts.scale) / 2;
    const seed = Phaser.Math.Between(1, 99999);
    const attack = opts.attack || 'laser';
    if (opts.scale > 1.5) {
      beam.fx = this.pfx.play(plasmaShot, startX, startY, { palette: beam.palette, size: Math.round(4 * opts.scale), angle, seed });
    } else if (attack === 'twin') {
      beam.fx = this.pfx.play(plasmaShot, startX, startY, { palette: beam.palette, size: Math.round(3 * opts.scale), angle, seed });
    } else if (attack === 'boomerang') {
      beam.headOffset = 0;
      beam.fx = this.pfx.play(energyDisc, startX, startY, { palette: beam.palette, size: Math.round(6 * opts.scale), angle, seed });
    } else if (attack === 'ice') {
      // 氷の玉：プレイヤーの色に水色をまぜる
      const icy = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.IntegerToColor(color), Phaser.Display.Color.IntegerToColor(0x9bdcff), 100, 55,
      );
      beam.palette = rampFrom(Phaser.Display.Color.GetColor(icy.r, icy.g, icy.b));
      beam.fx = this.pfx.play(plasmaShot, startX, startY, { palette: beam.palette, size: Math.round(4 * opts.scale), angle, seed });
    } else {
      beam.fx = this.pfx.play(laserBolt, startX, startY, {
        palette: beam.palette, length: Math.max(6, Math.round((opts.length * opts.scale) / PIXEL_SCALE)), angle, seed,
      });
    }
    beam.fx.move(startX + cos * beam.headOffset, startY + sin * beam.headOffset, angle);
    beam.opts = opts;
    beam.bx = startX; // ウェーブの揺れを除いた本来の位置
    beam.by = startY;
    beam.vx = cos * opts.speed;
    beam.vy = sin * opts.speed;
    beam.age = 0;
    beam.bounces = 0;
    beam.returning = false;
    beam.hitSet = null; // つらぬく弾が同じ敵（ボス・いぬのブーメラン）に何度も当たらないように覚えておく
    beam.owner = player;
    this.beams.push(beam);
    return beam;
  }

  // ビームを消す（pixelfx の弾も一緒に消す）
  killBeam(beam) {
    beam.fx.remove();
    beam.destroy();
  }

  // にじ色弾のパレット（色相ごとに 1 回だけ作る）
  rainbowPalette(step) {
    if (!this.rainbowPalettes) {
      this.rainbowPalettes = Array.from({ length: RAINBOW_STEPS },
        (_, i) => rampFrom(Phaser.Display.Color.HSVToRGB(i / RAINBOW_STEPS, 1, 1).color));
    }
    return this.rainbowPalettes[step % RAINBOW_STEPS];
  }

  // ビームの向きを target のほうへ少しずつ曲げる
  turnBeamToward(beam, tx, ty, rate, delta) {
    const current = Math.atan2(beam.vy, beam.vx);
    const wanted = Math.atan2(ty - beam.by, tx - beam.bx);
    const diff = Phaser.Math.Angle.Wrap(wanted - current);
    const maxTurn = rate * delta / 1000;
    const next = current + Phaser.Math.Clamp(diff, -maxTurn, maxTurn);
    beam.vx = Math.cos(next) * beam.opts.speed;
    beam.vy = Math.sin(next) * beam.opts.speed;
  }

  // ホーミング弾：いちばん近い敵のほうへ少しずつ曲がる
  steerHomingBeam(beam, delta) {
    let target = null;
    let best = Infinity;
    this.enemies.forEach((enemy) => {
      if (enemy.dead) return;
      const d = Phaser.Math.Distance.Between(beam.bx, beam.by, enemy.x, enemy.y);
      if (d < best) { best = d; target = enemy; }
    });
    if (target) this.turnBeamToward(beam, target.x, target.y, HOMING_TURN_RATE, delta);
  }

  updateBeams(time, delta) {
    const firingByPlayer = [
      this.beamKey.isDown || this.touchBeamDown,
      this.p2Keys.U.isDown,
    ];
    this.players.forEach((player) => {
      // ローグライトの「ラピッド」は連射の間隔を短くする（アイテムの連射とも重なる）
      // キャラごとの通常こうげきで連射の間隔が違う（player.char.interval 倍）
      const interval = (this.hasPower(player, 'rapid') ? RAPID_INTERVAL : BEAM_INTERVAL) * (1 - this.rogueLv('rapid') * 0.12)
        * (player.char.interval || 1);
      if (firingByPlayer[player.index] && time - player.lastBeamTime >= interval) {
        player.lastBeamTime = time;
        this.fireBeam(player);
      }
    });
    // 分裂弾などで途中に増えたビームは this.beams に入るので、あとで合流させる
    const list = this.beams;
    this.beams = [];
    const alive = list.filter((beam) => this.updateBeam(beam, time, delta));
    this.beams = alive.concat(this.beams);
  }

  // ビーム 1 本を動かす。消えたら false を返す
  updateBeam(beam, time, delta) {
    const o = beam.opts;
    // 画面（カメラに映っている範囲）を基準に、はね返り・画面外で消える
    const v = this.view();
    const left = v.x;
    const top = v.y;
    const width = v.x + v.w;
    const height = v.y + v.h;
    beam.age += delta;
    if (o.boomerang && !beam.returning && beam.age >= BOOMERANG_TURN_TIME) {
      beam.returning = true;
      beam.hitSet = null; // 戻り道でもう 1 回当たれる
    }
    if (beam.returning) {
      const owner = beam.owner;
      this.turnBeamToward(beam, owner.rect.x, owner.rect.y, BOOMERANG_TURN_RATE, delta);
      if (Phaser.Math.Distance.Between(beam.bx, beam.by, owner.rect.x, owner.rect.y) < 24) {
        this.killBeam(beam);
        return false;
      }
    } else if (o.homing) {
      this.steerHomingBeam(beam, delta);
    }
    beam.bx += beam.vx * delta / 1000;
    beam.by += beam.vy * delta / 1000;
    // はね返り弾：画面の端で向きを反転
    if (o.bounce && beam.bounces < BOUNCE_MAX) {
      if ((beam.bx < left && beam.vx < 0) || (beam.bx > width && beam.vx > 0)) { beam.vx = -beam.vx; beam.bounces += 1; }
      if ((beam.by < top && beam.vy < 0) || (beam.by > height && beam.vy > 0)) { beam.vy = -beam.vy; beam.bounces += 1; }
    }
    const ang = Math.atan2(beam.vy, beam.vx);
    let x = beam.bx;
    let y = beam.by;
    if (o.wave) {
      const w = Math.sin(beam.age * WAVE_FREQ) * WAVE_AMP;
      x -= Math.sin(ang) * w;
      y += Math.cos(ang) * w;
    }
    beam.setPosition(x, y);
    beam.rotation = ang;
    beam.fx.move(x + Math.cos(ang) * beam.headOffset, y + Math.sin(ang) * beam.headOffset, ang);
    if (o.rainbow) {
      const hue = (time * 0.001 + beam.age * 0.002) % 1;
      beam.fx.set({ palette: this.rainbowPalette(Math.floor(hue * RAINBOW_STEPS)) });
    }

    const margin = o.length * o.scale + 10;
    const out = beam.bx < left - margin || beam.bx > width + margin || beam.by < top - margin || beam.by > height + margin;
    // ブーメランは画面外に出ても戻ってくる（念のため 4 秒で消える）
    if ((out && !o.boomerang) || (o.boomerang && beam.age > 4000)) {
      this.killBeam(beam);
      return false;
    }
    // 当たり判定：ビームの線分と敵の中心の距離（ふつうのビームは今までどおり半径 敵 + 14 の円）
    const hs = o.scale * (o.rainbow ? 1.25 : 1);
    const reach = (BEAM_LENGTH / 2) * hs;
    const seg = Math.max(0, (o.length * o.scale) / 2 - reach);
    const ax = x - Math.cos(ang) * seg;
    const ay = y - Math.sin(ang) * seg;
    const bx = x + Math.cos(ang) * seg;
    const by = y + Math.sin(ang) * seg;
    const hit = this.enemies.find((enemy) => !enemy.dead
      && !(beam.hitSet && beam.hitSet.has(enemy))
      && distToSegment(enemy.x, enemy.y, ax, ay, bx, by) < enemy.r + reach);
    if (hit) {
      if (o.pierce && (hit.boss || o.attack === 'boomerang')) {
        if (!beam.hitSet) beam.hitSet = new Set();
        beam.hitSet.add(hit);
      }
      this.beamHit(beam, hit, x, y, ang);
      if (!o.pierce) {
        this.killBeam(beam);
        return false;
      }
    }
    return true;
  }

  // ビームが敵に当たったとき（爆発・いなずま・こおり・分裂もここで起こす）
  beamHit(beam, enemy, x, y, ang) {
    const o = beam.opts;
    const owner = beam.owner;
    const ex = enemy.x;
    const ey = enemy.y;
    // 当たったところにドット絵の火花（hit-spark。原点は足元なので少し下にずらす）
    this.pfx.play(hitSpark, ex, ey + 40, { palette: beam.palette, flip: Math.cos(ang) < 0, seed: Phaser.Math.Between(1, 99999) });
    // かたい敵（ギョロ目・ボス）は何発か当てないとたおれない
    if (enemy.hp > 1) this.hurtEnemy(enemy);
    else this.defeatEnemy(enemy, owner);
    // ペンギンの氷の玉：たおれなかった敵はしばらく凍る（ボスは短め）
    if (o.chill && !enemy.dead) {
      enemy.frozenUntil = Math.max(enemy.frozenUntil, this.time.now + ICE_SHOT_FREEZE * (enemy.boss ? 0.5 : 1));
      enemy.ice.setVisible(true);
    }
    if (o.explode) this.explodeAt(ex, ey, owner);
    if (o.chain) this.chainFrom(ex, ey, owner);
    if (o.freeze) this.freezeAround(ex, ey);
    if (o.split && this.beams.length < MAX_BEAMS) {
      const child = { ...o, split: false, boomerang: false, scale: o.scale * 0.6 };
      SPLIT_ANGLES.forEach((d) => this.createBeam(owner, ang + Phaser.Math.DegToRad(d), child, 0, x, y));
    }
  }

  // 爆発弾：まわりの敵もまとめて倒す
  explodeAt(x, y, owner) {
    this.pfx.play(plasmaExplosion, x, y, {
      palette: EXPLODE_PALETTE, accent: EXPLODE_ACCENT, seed: Phaser.Math.Between(1, 99999),
    });
    // ローグライトの「ばくはつ」Lv2 から爆発が大きくなる
    const radius = EXPLODE_RADIUS * (1 + Math.max(0, this.rogueLv('bomb') - 1) * 0.2);
    this.enemies.filter((e) => !e.dead && Phaser.Math.Distance.Between(x, y, e.x, e.y) < radius + e.r)
      .forEach((e) => this.defeatEnemy(e, owner));
  }

  // いなずま：近くの敵へ次々に連鎖する
  chainFrom(x, y, owner) {
    let fx = x;
    let fy = y;
    for (let i = 0; i < CHAIN_JUMPS; i += 1) {
      let target = null;
      let best = CHAIN_RANGE;
      this.enemies.forEach((e) => {
        if (e.dead) return;
        const d = Phaser.Math.Distance.Between(fx, fy, e.x, e.y);
        if (d < best) { best = d; target = e; }
      });
      if (!target) return;
      // 稲妻が前の敵から飛んでくる（zap-hit。左から来る向きなので、飛んできた方向に回す）
      this.pfx.play(zapHit, target.x, target.y, {
        angle: Math.atan2(target.y - fy, target.x - fx), seed: Phaser.Math.Between(1, 99999),
      });
      fx = target.x;
      fy = target.y;
      this.defeatEnemy(target, owner);
    }
  }

  // こおり弾：まわりの敵をしばらく止める
  freezeAround(x, y) {
    // 雪の結晶がはじける（snowflake-burst。原点は足元なので下にずらす）
    this.pfx.play(snowflakeBurst, x, y + 60, { seed: Phaser.Math.Between(1, 99999) });
    const until = this.time.now + FREEZE_TIME;
    this.enemies.forEach((e) => {
      if (!e.dead && Phaser.Math.Distance.Between(x, y, e.x, e.y) < FREEZE_RADIUS + e.r) {
        e.frozenUntil = until;
        e.ice.setVisible(true);
      }
    });
  }

  // えいせい：プレイヤーのまわりを回る玉。触れた敵を倒す
  updateSatellites(time) {
    const orbitLv = this.rogueLv('orbit');
    this.players.forEach((p) => {
      // 玉の数：アイテムのえいせいは 2 個、ローグライトの「えいせい」は レベル + 1 個（多いほう）
      const count = Math.max(this.hasPower(p, 'orbit') ? ORBIT_COUNT : 0, orbitLv > 0 ? orbitLv + 1 : 0);
      if (p.sats && p.sats.length !== count) { p.sats.forEach((s) => { s.fx.remove(); s.destroy(); }); p.sats = null; }
      if (count === 0) return;
      if (!p.sats) {
        // 見た目は pixelfx の plasma-shot（光の玉が尾を引いて回る）
        p.sats = Array.from({ length: count }, () => {
          const s = this.add.container(p.rect.x, p.rect.y);
          s.fx = this.pfx.play(plasmaShot, p.rect.x, p.rect.y, {
            palette: rampFrom(ITEM_TYPES.orbit.color), size: 4, seed: Phaser.Math.Between(1, 99999),
          });
          return s;
        });
      }
      p.sats.forEach((s, i) => {
        const a = time * ORBIT_SPEED + (Math.PI * 2 * i) / count;
        s.setPosition(p.rect.x + Math.cos(a) * ORBIT_RADIUS, p.rect.y + Math.sin(a) * ORBIT_RADIUS);
        s.fx.move(s.x, s.y, a + Math.PI / 2); // 回る向きに尾を引く
        this.enemies.filter((e) => !e.dead && Phaser.Math.Distance.Between(s.x, s.y, e.x, e.y) < e.r + ORBIT_SIZE)
          .forEach((e) => this.defeatEnemy(e, p));
      });
    });
  }

  // 出てくる敵の種類を出やすさ（weight）で決める
  rollEnemyType() {
    const total = ENEMY_SPAWN_KEYS.reduce((sum, k) => sum + ENEMY_TYPES[k].weight, 0);
    let r = Math.random() * total;
    for (const k of ENEMY_SPAWN_KEYS) {
      r -= ENEMY_TYPES[k].weight;
      if (r < 0) return k;
    }
    return 'normal';
  }

  // 敵を 1 体出す。位置を省略すると画面のランダムな端から（種類も省略するとランダム）
  spawnEnemy(type = this.rollEnemyType(), px = null, py = null) {
    const t = ENEMY_TYPES[type];
    const R = t.r;
    // 画面（カメラに映っている範囲）の端の外から出てくる
    const v = this.view();
    let x = px;
    let y = py;
    if (x === null) {
      const m = R + 4;
      const side = Phaser.Math.Between(0, 3);
      x = v.x + (side === 0 ? -m : side === 1 ? v.w + m : Phaser.Math.Between(0, v.w));
      y = v.y + (side === 2 ? -m : side === 3 ? v.h + m : Phaser.Math.Between(0, v.h));
    }

    // 見た目は pixelfx の critters を起動時にスプライトシートに焼いたもの（bakeEnemyArt）
    const art = this.enemyArt[type];
    const sprite = this.add.sprite(0, art.dy, art.key).setOrigin(art.origin.x, art.origin.y)
      .setScale(art.scale);
    sprite.play(art.key);
    sprite.anims.setProgress(Math.random()); // みんな同じ動きにならないよう、アニメの途中から
    const parts = [sprite];
    let hpDots = null;
    if (t.hp > 1 && type !== 'boss') {
      // のこり体力のつぶ（頭の上）
      hpDots = Array.from({ length: t.hp }, (_, i) => this.add.circle((i - (t.hp - 1) / 2) * 9, -R - 9, 3, 0xff004d)
        .setStrokeStyle(1, 0xffffff));
      parts.push(...hpDots);
    }
    // こおり弾で凍ったときの氷（ふだんは非表示）
    const ice = this.add.circle(0, 0, R + 5, 0xbfefff, 0.4).setStrokeStyle(2, 0xffffff).setVisible(false);
    parts.push(ice);

    const enemy = this.add.container(x, y, parts).setDepth(type === 'boss' ? 9 : 8);
    enemy.type = type;
    enemy.r = R;
    enemy.speed = t.speed;
    enemy.color = t.color;
    enemy.hp = t.hp;
    enemy.hpDots = hpDots;
    enemy.sprite = sprite;
    enemy.ice = ice;
    enemy.frozenUntil = 0;
    enemy.wobble = Math.random() * Math.PI * 2;
    enemy.dead = false;
    this.enemies.push(enemy);
    if (px !== null) this.tweens.add({ targets: enemy, scale: { from: 0.3, to: 1 }, duration: 180, ease: 'Back.Out' });
    return enemy;
  }

  // かたい敵（ギョロ目・ボス）にダメージ（体力が dmg 減る。白く光って少しのけぞる）
  hurtEnemy(enemy, dmg = 1) {
    enemy.hp -= dmg;
    if (enemy.hpDots) enemy.hpDots.forEach((d, i) => d.setFillStyle(i < enemy.hp ? 0xff004d : 0x444444));
    enemy.sprite.setTintFill(0xffffff);
    this.time.delayedCall(70, () => { if (enemy.active) this.tintEnemy(enemy); });
    if (enemy.boss) {
      this.updateBossBar();
      this.tweens.add({ targets: enemy.sprite, x: { from: Phaser.Math.Between(-5, 5), to: 0 }, duration: 120 });
    } else {
      this.tweens.add({ targets: enemy, angle: { from: Phaser.Math.Between(-12, 12), to: 0 }, duration: 160 });
    }
  }

  // 凍っている敵は水色、それ以外はふつうの色
  tintEnemy(enemy) {
    if (enemy.frozenUntil > this.time.now) enemy.sprite.setTint(0x9bdcff);
    else enemy.sprite.clearTint();
  }

  // 敵の見た目を用意する（pixelfx の critters をスプライトシートに焼く）
  // dy: 体の真ん中が敵の位置に来るように、足元の原点をずらす量（ゲーム px）
  bakeEnemyArt() {
    const S = PIXEL_SCALE;
    const mk = (key, mod, opts, dy, scale = S) => ({ ...bakeLoop(this, key, mod, opts), dy, scale });
    this.enemyArt = {
      // おばけ（むらさき）
      normal: mk('enemy-ghost', critterGhost, {
        palette: ['#120a22', '#2a1450', '#4a2780', '#7446b4', '#a57ddc', '#d6c0ff', '#ffffff'], hover: 4,
      }, 30),
      // コウモリ（オレンジ）
      speedy: mk('enemy-bat', critterBat, {
        palette: ['#140806', '#3a1408', '#6e2a0c', '#b04a12', '#e07a1e', '#ffb04a', '#ffe0a0'],
        eyes: ['#5a0010', '#ff004d', '#ff6a8a', '#ffffff'],
      }, 0),
      // ギョロ目（かたい。3 発でたおれる）
      tank: mk('enemy-eyeball', critterEyeball, { hover: 22 }, 26),
      // ぷるぷるスライム（ピンク）。ミニスライムは同じ絵を小さく
      slime: mk('enemy-slime', critterSlime, {
        palette: ['#1a0612', '#4a1030', '#8a2456', '#d04a86', '#ff77a8', '#ffb3d1', '#fff0f6'], hop: 10,
      }, 18),
      mini: mk('enemy-slime', critterSlime, {}, 9, S / 2),
      // ボス：燃えるドクロ（大きく描く）
      boss: mk('enemy-skull', critterSkull, { hover: 0, floor: false }, 0, S * 2),
    };
  }

  // 敵をやっつける（ポンッとはじけて消える）
  defeatEnemy(enemy, byPlayer) {
    if (enemy.dead) return;
    // ボスは 1 回では倒れない（体力を減らす。必殺技は大ダメージ）
    if (enemy.boss && !enemy.finishing) {
      const special = enemy.bySpecial;
      enemy.bySpecial = false;
      if (!special && enemy.hp > 1 && this.time.now < enemy.guardUntil) return;
      const dmg = special ? BOSS_SPECIAL_DAMAGE : BOSS_HIT_DAMAGE;
      if (enemy.hp > dmg) {
        enemy.guardUntil = this.time.now + BOSS_GUARD;
        this.hurtEnemy(enemy, dmg);
        return;
      }
      enemy.finishing = true;
      enemy.hp = 0;
    }
    enemy.dead = true;
    this.enemies = this.enemies.filter((e) => e !== enemy);
    if (enemy.boss) {
      this.bossDefeated(enemy, byPlayer);
      return;
    }
    if (byPlayer) {
      byPlayer.score += 1;
      this.updateScoreText();
      // 必殺技でたおした分はゲージに入らない（連発防止）
      if (!enemy.bySpecial) this.addSpecial(byPlayer, 1);
    }
    // ローグライトモード：たおすと経験値（2 人のときは 2 人で共通）
    if (this.rogue) this.addXp(ROGUE_XP[enemy.type] || 1);
    // ときどきアイテムを落とす（21 種類からランダム）
    if (Math.random() < ITEM_DROP_CHANCE) {
      if (Math.random() < HEAL_ITEM_CHANCE) this.spawnItem(enemy.x, enemy.y, 'heal', this.rollHealAmount());
      else this.spawnItem(enemy.x, enemy.y, Phaser.Utils.Array.GetRandom(ITEM_KEYS));
    }
    // スライムはミニスライムに分かれる（必殺技でたおしたときは分かれない）
    if (enemy.type === 'slime' && !enemy.bySpecial && !this.gameOver && !this.areaChanging) {
      for (let i = 0; i < SLIME_SPLIT_COUNT; i += 1) {
        const a = Math.random() * Math.PI * 2;
        this.spawnEnemy('mini', enemy.x + Math.cos(a) * 14, enemy.y + Math.sin(a) * 14);
      }
    }
    // ドット絵の「ポンッ」（pixelfx の poof。原点は足元なので、雲の真ん中が敵の位置に来るように下にずらす）
    this.pfx.play(poof, enemy.x, enemy.y + 34 * (enemy.type === 'mini' ? 0.5 : 1), { seed: Phaser.Math.Between(1, 99999) });
    this.tweens.add({
      targets: enemy,
      scale: 1.4,
      alpha: 0,
      duration: 150,
      onComplete: () => enemy.destroy(),
    });
  }

  // 敵はいちばん近いプレイヤーにふらふら近づいてくる（凍っている間は止まる）
  updateEnemies(time, delta) {
    if (this.cutinActive) return; // カットイン中は敵も止まる
    this.enemies.forEach((enemy) => {
      const frozen = enemy.frozenUntil > time;
      if (!frozen && enemy.ice.visible) {
        enemy.ice.setVisible(false);
        enemy.sprite.clearTint();
        enemy.sprite.anims.resume();
      }
      if (frozen) {
        if (!enemy.sprite.anims.isPaused) {
          enemy.sprite.setTint(0x9bdcff);
          enemy.sprite.anims.pause();
        }
        return;
      }
      let target = null;
      let best = Infinity;
      this.players.forEach((p) => {
        if (p.down) return; // ダウンしたプレイヤーは狙わない
        const d = Phaser.Math.Distance.Between(enemy.x, enemy.y, p.rect.x, p.rect.y);
        if (d < best) { best = d; target = p; }
      });
      if (!target || best < 1) return;
      const angle = Math.atan2(target.rect.y - enemy.y, target.rect.x - enemy.x)
        + Math.sin(time * 0.003 + enemy.wobble) * 0.6;
      // くっつきすぎないよう、プレイヤーの近くでは止まる（ボスは少しはなれた所で止まる）
      if (best > PLAYER_SIZE + (enemy.boss ? 100 : 0)) {
        enemy.x += Math.cos(angle) * enemy.speed * delta / 1000;
        enemy.y += Math.sin(angle) * enemy.speed * delta / 1000;
      }
      // 進む向きを向く
      enemy.sprite.flipX = target.rect.x < enemy.x;
      if (enemy.type === 'mini') enemy.scaleY = 1 + Math.sin(time * 0.008 + enemy.wobble) * 0.1;
    });
  }

  // ===== ボス（ほのおドクロ大王） =====

  // ボスが出てくるタイミングを見る（update から。遊んでいる間だけ呼ばれる）
  checkBossSpawn(delta) {
    if (this.boss || this.bossWarning || this.cutinActive || this.areaChanging) return;
    if (this.rogue) {
      if (this.level >= this.nextBossLevel) {
        this.nextBossLevel += BOSS_ROGUE_EVERY;
        this.startBossWarning();
      }
    } else if (this.endless) {
      this.bossTimer -= delta;
      if (this.bossTimer <= 0) this.startBossWarning();
    } else if (!this.bossTimedDone && this.timeLeft <= BOSS_TIMED_AT) {
      this.bossTimedDone = true;
      this.startBossWarning();
    }
  }

  // 「ボスあらわる！」の予告 → 少しして登場
  startBossWarning() {
    if (this.boss || this.bossWarning || this.gameOver) return;
    this.bossWarning = true;
    const { width } = this.scale;
    const serial = this.areaSerial;
    const warn = this.add.text(width / 2, 210, `⚠ BOSS ⚠\n${BOSS_NAME} あらわる！`, {
      fontFamily: 'sans-serif', fontSize: '34px', fontStyle: 'bold', color: '#ff5a3c', align: 'center',
      stroke: '#0b0b1a', strokeThickness: 7, lineSpacing: 4,
    }).setOrigin(0.5).setDepth(60).setScrollFactor(0).setScale(0.4);
    this.tweens.add({ targets: warn, scale: 1, duration: 300, ease: 'Back.Out' });
    this.tweens.add({ targets: warn, alpha: 0.3, duration: 160, yoyo: true, repeat: 3, delay: 300 });
    this.tweens.add({ targets: warn, alpha: 0, duration: 300, delay: BOSS_WARN_TIME + 300, onComplete: () => warn.destroy() });
    this.cameras.main.shake(BOSS_WARN_TIME, 0.004);
    this.time.delayedCall(BOSS_WARN_TIME, () => {
      this.bossWarning = false;
      if (this.gameOver || this.boss || serial !== this.areaSerial) return;
      this.spawnBoss();
    });
  }

  // ボスを出す（画面の中で、プレイヤーからいちばん遠い所）。test: テストパネルから
  spawnBoss() {
    if (this.boss) return;
    const v = this.view();
    const spots = [[0.25, 0.28], [0.75, 0.28], [0.25, 0.7], [0.75, 0.7], [0.5, 0.25]]
      .map(([fx, fy]) => ({ x: v.x + v.w * fx, y: v.y + v.h * fy }));
    const far = (pt) => Math.min(...this.players.map((p) => Phaser.Math.Distance.Between(pt.x, pt.y, p.rect.x, p.rect.y)));
    const spot = spots.reduce((a, b) => (far(b) > far(a) ? b : a));
    // 体力：15 秒モードは少なめ。時間無制限は出るたびに、ローグライトはレベルに合わせて多くなる
    let hp = BOSS_TIMED_HP;
    if (this.rogue) hp = 30 + this.level * 4;
    else if (this.endless) hp = 30 + this.bossCount * 12;
    this.bossCount += 1;
    // 地面に魔法陣が開いて、そこから出てくる（spawn-portal。原点は足元）
    this.pfx.play(spawnPortal, spot.x, spot.y + 50, {
      palette: ['#1f0b10', '#4a1118', '#8c1d1c', '#cc3a1a', '#f2701f', '#ffae35', '#ffe27a'], seed: Phaser.Math.Between(1, 99999),
    });
    const boss = this.spawnEnemy('boss', spot.x, spot.y);
    boss.boss = true;
    boss.hp = hp;
    boss.maxHp = hp;
    boss.guardUntil = 0;
    boss.attackTimer = BOSS_ATTACK_INTERVAL;
    boss.attackStep = 0;
    this.boss = boss;
    this.tweens.add({ targets: boss, scale: { from: 0.2, to: 1 }, duration: 600, ease: 'Back.Out' });
    this.createBossBar();
  }

  // 画面下のボスの体力バー
  createBossBar() {
    this.destroyBossBar();
    const { x, y, w, h } = BOSS_BAR;
    const bg = this.add.rectangle(x, y, w, h, 0x0b0b1a, 0.85).setOrigin(0, 0.5).setStrokeStyle(2, 0xffe27a);
    const fill = this.add.rectangle(x + 2, y, w - 4, h - 4, 0xff5a3c).setOrigin(0, 0.5);
    const label = this.add.text(x + w / 2, y - 14, `BOSS  ${BOSS_NAME}`, {
      fontFamily: 'sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#ffe27a', stroke: '#0b0b1a', strokeThickness: 4,
    }).setOrigin(0.5);
    this.bossBar = { parts: [bg, fill, label], fill };
    this.bossBar.parts.forEach((o) => o.setDepth(50).setScrollFactor(0));
    this.updateBossBar();
  }

  updateBossBar() {
    if (!this.bossBar || !this.boss) return;
    const ratio = Phaser.Math.Clamp(this.boss.hp / this.boss.maxHp, 0, 1);
    this.bossBar.fill.width = (BOSS_BAR.w - 4) * ratio;
  }

  destroyBossBar() {
    if (!this.bossBar) return;
    this.bossBar.parts.forEach((o) => o.destroy());
    this.bossBar = null;
  }

  // ボスのこうげき（順番に：全方位の火の玉 → ねらい撃ち 3 連 → 手下のおばけを呼ぶ）
  updateBoss(time, delta) {
    const b = this.boss;
    if (!b || b.dead || b.frozenUntil > time) return;
    b.attackTimer -= delta;
    if (b.attackTimer > 0) return;
    b.attackTimer = BOSS_ATTACK_INTERVAL;
    const step = b.attackStep % 3;
    b.attackStep += 1;
    // こうげきの前に口から炎がふき出す
    this.tweens.add({ targets: b.sprite, scaleX: b.sprite.scaleX * 1.12, scaleY: b.sprite.scaleY * 0.9, duration: 120, yoyo: true });
    if (step === 0) {
      const off = Math.random() * Math.PI * 2;
      for (let i = 0; i < BOSS_RING; i += 1) this.fireBossShot(b.x, b.y, off + (Math.PI * 2 * i) / BOSS_RING, BOSS_SHOT_SPEED);
    } else if (step === 1) {
      const target = this.players.filter((p) => !p.down)
        .sort((p, q) => Phaser.Math.Distance.Between(b.x, b.y, p.rect.x, p.rect.y) - Phaser.Math.Distance.Between(b.x, b.y, q.rect.x, q.rect.y))[0];
      if (!target) return;
      const base = Math.atan2(target.rect.y - b.y, target.rect.x - b.x);
      [-0.22, 0, 0.22].forEach((d, k) => this.time.delayedCall(k * 90, () => {
        if (!b.dead && !this.gameOver) this.fireBossShot(b.x, b.y, base + d, BOSS_SHOT_SPEED * 1.35);
      }));
    } else {
      // 手下（おばけ 2 体）を呼ぶ。多すぎるときは代わりに火の玉
      if (this.enemies.length < (this.rogue ? 30 : ENEMY_MAX + 2)) {
        [-1, 1].forEach((side) => {
          const x = b.x + side * 70;
          const y = b.y + 30;
          this.pfx.play(poof, x, y + 34, { seed: Phaser.Math.Between(1, 99999) });
          this.spawnEnemy('normal', x, y);
        });
      } else {
        const off = Math.random() * Math.PI * 2;
        for (let i = 0; i < BOSS_RING / 2; i += 1) this.fireBossShot(b.x, b.y, off + (Math.PI * 4 * i) / BOSS_RING, BOSS_SHOT_SPEED);
      }
    }
  }

  // ボスの火の玉（pixelfx の plasma-shot を炎の色で）
  fireBossShot(x, y, angle, speed) {
    if (this.bossShots.length >= BOSS_SHOT_MAX) return;
    const shot = {
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      fx: this.pfx.play(plasmaShot, x, y, { palette: EXPLODE_PALETTE, size: 4, angle, seed: Phaser.Math.Between(1, 99999) }),
    };
    this.bossShots.push(shot);
  }

  // 火の玉を動かす。プレイヤーに当たると 1 ダメージ（無敵中は消えるだけ）
  updateBossShots(time, delta) {
    if (this.cutinActive || this.bossShots.length === 0) return;
    const v = this.view();
    this.bossShots = this.bossShots.filter((s) => {
      s.x += s.vx * delta / 1000;
      s.y += s.vy * delta / 1000;
      s.fx.move(s.x, s.y, Math.atan2(s.vy, s.vx));
      const hitP = this.players.find((p) => !p.down
        && Phaser.Math.Distance.Between(s.x, s.y, p.rect.x, p.rect.y) < BOSS_SHOT_R + PLAYER_SIZE / 2 - 2);
      if (hitP) {
        this.pfx.play(hitSpark, s.x, s.y + 40, { palette: EXPLODE_PALETTE, seed: Phaser.Math.Between(1, 99999) });
        this.damagePlayer(hitP, [], time);
      }
      const out = s.x < v.x - 60 || s.x > v.x + v.w + 60 || s.y < v.y - 60 || s.y > v.y + v.h + 60;
      if (hitP || out) {
        s.fx.remove();
        return false;
      }
      return true;
    });
  }

  clearBossShots() {
    this.bossShots.forEach((s) => s.fx.remove());
    this.bossShots = [];
  }

  // ボスをたおした（大爆発 + ボーナス）
  bossDefeated(boss, byPlayer) {
    this.boss = null;
    this.destroyBossBar();
    this.clearBossShots();
    this.bossTimer = BOSS_ENDLESS_FIRST;
    if (byPlayer) {
      byPlayer.score += BOSS_SCORE;
      this.updateScoreText();
      this.addSpecial(byPlayer, 3);
    }
    if (this.rogue) this.addXp(ROGUE_XP.boss);
    this.spawnItem(boss.x, boss.y, 'heal', 3);
    const x = boss.x;
    const y = boss.y;
    [0, 160, 320].forEach((d, i) => this.time.delayedCall(d, () => {
      this.pfx.play(plasmaExplosion, x + (i - 1) * 30, y + (i === 1 ? -20 : 10), {
        palette: EXPLODE_PALETTE, accent: EXPLODE_ACCENT, seed: Phaser.Math.Between(1, 99999),
      });
    }));
    this.time.delayedCall(200, () => this.pfx.play(cartoonPow, x, y + 40, { seed: Phaser.Math.Between(1, 99999) }));
    this.cameras.main.shake(500, 0.014);
    this.cameras.main.flash(180, 255, 220, 160);
    const { width } = this.scale;
    const msg = this.add.text(width / 2, 230, `BOSS たおした！  +${BOSS_SCORE}`, {
      fontFamily: 'sans-serif', fontSize: '36px', fontStyle: 'bold', color: '#ffe27a', stroke: '#0b0b1a', strokeThickness: 7,
    }).setOrigin(0.5).setDepth(60).setScrollFactor(0).setScale(0.4);
    this.tweens.add({ targets: msg, scale: 1, duration: 350, ease: 'Back.Out' });
    this.tweens.add({ targets: msg, alpha: 0, y: 200, duration: 500, delay: 1400, onComplete: () => msg.destroy() });
    this.tweens.add({
      targets: boss, scale: 1.5, alpha: 0, angle: 20, duration: 450, ease: 'Quad.In', onComplete: () => boss.destroy(),
    });
  }

  // アイテムを置く（画面内に収める）。ふわふわ浮いて、時間がたつと点滅して消える
  // 回復量を決める（1: 60% / 2: 30% / 3: 10%）
  rollHealAmount() {
    const total = HEAL_WEIGHTS.reduce((sum, [, w]) => sum + w, 0);
    let r = Math.random() * total;
    for (const [amount, w] of HEAL_WEIGHTS) {
      if (r < w) return amount;
      r -= w;
    }
    return 1;
  }

  spawnItem(x, y, type, heal = 0) {
    const width = this.worldW;
    const height = this.worldH;
    const ix = Phaser.Math.Clamp(x, ITEM_RADIUS + 4, width - ITEM_RADIUS - 4);
    const iy = Phaser.Math.Clamp(y, ITEM_RADIUS + 4, height - ITEM_RADIUS - 4);
    const isHeal = type === 'heal';
    const color = isHeal ? HEAL_ITEM_COLOR : ITEM_TYPES[type].color;
    const glow = this.add.circle(0, 0, ITEM_RADIUS + 6, color, 0.3);
    const parts = [glow];
    if (isHeal) {
      // 白い丸の中にハート + 回復量の数字
      parts.push(this.add.circle(0, 0, ITEM_RADIUS, 0xffffff).setStrokeStyle(2, color));
      parts.push(this.add.image(0, -1, 'heart').setTint(color).setScale(0.95));
      parts.push(this.add.text(0, -2, `${heal}`, {
        fontFamily: 'sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#ffffff',
      }).setOrigin(0.5));
    } else {
      parts.push(this.add.circle(0, 0, ITEM_RADIUS, color).setStrokeStyle(2, 0xffffff));
      parts.push(this.add.text(0, 0, ITEM_TYPES[type].mark, {
        fontFamily: 'sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#1d1d33',
      }).setOrigin(0.5));
    }
    const inner = this.add.container(0, 0, parts);
    const item = this.add.container(ix, iy, [inner]).setDepth(7);
    item.type = type;
    item.heal = heal;
    item.expireAt = this.time.now + ITEM_LIFETIME;
    item.inner = inner;
    this.tweens.add({ targets: inner, y: -4, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({ targets: glow, scale: 1.25, alpha: 0.12, duration: 700, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: item, scale: { from: 0, to: 1 }, duration: 250, ease: 'Back.Out' });
    this.items.push(item);
  }

  // アイテムを拾う判定・消える判定・効果時間の管理
  updateItems(time, delta) {
    // 磁石を持っているプレイヤーがいれば、落ちているアイテムがいちばん近い持ち主へ吸い寄せられる
    const magnets = this.players.filter((p) => this.hasPower(p, 'magnet'));
    if (magnets.length) {
      this.items.forEach((item) => {
        let target = null;
        let best = Infinity;
        magnets.forEach((p) => {
          const d = Phaser.Math.Distance.Between(item.x, item.y, p.rect.x, p.rect.y);
          if (d < best) { best = d; target = p; }
        });
        if (best < 1) return;
        const step = Math.min(best, MAGNET_SPEED * delta / 1000);
        item.x += (target.rect.x - item.x) / best * step;
        item.y += (target.rect.y - item.y) / best * step;
      });
    }
    this.items = this.items.filter((item) => {
      const picker = this.players.find((p) => !p.down && Phaser.Math.Distance.Between(p.rect.x, p.rect.y, item.x, item.y)
        < ITEM_RADIUS + PLAYER_SIZE / 2 + 2);
      if (picker) {
        this.pickUpItem(picker, item, time);
        return false;
      }
      const left = item.expireAt - time;
      if (left <= 0) {
        item.destroy();
        return false;
      }
      // 残り 2 秒で点滅
      item.setAlpha(left < 2000 && Math.floor(left / 120) % 2 === 0 ? 0.3 : 1);
      return true;
    });
    // 時間が切れた効果だけ外す（ほかの効果は残る）
    this.players.forEach((p) => {
      Object.keys(p.powers).forEach((t) => { if (time >= p.powers[t]) delete p.powers[t]; });
    });
    this.updatePowerText(time);
    if (this.testPanel && this.testPanel.visible) this.refreshTestPanel();
  }

  pickUpItem(player, item, time) {
    if (item.type === 'heal') {
      this.healPlayer(player, item);
      return;
    }
    const def = ITEM_TYPES[item.type];
    // 重ねがけ：持っている効果はそのまま。同じ種類なら残り時間が 10 秒に戻る（テストで付けた無制限はそのまま）
    if (player.powers[item.type] !== Infinity) player.powers[item.type] = time + POWER_DURATION;
    const { x, y } = item;
    item.destroy();
    // キラッと光る演出 + 「散弾!」などの文字
    const ring = this.add.circle(x, y, ITEM_RADIUS, def.color, 0).setStrokeStyle(3, def.color).setDepth(9);
    this.tweens.add({ targets: ring, scale: 3, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
    const hex = `#${def.color.toString(16).padStart(6, '0')}`;
    const pop = this.add.text(x, y - 20, `${def.name}!`, {
      fontFamily: 'sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color: hex,
      stroke: '#1d1d33',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(12);
    this.tweens.add({ targets: pop, y: y - 50, alpha: 0, duration: 900, onComplete: () => pop.destroy() });
    this.tweens.add({ targets: player.cute.body, scale: { from: 1.25, to: 1 }, duration: 250, ease: 'Back.Out' });
  }

  updatePowerText(time) {
    const parts = this.players
      .filter((p) => Object.keys(p.powers).length > 0)
      .map((p) => {
        const who = this.players.length > 1 ? `${p.index + 1}P: ` : '';
        const compact = Object.keys(p.powers).length > 4;
        const list = ITEM_KEYS.filter((t) => this.hasPower(p, t)).map((t) => {
          const until = p.powers[t];
          const left = until === Infinity ? '∞' : `${Math.ceil((until - time) / 1000)}秒`;
          // 4 つより多いときは文字（散・追…）だけにして短くする
          return compact ? `${ITEM_TYPES[t].mark}${left}` : `${ITEM_TYPES[t].name} ${left}`;
        });
        return `${who}${list.join(compact ? ' ' : '・')}`;
      });
    const text = parts.length ? `アイテム効果中　${parts.join('　')}` : '';
    if (text !== this.powerText.text) this.powerText.setText(text);
  }

  // テスト用：右上の「テスト」ボタン / T キーで、アイテム効果を自由に ON/OFF できるパネルを開く
  createTestUI() {
    const font = { fontFamily: 'sans-serif', color: '#ffffff' };
    const toggleBtn = this.add.rectangle(748, 22, 92, 30, 0x000000, 0.4)
      .setStrokeStyle(2, 0xffffff, 0.6).setDepth(150).setInteractive({ useHandCursor: true });
    this.add.text(748, 22, this.isTouch ? 'テスト' : 'テスト(T)', { ...font, fontSize: '14px' })
      .setOrigin(0.5).setDepth(151);
    toggleBtn.on('pointerdown', () => this.toggleTestPanel());
    this.input.keyboard.on('keydown-T', (event) => { if (!event.repeat) this.toggleTestPanel(); });
    this.input.keyboard.on('keydown-ESC', () => { if (this.testPanel.visible) this.toggleTestPanel(); });

    const panel = this.add.container(0, 0).setDepth(200).setVisible(false);
    // 背景（パネルの上を触ってもスティックが反応しないよう入力を受け止める）
    const bg = this.add.rectangle(400, 290, 780, 420, 0x0b1030, 0.9)
      .setStrokeStyle(2, 0xffffff, 0.5).setInteractive();
    const title = this.add.text(400, 100, 'テストモード　タップ / クリックで効果を ON・OFF（時間無制限・重ねがけOK）', {
      ...font, fontSize: '16px', fontStyle: 'bold',
    }).setOrigin(0.5);
    panel.add([bg, title]);

    const makeBtn = (x, y, w, h, color, onTap) => {
      const r = this.add.rectangle(x, y, w, h, 0x1d2b53, 0.95)
        .setStrokeStyle(2, color).setInteractive({ useHandCursor: true });
      r.on('pointerdown', onTap);
      panel.add(r);
      return r;
    };

    this.testButtons = {};
    ITEM_KEYS.forEach((type, i) => {
      const def = ITEM_TYPES[type];
      const x = 100 + (i % 5) * 150;
      const y = 140 + Math.floor(i / 5) * 50;
      const r = makeBtn(x, y, 140, 44, def.color, () => this.toggleTestPower(type));
      const orb = this.add.circle(x - 51, y, 12, def.color).setStrokeStyle(2, 0xffffff);
      const mark = this.add.text(x - 51, y, def.mark, {
        ...font, fontSize: '13px', fontStyle: 'bold', color: '#1d1d33',
      }).setOrigin(0.5);
      const name = this.add.text(x + 10, y - 8, def.name, { ...font, fontSize: '13px' }).setOrigin(0.5);
      const desc = this.add.text(x + 10, y + 10, def.desc, { ...font, fontSize: '9px', color: '#c9d4ff' }).setOrigin(0.5);
      panel.add([orb, mark, name, desc]);
      this.testButtons[type] = { rect: r, color: def.color };
    });

    const bottom = [
      { label: '全部ON', color: 0x00e436, tap: () => this.setAllTestPowers(true) },
      { label: '全部OFF', color: 0xff004d, tap: () => this.setAllTestPowers(false) },
      { label: '敵 +5', color: 0x8e44ad, tap: () => this.spawnTestEnemies(5) },
      { label: '必殺MAX', color: 0xffcc00, tap: () => this.players.forEach((p) => this.addSpecial(p, SPECIAL_MAX)) },
      { label: '体力MAX', color: 0xff3b5c, tap: () => this.healAll() },
      { label: 'ボス', color: 0xff8a2a, tap: () => { this.toggleTestPanel(); this.startBossWarning(); } },
      { label: '閉じる', color: 0xffffff, tap: () => this.toggleTestPanel() },
    ];
    bottom.forEach((b, i) => {
      const x = 68 + i * 111;
      makeBtn(x, 400, 104, 40, b.color, b.tap);
      panel.add(this.add.text(x, 400, b.label, { ...font, fontSize: '16px', fontStyle: 'bold' }).setOrigin(0.5));
    });
    panel.add(this.add.text(400, 455, '効果は参加中のプレイヤー全員に付きます。T / Esc / 「閉じる」でパネルを閉じて遊べます', {
      ...font, fontSize: '12px', color: '#c9d4ff',
    }).setOrigin(0.5));
    this.testPanel = panel;
  }

  toggleTestPanel() {
    this.testPanel.setVisible(!this.testPanel.visible);
    if (this.testPanel.visible) this.refreshTestPanel();
  }

  // ON/OFF：1P が持っていれば全員から外す、持っていなければ全員に無制限で付ける
  toggleTestPower(type) {
    const on = !this.hasPower(this.players[0], type);
    this.players.forEach((p) => {
      if (on) p.powers[type] = Infinity;
      else delete p.powers[type];
    });
    this.refreshTestPanel();
  }

  setAllTestPowers(on) {
    this.players.forEach((p) => {
      ITEM_KEYS.forEach((t) => {
        if (on) p.powers[t] = Infinity;
        else delete p.powers[t];
      });
    });
    this.refreshTestPanel();
  }

  spawnTestEnemies(n) {
    for (let i = 0; i < n && this.enemies.length < TEST_ENEMY_MAX; i += 1) this.spawnEnemy();
  }

  refreshTestPanel() {
    const p = this.players[0];
    ITEM_KEYS.forEach((t) => {
      const { rect, color } = this.testButtons[t];
      const on = this.hasPower(p, t);
      if (rect.isOn !== on) {
        rect.isOn = on;
        rect.setFillStyle(on ? color : 0x1d2b53, on ? 0.55 : 0.95);
        rect.setStrokeStyle(on ? 4 : 2, on ? 0xffffff : color);
      }
    });
  }


  // 背景：地上のマップ（3 × 3 のエリア。今いるエリアの背景を表示）+ ひらひら飛ぶちょうちょ
  createBackground() {
    if (this.rogue) {
      // ローグライトモード：9 エリアを 1 枚のマップにつなげて並べる（端の矢印は描かない）
      const { width, height } = this.scale;
      for (let ay = 0; ay < WORLD_ROWS; ay += 1) {
        for (let ax = 0; ax < WORLD_COLS; ax += 1) {
          this.add.image(ax * width, ay * height, ensureAreaTexture(this, ax, ay, { arrows: false })).setOrigin(0).setScale(BG_PIXEL).setDepth(-20);
        }
      }
    } else {
      const key = ensureAreaTexture(this, this.area.x, this.area.y);
      this.bgImage = this.add.image(0, 0, key).setOrigin(0).setScale(BG_PIXEL).setDepth(-20);
    }
    // ひらひら飛ぶ光るちょうちょ（pixelfx の critters/butterfly をスプライトシートに焼いたもの。2 色）
    this.butterflies = [];
    const arts = [
      bakeLoop(this, 'bg-butterfly', critterButterfly, {}),
      bakeLoop(this, 'bg-butterfly-pink', critterButterfly, {
        palette: ['#1a0612', '#4a1030', '#8a2456', '#d04a86', '#ff77a8', '#ffb3d1', '#fff0f6'],
      }),
    ];
    for (let i = 0; i < 5; i += 1) {
      const art = arts[i % arts.length];
      const b = this.add.sprite(Phaser.Math.Between(40, 760), Phaser.Math.Between(40, 560), art.key)
        .setOrigin(art.origin.x, art.origin.y).setScale(PIXEL_SCALE / 2).setDepth(-5).setAlpha(0.9);
      b.play(art.key);
      b.anims.setProgress(Math.random());
      if (this.rogue) b.setScrollFactor(0); // シームレスなマップでは画面の中を飛ぶ
      b.vx = Phaser.Math.FloatBetween(-30, 30);
      b.vy = Phaser.Math.FloatBetween(-20, 20);
      b.phase = Math.random() * 10;
      this.butterflies.push(b);
    }
  }

  updateBackground(delta) {
    if (!this.butterflies) return;
    const { width, height } = this.scale;
    const t = this.time.now;
    this.butterflies.forEach((b) => {
      b.vx += Phaser.Math.FloatBetween(-40, 40) * delta / 1000;
      b.vy += Phaser.Math.FloatBetween(-40, 40) * delta / 1000;
      b.vx = Phaser.Math.Clamp(b.vx, -40, 40);
      b.vy = Phaser.Math.Clamp(b.vy, -30, 30);
      b.x += b.vx * delta / 1000;
      b.y += b.vy * delta / 1000 + Math.sin(t * 0.004 + b.phase) * 0.3;
      if (b.x < 10 || b.x > width - 10) b.vx = -b.vx;
      if (b.y < 10 || b.y > height - 10) b.vy = -b.vy;
      b.x = Phaser.Math.Clamp(b.x, 10, width - 10);
      b.y = Phaser.Math.Clamp(b.y, 10, height - 10);
      b.flipX = b.vx < 0;
    });
  }

  // 右上（SCORE の下）のミニマップと、今いるエリアの名前
  createMinimap() {
    const cell = 16;
    const gap = 2;
    const right = 788;
    const top = 108;
    const left = right - (cell * WORLD_COLS + gap * (WORLD_COLS - 1));
    this.minimapCells = [];
    for (let y = 0; y < WORLD_ROWS; y += 1) {
      for (let x = 0; x < WORLD_COLS; x += 1) {
        const r = this.add.rectangle(left + x * (cell + gap), top + y * (cell * 0.75 + gap), cell, cell * 0.75, 0x2e5a2a, 0.75)
          .setOrigin(0).setStrokeStyle(1, 0xffffff, 0.5).setDepth(50);
        r.ax = x; r.ay = y;
        this.minimapCells.push(r);
      }
    }
    this.areaNameText = this.add.text(right, top + WORLD_ROWS * (cell * 0.75 + gap) + 2, '', {
      fontFamily: 'sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0b1a', strokeThickness: 3,
    }).setOrigin(1, 0).setDepth(50);
    this.visited = new Set([`${this.area.x},${this.area.y}`]);
    this.updateMinimap();
  }

  updateMinimap() {
    if (!this.minimapCells) return;
    this.minimapCells.forEach((r) => {
      const here = r.ax === this.area.x && r.ay === this.area.y;
      const seen = this.visited.has(`${r.ax},${r.ay}`);
      r.setFillStyle(here ? 0xffe27a : seen ? 0x7ccb5b : 0x2e5a2a, here ? 1 : 0.75);
    });
    this.areaNameText.setText(areaAt(this.area.x, this.area.y).name);
  }

  // プレイヤーが画面の端を押しているか調べ、となりのエリアがあれば移動する
  checkAreaExit() {
    const { width, height } = this.scale;
    const half = PLAYER_SIZE / 2 + 1;
    for (const p of this.players) {
      if (p.down) continue;
      const { x, y } = p.rect;
      let dx = 0;
      let dy = 0;
      if (x <= half && p.moveX < 0) dx = -1;
      else if (x >= width - half && p.moveX > 0) dx = 1;
      else if (y <= half && p.moveY < 0) dy = -1;
      else if (y >= height - half && p.moveY > 0) dy = 1;
      if ((dx || dy) && areaAt(this.area.x + dx, this.area.y + dy)) {
        this.changeArea(dx, dy);
        return;
      }
    }
  }

  // となりのエリアへ移動（画面が暗転 → 敵・弾・アイテムを片付け → 反対側の端から登場）
  changeArea(dx, dy) {
    if (this.areaChanging) return;
    this.areaChanging = true;
    this.players.forEach((p) => p.rect.body.setVelocity(0, 0));
    const cam = this.cameras.main;
    cam.fadeOut(AREA_FADE_TIME, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (!this.sys.isActive()) return;
      const { width, height } = this.scale;
      this.area = { x: this.area.x + dx, y: this.area.y + dy };
      this.areaSerial += 1;
      this.visited.add(`${this.area.x},${this.area.y}`);
      this.clearField();
      this.bgImage.setTexture(ensureAreaTexture(this, this.area.x, this.area.y));
      const edge = PLAYER_SIZE / 2 + 30;
      this.players.forEach((p) => {
        let nx = p.rect.x;
        let ny = p.rect.y;
        if (dx === 1) nx = edge;
        if (dx === -1) nx = width - edge;
        if (dy === 1) ny = edge;
        if (dy === -1) ny = height - edge;
        // 2 人が重ならないように少しずらす
        if (dx) ny = Phaser.Math.Clamp(ny, edge, height - edge);
        if (dy) nx = Phaser.Math.Clamp(nx, edge, width - edge);
        p.rect.body.reset(nx, ny);
        p.cute.container.setPosition(nx, ny);
      });
      this.updateMinimap();
      cam.fadeIn(AREA_FADE_TIME + 60, 0, 0, 0);
      this.areaChanging = false;
      this.showAreaName();
    });
  }

  // エリアに入ったときに名前を画面上部にふわっと出す
  showAreaName() {
    const t = this.add.text(this.scale.width / 2, 150, areaAt(this.area.x, this.area.y).name, {
      fontFamily: 'sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#ffffff', stroke: '#2e5a2a', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(60).setAlpha(0).setScrollFactor(0);
    this.tweens.add({ targets: t, alpha: 1, y: 140, duration: 300 });
    this.tweens.add({ targets: t, alpha: 0, duration: 400, delay: 1300, onComplete: () => t.destroy() });
  }

  // 敵・ビーム・アイテムを全部消す（エリア移動のとき）
  clearField() {
    this.enemies.forEach((e) => { e.dead = true; e.destroy(); });
    this.enemies = [];
    // ボスもいなくなる（しばらくするとまた出てくる）
    if (this.boss) {
      this.boss = null;
      this.destroyBossBar();
      this.bossTimer = Math.min(this.bossTimer, 15000);
    }
    this.clearBossShots();
    this.beams.forEach((b) => this.killBeam(b));
    this.beams = [];
    this.items.forEach((it) => it.destroy());
    this.items = [];
  }

  // 必殺ゲージ（画面下の中央）と、カットイン演出用の部品を作っておく
  createSpecialUI() {
    const font = { fontFamily: 'sans-serif', color: '#ffffff', stroke: '#0b1030', strokeThickness: 3 };
    this.gauges = [0, 1].map((i) => {
      const y = GAUGE_Y - i * 22;
      const label = this.add.text(GAUGE_X - 8, y, '', { ...font, fontSize: '13px', fontStyle: 'bold' })
        .setOrigin(1, 0.5).setDepth(50);
      const frame = this.add.rectangle(GAUGE_X, y, GAUGE_W, GAUGE_H, 0x0b1030, 0.75)
        .setOrigin(0, 0.5).setStrokeStyle(2, 0xffffff, 0.8).setDepth(50);
      const fill = this.add.rectangle(GAUGE_X + 2, y, 0, GAUGE_H - 4, 0xffcc00)
        .setOrigin(0, 0.5).setDepth(51);
      const ticks = this.add.graphics().setDepth(52);
      ticks.lineStyle(1, 0x0b1030, 0.6);
      for (let k = 1; k < SPECIAL_MAX; k += 1) {
        const tx = GAUGE_X + (GAUGE_W * k) / SPECIAL_MAX;
        ticks.lineBetween(tx, y - GAUGE_H / 2 + 2, tx, y + GAUGE_H / 2 - 2);
      }
      const ready = this.add.text(GAUGE_X + GAUGE_W + 4, y, '', { ...font, fontSize: '12px', fontStyle: 'bold', color: '#ffe27a' })
        .setOrigin(0, 0.5).setDepth(52);
      // スキル（にゃんこ流星群）のクールタイム表示（ゲージの左）
      const skill = this.add.text(GAUGE_X - 70, y, '', { ...font, fontSize: '12px', fontStyle: 'bold', color: '#c8f7ff' })
        .setOrigin(1, 0.5).setDepth(52);
      return { label, frame, fill, ticks, ready, skill, shown: null };
    });

    // カットイン（必殺技を使った瞬間に画面を横切る帯 + キャラの大きな顔 + 技名）
    const { width, height } = this.scale;
    const ci = this.add.container(0, 0).setDepth(300).setVisible(false);
    const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.55);
    const band = this.add.polygon(0, 0, [0, 190, width, 130, width, 410, 0, 470], 0xffcc00).setOrigin(0, 0);
    const bandEdge = this.add.graphics();
    bandEdge.lineStyle(6, 0xffffff, 1);
    bandEdge.lineBetween(0, 190, width, 130);
    bandEdge.lineBetween(0, 470, width, 410);
    const lines = this.add.graphics(); // 集中線っぽいスピード線
    // カットインに出てくる水着の女の子（コードで描画。水着の色はプレイヤーの色）
    const girl = this.add.graphics();
    const portrait = { container: this.add.container(0, 0, [girl]), girl };
    const title = this.add.text(width - 40, 250, '必殺！', {
      fontFamily: 'sans-serif', fontSize: '56px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#1d1d33', strokeThickness: 8,
    }).setOrigin(1, 0.5);
    const name = this.add.text(width - 40, 330, SPECIAL_NAME, {
      fontFamily: 'sans-serif', fontSize: '38px', fontStyle: 'bold', color: '#ffe27a',
      stroke: '#1d1d33', strokeThickness: 7,
    }).setOrigin(1, 0.5);
    const who = this.add.text(width - 40, 385, '', {
      fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#1d1d33', strokeThickness: 5,
    }).setOrigin(1, 0.5);
    ci.add([dim, band, lines, bandEdge, portrait.container, title, name, who]);
    this.cutin = { container: ci, dim, band, lines, portrait, title, name, who };
    this.updateSpecialUI();
  }

  addSpecial(player, n) {
    const before = player.special;
    player.special = Math.min(SPECIAL_MAX, player.special + n);
    if (before < SPECIAL_MAX && player.special === SPECIAL_MAX) {
      // 満タンになったらゲージがぷるんと弾む
      const g = this.gauges[player.index];
      this.tweens.add({ targets: [g.frame, g.fill], scaleY: { from: 1.8, to: 1 }, duration: 300, ease: 'Back.Out' });
    }
    this.updateSpecialUI();
  }

  updateSpecialUI(time = 0) {
    if (!this.gauges) return;
    this.gauges.forEach((g, i) => {
      const p = this.players[i];
      const visible = !!p;
      [g.label, g.frame, g.fill, g.ticks, g.ready, g.skill].forEach((o) => o.setVisible(visible));
      if (!p) return;
      // スキル：使えるときは「スキル C OK!」が光る、クールタイム中は残り秒数
      const skillLeft = p.skillReadyAt - this.time.now;
      if (skillLeft <= 0) {
        const key = this.isTouch && i === 0 ? '' : ` ${i === 0 ? 'C' : 'H'}`;
        g.skill.setText(`スキル${key} OK!`).setColor('#7affff').setAlpha(0.65 + Math.sin(time * 0.01) * 0.35);
      } else {
        g.skill.setText(`スキル ${(skillLeft / 1000).toFixed(1)}`).setColor('#a8b4c8').setAlpha(1);
      }
      const full = p.special >= SPECIAL_MAX;
      const ok = this.isTouch && i === 0 ? '発動OK!' : `${i === 0 ? 'X' : 'P'}で発動!`;
      g.label.setText(this.players.length > 1 ? `${i + 1}P 必殺` : '必殺');
      const w = ((GAUGE_W - 4) * p.special) / SPECIAL_MAX;
      if (g.fill.width !== w) g.fill.setSize(w, GAUGE_H - 4);
      if (full) {
        // 満タン：虹色にきらきら + 「OK!」
        const color = Phaser.Display.Color.HSVToRGB((time / 1200 + i * 0.5) % 1, 0.75, 1).color;
        g.fill.setFillStyle(color);
        g.ready.setText(ok);
        g.ready.setAlpha(0.6 + Math.sin(time * 0.012) * 0.4);
      } else {
        g.fill.setFillStyle(PLAYER_COLORS[p.colorIndex]);
        g.ready.setText(`${p.special}/${SPECIAL_MAX}`);
        g.ready.setAlpha(1);
      }
    });
    if (this.skillBtn) {
      const ready = this.players[0].skillReadyAt <= this.time.now;
      this.skillBtn.setFillStyle(ready ? 0x7affff : 0xffffff, ready ? 0.3 + Math.sin(time * 0.01) * 0.12 : 0.12);
    }
    if (this.specialBtn) {
      const ready = this.players[0].special >= SPECIAL_MAX;
      this.specialBtn.setFillStyle(ready ? 0xffcc00 : 0xffffff, ready ? 0.35 + Math.sin(time * 0.012) * 0.15 : 0.2);
    }
  }

  // 回復アイテム：体力が 1〜3 回復（最大 5 まで）
  healPlayer(player, item) {
    const { x, y } = item;
    const before = player.hp;
    player.hp = Math.min(PLAYER_MAX_HP, player.hp + item.heal);
    const gained = player.hp - before;
    item.destroy();
    const ring = this.add.circle(x, y, ITEM_RADIUS, HEAL_ITEM_COLOR, 0).setStrokeStyle(3, HEAL_ITEM_COLOR).setDepth(9);
    this.tweens.add({ targets: ring, scale: 3, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
    // 自機：やさしく光ってぷにっと弾む + 小さなハートが舞い上がる
    const px = player.rect.x;
    const py = player.rect.y;
    const glow = this.add.circle(px, py, 26, 0x7dffb0, 0.6).setDepth(12);
    this.tweens.add({ targets: glow, scale: 1.8, alpha: 0, duration: 420, onComplete: () => glow.destroy() });
    this.tweens.add({ targets: player.cute.body, scale: { from: 1.25, to: 1 }, duration: 300, ease: 'Back.Out' });
    for (let k = 0; k < 4; k += 1) {
      const h = this.add.image(px + Phaser.Math.Between(-18, 18), py, 'heart').setTint(0xff5c8a).setScale(0.6).setDepth(12);
      this.tweens.add({
        targets: h, y: py - 40 - k * 8, alpha: 0, duration: 700, delay: k * 70, onComplete: () => h.destroy(),
      });
    }
    const pop = this.add.text(x, y - 20, gained > 0 ? `体力 +${gained}!` : '体力MAX!', {
      fontFamily: 'sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ff7aa0',
      stroke: '#ffffff', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: pop, y: y - 50, alpha: 0, duration: 900, onComplete: () => pop.destroy() });
    // UI：増えたハートがぽんっと出てくる
    this.updateHpUI();
    const row = this.hpRows && this.hpRows[player.index];
    if (row) {
      for (let k = before; k < player.hp; k += 1) {
        const heart = row.hearts[k];
        this.tweens.killTweensOf(heart);
        this.tweens.add({ targets: heart, scale: { from: 1.8, to: 1 }, duration: 350, delay: (k - before) * 80, ease: 'Back.Out' });
      }
    }
  }

  // スキル（C / H キー・「スキル」ボタン）：えらんだキャラによって技が違う
  trySkill(player) {
    if (!player || player.down || this.gameOver || this.countdownActive || this.cutinActive || this.areaChanging) return;
    const now = this.time.now;
    if (now < player.skillReadyAt) return;
    const ch = player.char;
    // ローグライトの「クールダウン」でクールタイムが短くなる
    player.skillReadyAt = now + ch.cooldown * (1 - this.rogueLv('cool') * 0.12);
    const color = PLAYER_COLORS[player.colorIndex];
    const { x, y } = player.rect;
    // 頭の上に技名（プレイヤーの色）
    const shout = this.add.text(x, y - 46, `${ch.skillName}！`, {
      fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold',
      color: Phaser.Display.Color.IntegerToColor(color).rgba, stroke: '#1d1d33', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(60).setScale(0.4);
    this.tweens.add({ targets: shout, scale: 1, duration: 260, ease: 'Back.Out' });
    this.tweens.add({ targets: shout, y: y - 80, alpha: 0, duration: 500, delay: 700, onComplete: () => shout.destroy() });
    if (ch.skill === 'hop') this.skillHop(player, color);
    else if (ch.skill === 'dash') this.skillDash(player, color);
    else if (ch.skill === 'blizzard') this.skillBlizzard(player, color);
    else this.skillMeteor(player, color);
  }

  // ねこ「にゃんこ流星群」：魔法がはじけて、近くの敵に流れ星（pixelfx）が降りそそぐ
  skillMeteor(player, color) {
    const palette = rampFrom(color);
    const { x, y } = player.rect;
    const serial = this.areaSerial;

    // 1. ためて、はじける（mana-burst。原点は足元なので少し下にずらして体の中心ではじけさせる）
    this.tweens.add({ targets: player.cute.body, scale: { from: 1.4, to: 1 }, duration: 350, ease: 'Back.Out' });
    this.pfx.play(manaBurst, x, y + 40, { palette });

    // 2. ねらう場所：近い敵から順に最大 5 体。足りなければプレイヤーのまわりにも落とす
    const v = this.view();
    const targets = this.enemies
      .filter((e) => !e.dead)
      .map((e) => ({ enemy: e, d: Phaser.Math.Distance.Between(x, y, e.x, e.y) }))
      .filter((t) => t.d <= SKILL_RANGE)
      .sort((a, b) => a.d - b.d)
      .slice(0, SKILL_TARGETS)
      .map((t) => ({ enemy: t.enemy, x: t.enemy.x, y: t.enemy.y }));
    while (targets.length < SKILL_MIN_STRIKES) {
      const a = Math.random() * Math.PI * 2;
      const r = Phaser.Math.Between(90, 190);
      targets.push({
        enemy: null,
        x: Phaser.Math.Clamp(x + Math.cos(a) * r, v.x + 40, v.x + v.w - 40),
        y: Phaser.Math.Clamp(y + Math.sin(a) * r, v.y + 60, v.y + v.h - 40),
      });
    }

    // 3. 流れ星を順番に落とす（star-fall）。着弾で範囲の敵をたおす
    targets.forEach((t, i) => {
      this.time.delayedCall(220 + i * SKILL_STRIKE_GAP, () => {
        if (this.areaSerial !== serial || this.gameOver) return;
        const tx = t.enemy && !t.enemy.dead ? t.enemy.x : t.x;
        const ty = t.enemy && !t.enemy.dead ? t.enemy.y : t.y;
        this.pfx.play(starFall, tx, ty + 12, { palette, seed: Phaser.Math.Between(1, 99999) });
        // 着弾地点に小さな光の印（どこに落ちるか分かるように）
        const mark = this.add.circle(tx, ty, SKILL_RADIUS * 0.5, color, 0.18).setStrokeStyle(2, 0xffffff, 0.7).setDepth(6);
        this.tweens.add({ targets: mark, scale: { from: 0.4, to: 1 }, duration: SKILL_LAND_DELAY, ease: 'Sine.Out' });
        this.time.delayedCall(SKILL_LAND_DELAY, () => {
          mark.destroy();
          if (this.areaSerial !== serial || this.gameOver) return;
          this.skillImpact(player, tx, ty, color);
        });
      });
    });
  }

  // 流れ星の着弾：光の輪が広がり、範囲の敵をたおす
  skillImpact(player, x, y, color) {
    this.cameras.main.shake(120, 0.004);
    const ring = this.add.circle(x, y, SKILL_RADIUS, color, 0).setStrokeStyle(4, 0xffffff, 0.9).setDepth(9);
    this.tweens.add({
      targets: ring, scale: { from: 0.3, to: 1.1 }, alpha: { from: 1, to: 0 }, duration: 360, ease: 'Cubic.Out',
      onComplete: () => ring.destroy(),
    });
    this.enemies
      .filter((e) => !e.dead && Phaser.Math.Distance.Between(x, y, e.x, e.y) <= SKILL_RADIUS)
      .forEach((e) => this.defeatEnemy(e, player));
  }

  // うさぎ「ぴょんぴょんドスン」：大ジャンプ → 着地の衝撃波でまわりの敵をたおし、遠くの敵は押し返す
  skillHop(player, color) {
    const serial = this.areaSerial;
    player.guardUntil = this.time.now + HOP_TIME + SKILL_GUARD;
    this.tweens.add({ targets: player.cute.body, scaleY: { from: 0.7, to: 1 }, duration: 160, ease: 'Back.Out' });
    const hop = { v: 0 };
    this.tweens.add({
      targets: hop, v: HOP_HEIGHT, duration: HOP_TIME / 2, ease: 'Quad.Out', yoyo: true,
      onUpdate: () => { player.hopOffset = hop.v; },
      onComplete: () => {
        player.hopOffset = 0;
        if (this.areaSerial !== serial || this.gameOver || player.down) return;
        const { x, y } = player.rect;
        this.cameras.main.shake(200, 0.008);
        // 地面がひび割れて衝撃波（ground-slam。原点は足元）
        this.pfx.play(groundSlam, x, y + 18, { palette: rampFrom(color), reach: Math.round(HOP_RADIUS / PIXEL_SCALE), seed: Phaser.Math.Between(1, 99999) });
        const ring = this.add.circle(x, y, HOP_RADIUS, color, 0.12).setStrokeStyle(5, 0xffffff, 0.9).setDepth(9);
        this.tweens.add({
          targets: ring, scale: { from: 0.2, to: 1 }, alpha: { from: 1, to: 0 }, duration: 420, ease: 'Cubic.Out',
          onComplete: () => ring.destroy(),
        });
        this.enemies.filter((e) => !e.dead).forEach((e) => {
          const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
          if (d <= HOP_RADIUS) this.defeatEnemy(e, player);
          else if (d <= HOP_PUSH_RADIUS) {
            const a = Math.atan2(e.y - y, e.x - x);
            this.tweens.add({ targets: e, x: e.x + Math.cos(a) * 90, y: e.y + Math.sin(a) * 90, duration: 260, ease: 'Quad.Out' });
          }
        });
      },
    });
  }

  // いぬ「わんわん突進」：向いている方向へ一気に突進。触れた敵をはねとばし、最後に「WAN!」
  skillDash(player, color) {
    const serial = this.areaSerial;
    const now = this.time.now;
    player.dashDir = player.aimDir.clone().normalize();
    player.dashUntil = now + DASH_TIME;
    player.guardUntil = now + DASH_TIME + SKILL_GUARD;
    this.tweens.add({ targets: player.cute.body, scaleX: { from: 1.3, to: 1 }, duration: 250, ease: 'Back.Out' });
    this.time.delayedCall(DASH_TIME, () => {
      if (this.areaSerial !== serial || this.gameOver || player.down) return;
      const { x, y } = player.rect;
      this.cameras.main.shake(140, 0.006);
      this.pfx.play(cartoonPow, x, y, { text: 'WAN!', seed: Phaser.Math.Between(1, 99999) });
      this.enemies
        .filter((e) => !e.dead && Phaser.Math.Distance.Between(x, y, e.x, e.y) <= DASH_POW_RADIUS)
        .forEach((e) => this.defeatEnemy(e, player));
    });
  }

  // 突進中（毎フレーム）：残像を出して、触れた敵をたおす
  updateDogDash(player, time) {
    const { x, y } = player.rect;
    if (!player.lastGhost || time - player.lastGhost > 30) {
      player.lastGhost = time;
      const ghost = this.add.circle(x, y, 18, PLAYER_COLORS[player.colorIndex], 0.45).setDepth(9);
      this.tweens.add({ targets: ghost, alpha: 0, scale: 0.6, duration: 260, onComplete: () => ghost.destroy() });
    }
    this.enemies
      .filter((e) => !e.dead && Phaser.Math.Distance.Between(x, y, e.x, e.y) <= e.r + DASH_HIT)
      .forEach((e) => {
        this.pfx.play(hitSpark, e.x, e.y, { palette: rampFrom(PLAYER_COLORS[player.colorIndex]) });
        this.defeatEnemy(e, player);
      });
  }

  // ペンギン「ペンギンブリザード」：冷気の輪でまわりの敵をたおし、画面に残った敵をしばらく凍らせる
  skillBlizzard(player, color) {
    const { x, y } = player.rect;
    player.guardUntil = this.time.now + 600 + SKILL_GUARD;
    this.tweens.add({ targets: player.cute.body, scale: { from: 1.35, to: 1 }, duration: 350, ease: 'Back.Out' });
    this.pfx.play(frostNova, x, y + 18, { reach: Math.round(BLIZZARD_RADIUS / PIXEL_SCALE), seed: Phaser.Math.Between(1, 99999) });
    this.cameras.main.flash(200, 200, 240, 255);
    const ring = this.add.circle(x, y, BLIZZARD_RADIUS, 0xa6ecff, 0.18).setStrokeStyle(4, 0xffffff, 0.9).setDepth(9);
    this.tweens.add({
      targets: ring, scale: { from: 0.2, to: 1 }, alpha: { from: 1, to: 0 }, duration: 500, ease: 'Cubic.Out',
      onComplete: () => ring.destroy(),
    });
    const until = this.time.now + BLIZZARD_FREEZE;
    this.enemies.filter((e) => !e.dead).forEach((e) => {
      if (Phaser.Math.Distance.Between(x, y, e.x, e.y) <= BLIZZARD_RADIUS + e.r) this.defeatEnemy(e, player);
      else {
        e.frozenUntil = Math.max(e.frozenUntil || 0, until);
        e.ice.setVisible(true);
      }
    });
  }

  // ゲージが満タンなら必殺技を発動（カットイン → 画面の敵を全部やっつける）
  trySpecial(player) {
    if (!player || player.down || this.gameOver || this.countdownActive || this.cutinActive || player.special < SPECIAL_MAX) return;
    player.special = 0;
    this.updateSpecialUI();
    this.cutinActive = true;
    this.playCutin(player, () => this.specialBlast(player));
  }

  playCutin(player, onDone) {
    const { width } = this.scale;
    const c = this.cutin;
    const color = PLAYER_COLORS[player.colorIndex];
    c.band.setFillStyle(color);
    this.drawSwimsuitGirl(c.portrait.girl, color);
    c.who.setText(this.players.length > 1 ? `${player.index + 1}P の必殺技` : '');
    // スピード線
    c.lines.clear();
    c.lines.lineStyle(3, 0xffffff, 0.55);
    for (let k = 0; k < 18; k += 1) {
      const y = Phaser.Math.Between(150, 450);
      const x = Phaser.Math.Between(0, width);
      c.lines.lineBetween(x, y, x + Phaser.Math.Between(60, 180), y - 10);
    }
    c.container.setVisible(true);
    c.dim.setAlpha(0);
    c.band.x = width; c.lines.x = width;
    c.portrait.container.setPosition(-200, 300).setAngle(-6);
    [c.title, c.name, c.who].forEach((t) => { t.setAlpha(0); t.x = width + 200; });
    this.tweens.add({ targets: c.dim, alpha: 1, duration: 150 });
    this.tweens.add({ targets: [c.band, c.lines], x: 0, duration: 220, ease: 'Cubic.Out' });
    this.tweens.add({ targets: c.lines, x: -120, duration: 800, delay: 220 });
    this.tweens.add({ targets: c.portrait.container, x: 165, duration: 320, delay: 120, ease: 'Back.Out' });
    this.tweens.add({ targets: c.portrait.container, x: 190, duration: 550, delay: 440 });
    [c.title, c.name, c.who].forEach((t, k) => {
      this.tweens.add({ targets: t, x: width - 40, alpha: 1, duration: 260, delay: 220 + k * 120, ease: 'Back.Out' });
    });
    this.cameras.main.shake(SPECIAL_CUTIN_TIME * 0.4, 0.004);
    // 帯ごと画面の外へ抜けていく
    this.time.delayedCall(SPECIAL_CUTIN_TIME - 260, () => {
      this.tweens.add({ targets: [c.band, c.lines, c.portrait.container, c.title, c.name, c.who], x: `-=${width + 300}`, duration: 260, ease: 'Cubic.In' });
      this.tweens.add({ targets: c.dim, alpha: 0, duration: 260 });
    });
    this.time.delayedCall(SPECIAL_CUTIN_TIME, () => {
      c.container.setVisible(false);
      onDone();
    });
  }

  // カットイン用：アニメ調の美少女（大きなキラキラ瞳・とがったあご・つやのある髪・ねこみみカチューシャ・
  // フリルのワンピース水着・浮き輪・ウインクでピース）。すべてコードで描画するオリジナルデザイン
  drawSwimsuitGirl(g, suitColor) {
    const line = 0x2a1830;
    const skin = 0xfff0e6;
    const skinShade = 0xf6cdbd;
    const hair = 0xf2a7c3; // パステルピンクの髪
    const hairDark = 0xd5779e;
    const hairLight = 0xffe3ee;
    // 2 次ベジェ曲線の点列
    const bez = (p0, p1, p2, n = 10) => {
      const pts = [];
      for (let k = 0; k <= n; k += 1) {
        const t = k / n;
        const u = 1 - t;
        pts.push({ x: u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], y: u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1] });
      }
      return pts;
    };
    const shape = (pts, fill, stroke = line, width = 3) => {
      g.fillStyle(fill, 1);
      g.fillPoints(pts, true);
      if (stroke !== null) {
        g.lineStyle(width, stroke, 1);
        g.strokePoints(pts, true);
      }
    };
    // 毛束（根元 → 先端がとがる）
    const lock = (x0, y0, cx, cy, x1, y1, w, fill = hair) => {
      const left = bez([x0 - w, y0], [cx - w * 0.6, cy], [x1, y1]);
      const right = bez([x1, y1], [cx + w * 0.6, cy], [x0 + w, y0]);
      shape([...left, ...right], fill);
    };
    g.clear();

    // うしろ髪とツインテール（ふんわり流れる長い毛束）
    lock(-70, -80, -150, 20, -110, 175, 34);
    lock(-80, -70, -120, 40, -70, 165, 22, hairDark);
    lock(70, -80, 150, 20, 110, 175, 34);
    lock(80, -70, 120, 40, 70, 165, 22, hairDark);
    g.lineStyle(4, line, 1);
    g.fillStyle(hair, 1);
    g.fillCircle(0, -62, 80); g.strokeCircle(0, -62, 80);
    lock(-40, -40, -66, 40, -50, 70, 26); // 顔の横のうしろ髪
    lock(40, -40, 66, 40, 50, 70, 26);
    // リボンの髪ゴム
    [-1, 1].forEach((s) => {
      const bx = s * 78;
      g.fillStyle(0xff4f8b, 1);
      g.lineStyle(3, line, 1);
      g.fillTriangle(bx, -76, bx - s * 26, -96, bx - s * 22, -58);
      g.strokeTriangle(bx, -76, bx - s * 26, -96, bx - s * 22, -58);
      g.fillTriangle(bx, -76, bx + s * 22, -98, bx + s * 26, -60);
      g.strokeTriangle(bx, -76, bx + s * 22, -98, bx + s * 26, -60);
      g.fillCircle(bx, -76, 8); g.strokeCircle(bx, -76, 8);
    });

    // ねこみみカチューシャ（プレイヤーの色）
    g.lineStyle(4, line, 1);
    g.fillStyle(suitColor, 1);
    g.fillTriangle(-68, -112, -28, -136, -76, -178); g.strokeTriangle(-68, -112, -28, -136, -76, -178);
    g.fillTriangle(68, -112, 28, -136, 76, -178); g.strokeTriangle(68, -112, 28, -136, 76, -178);
    g.fillStyle(0xffc2d6, 1);
    g.fillTriangle(-62, -122, -40, -136, -70, -162);
    g.fillTriangle(62, -122, 40, -136, 70, -162);

    // 首・肩・腕（ほっそり）
    g.fillStyle(skin, 1);
    g.lineStyle(3, line, 1);
    g.fillRect(-12, 6, 24, 34);
    g.fillStyle(skinShade, 1); g.fillRect(-12, 6, 24, 8); // あごの影
    g.fillStyle(skin, 1);
    g.fillEllipse(0, 72, 132, 70); g.strokeEllipse(0, 72, 132, 70);
    g.lineBetween(-12, 22, -12, 40); g.lineBetween(12, 22, 12, 40);
    g.fillEllipse(-66, 104, 26, 84); g.strokeEllipse(-66, 104, 26, 84);
    g.lineStyle(2, skinShade, 1);
    g.lineBetween(-22, 50, -6, 56); g.lineBetween(22, 50, 6, 56); // 鎖骨
    // ワンピース水着（細い肩ひも + フリル + 胸元のリボン）
    g.fillStyle(suitColor, 1);
    g.lineStyle(3, line, 1);
    g.fillRect(-40, 44, 8, 28); g.fillRect(32, 44, 8, 28);
    g.fillRoundedRect(-52, 66, 104, 96, 24); g.strokeRoundedRect(-52, 66, 104, 96, 24);
    g.fillStyle(0xffffff, 1);
    for (let k = 0; k < 7; k += 1) g.fillCircle(-46 + k * 15.3, 68, 8.5);
    g.fillStyle(0xff4f8b, 1);
    g.fillTriangle(0, 88, -16, 78, -16, 98); g.fillTriangle(0, 88, 16, 78, 16, 98);
    g.fillCircle(0, 88, 6);
    g.fillStyle(0xffffff, 0.9); g.fillCircle(-2, 86, 2.5);
    // 浮き輪（赤白しま）
    g.lineStyle(26, 0xffffff, 1);
    g.strokeEllipse(0, 150, 190, 60);
    g.lineStyle(26, 0xff004d, 1);
    for (let k = 0; k < 4; k += 1) {
      const a0 = (Math.PI / 2) * k;
      g.beginPath();
      for (let t = 0; t <= 8; t += 1) {
        const a = a0 + (t / 8) * (Math.PI / 4);
        const px = Math.cos(a) * 95;
        const py = 150 + Math.sin(a) * 30;
        if (t === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    }
    g.lineStyle(4, 0xffffff, 0.7);
    g.beginPath(); g.arc(0, 150, 80, Math.PI * 1.15, Math.PI * 1.45); g.strokePath();

    // 顔（ほおはふっくら、あごは小さくとがったアニメ顔）
    const face = [];
    for (let k = 0; k <= 16; k += 1) {
      const a = Math.PI + (Math.PI * k) / 16;
      face.push({ x: Math.cos(a) * 60, y: -46 + Math.sin(a) * 60 });
    }
    face.push(...bez([60, -46], [60, -6], [26, 12], 8).slice(1));
    face.push(...bez([26, 12], [8, 24], [0, 26], 4).slice(1));
    face.push(...bez([0, 26], [-8, 24], [-26, 12], 4).slice(1));
    face.push(...bez([-26, 12], [-60, -6], [-60, -46], 8).slice(1));
    shape(face, skin, line, 4);

    // ほっぺ（ピンクのぼかし + 斜線）
    g.fillStyle(0xff8fb1, 0.35);
    g.fillEllipse(-36, -4, 30, 14); g.fillEllipse(36, -4, 30, 14);
    g.lineStyle(2, 0xff6f9c, 0.8);
    [-1, 1].forEach((s) => {
      for (let k = 0; k < 3; k += 1) {
        const bx = s * 36 + (k - 1) * 7;
        g.lineBetween(bx - 2, -1, bx + 3, -8);
      }
    });

    // 左目：大きなキラキラ瞳
    const ex = -25;
    const ey = -24;
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(ex, ey + 2, 34, 38);
    g.fillStyle(0x3b1f6e, 1); g.fillEllipse(ex + 2, ey + 3, 26, 36); // 瞳のふち（濃い紫）
    g.fillStyle(0x7a45d8, 1); g.fillEllipse(ex + 2, ey + 5, 21, 30);
    g.fillStyle(0xb48cff, 1); g.fillEllipse(ex + 2, ey + 11, 17, 16); // 下側を明るく
    g.fillStyle(0xe2d2ff, 1); g.fillEllipse(ex + 2, ey + 15, 11, 7);
    g.fillStyle(0x24103f, 1); g.fillEllipse(ex + 2, ey + 1, 10, 14); // ひとみ
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(ex - 4, ey - 6, 11, 13); // 大きなハイライト
    g.fillCircle(ex + 7, ey + 12, 3); // 小さなハイライト
    g.fillCircle(ex - 3, ey + 14, 1.6);
    g.fillTriangle(ex + 8, ey - 5, ex + 10, ey - 9, ex + 12, ey - 5); // きらっ
    g.fillTriangle(ex + 8, ey - 5, ex + 10, ey - 1, ex + 12, ey - 5);
    // 上まつげ（太いアイライン + はね上がり）
    const lash = bez([ex - 19, ey - 4], [ex - 2, ey - 26], [ex + 19, ey - 10], 10);
    g.lineStyle(6, line, 1); g.strokePoints(lash, false);
    g.fillStyle(line, 1);
    g.fillTriangle(ex - 19, ey - 4, ex - 27, ey - 6, ex - 16, ey - 12);
    g.fillTriangle(ex - 15, ey - 11, ex - 24, ey - 16, ex - 10, ey - 15);
    g.fillTriangle(ex + 19, ey - 10, ex + 24, ey - 6, ex + 15, ey - 13);
    g.lineStyle(2, line, 1);
    g.strokePoints(bez([ex - 10, ey + 20], [ex + 2, ey + 25], [ex + 13, ey + 19], 6), false); // 下まつげ
    g.lineStyle(2.5, hairDark, 1);
    g.strokePoints(bez([ex - 16, ey - 34], [ex - 2, ey - 41], [ex + 13, ey - 35], 6), false); // まゆ

    // 右目：ウインク（にっこり閉じた目 + まつげ）
    const wx = 25;
    const wy = -20;
    g.lineStyle(5, line, 1);
    g.strokePoints(bez([wx - 17, wy - 2], [wx, wy - 16], [wx + 17, wy - 2], 10), false);
    g.lineStyle(3, line, 1);
    g.lineBetween(wx + 15, wy - 4, wx + 23, wy - 9);
    g.lineBetween(wx + 10, wy - 9, wx + 15, wy - 15);
    g.lineStyle(2.5, hairDark, 1);
    g.strokePoints(bez([wx - 13, wy - 38], [wx + 2, wy - 44], [wx + 16, wy - 37], 6), false);

    // 小さな鼻と、あーんと開いた小さな口
    g.lineStyle(2, 0xd99a8c, 1);
    g.lineBetween(1, -6, -1, -2);
    const mouth = [...bez([-9, 6], [0, 9], [9, 6], 6), ...bez([9, 6], [0, 22], [-9, 6], 8).slice(1)];
    shape(mouth, 0xc2405f, line, 2.5);
    g.fillStyle(0xff8fa8, 1); g.fillEllipse(0, 13, 9, 5); // 舌

    // 前髪（とがった毛束を重ねる）+ 顔のよこの触覚
    g.fillStyle(hair, 1);
    g.fillEllipse(0, -96, 128, 46);
    lock(-48, -96, -66, -50, -58, 4, 12); // 顔まわりの長い毛
    lock(48, -96, 66, -50, 58, 4, 12);
    lock(-40, -104, -52, -76, -46, -44, 14);
    lock(-18, -110, -26, -80, -30, -50, 14);
    lock(4, -112, 0, -84, -6, -54, 13);
    lock(22, -110, 26, -82, 18, -50, 14);
    lock(44, -104, 52, -78, 44, -46, 14);
    // ふちどりの外側の髪の線（頭の丸み）
    g.lineStyle(4, line, 1);
    g.beginPath(); g.arc(0, -62, 80, Math.PI * 1.08, Math.PI * 1.92); g.strokePath();
    // 天使の輪（つやのハイライト）
    g.lineStyle(6, hairLight, 0.95);
    g.beginPath(); g.arc(0, -62, 66, Math.PI * 1.2, Math.PI * 1.38); g.strokePath();
    g.beginPath(); g.arc(0, -62, 66, Math.PI * 1.55, Math.PI * 1.78); g.strokePath();
    // アホ毛
    g.lineStyle(4, line, 1);
    const ahoge = bez([4, -140], [30, -170], [10, -184], 8);
    g.strokePoints(ahoge, false);
    g.lineStyle(2, hair, 1);
    g.strokePoints(ahoge, false);

    // ひまわりの髪かざり
    g.fillStyle(0xffcc00, 1);
    g.lineStyle(2, line, 1);
    for (let k = 0; k < 8; k += 1) {
      const a = (Math.PI * 2 * k) / 8;
      g.fillCircle(58 + Math.cos(a) * 10, -104 + Math.sin(a) * 10, 6.5);
    }
    g.fillStyle(0xab5236, 1); g.fillCircle(58, -104, 7); g.strokeCircle(58, -104, 7);

    // ピースサイン（ほっそりした指）
    g.fillStyle(skin, 1);
    g.lineStyle(3, line, 1);
    g.fillRoundedRect(74, -66, 11, 40, 5); g.strokeRoundedRect(74, -66, 11, 40, 5);
    g.fillRoundedRect(89, -62, 11, 38, 5); g.strokeRoundedRect(89, -62, 11, 38, 5);
    g.fillCircle(86, -18, 16); g.strokeCircle(86, -18, 16);
    g.fillEllipse(94, 14, 24, 50); g.strokeEllipse(94, 14, 24, 50);

    // キラキラ
    g.fillStyle(0xffffff, 1);
    [[-118, -140, 10], [124, -118, 8], [-112, 72, 7], [118, 60, 5]].forEach(([sx, sy, r]) => {
      g.fillTriangle(sx - r, sy, sx + r, sy, sx, sy - r * 2.2);
      g.fillTriangle(sx - r, sy, sx + r, sy, sx, sy + r * 2.2);
      g.fillTriangle(sx, sy - r, sx, sy + r, sx - r * 2.2, sy);
      g.fillTriangle(sx, sy - r, sx, sy + r, sx + r * 2.2, sy);
    });
  }

  // 斬撃 1 本（pixelfx の sword-slash。三日月形の光が走り、火花を散らして消える）
  // length: 斬撃の大きさ（px）。弧の中心が (x, y) に来るように原点をずらす
  slashLine(x, y, angle, length, color, delay = 0) {
    const radius = Phaser.Math.Clamp(Math.round(length / 4), 16, 150);
    // sword-slash の弧の中心は原点から (6, -26) ドット。向きに合わせて回してから引く
    const cx = 6 * PIXEL_SCALE;
    const cy = -26 * PIXEL_SCALE;
    const ox = x - (cx * Math.cos(angle) - cy * Math.sin(angle));
    const oy = y - (cx * Math.sin(angle) + cy * Math.cos(angle));
    const play = () => this.pfx.play(swordSlash, ox, oy, {
      palette: rampFrom(color), radius, angle, seed: Phaser.Math.Between(1, 99999),
    });
    if (delay > 0) this.time.delayedCall(delay, play);
    else play();
  }

  // 必殺技の本体：画面を何度も斬り裂く斬撃で、画面上の敵を全部やっつける
  specialBlast(player) {
    const { width, height } = this.scale;
    const v = this.view(); // 斬撃は今の画面に出す（ふつうのモードは 0, 0）
    const color = PLAYER_COLORS[player.colorIndex];
    this.cameras.main.flash(200, 255, 255, 255);
    this.cameras.main.shake(450, 0.01);
    const diag = Math.hypot(width, height);
    // 画面を横切る大きな斬撃（乱れ斬り → 最後に X 字）
    for (let k = 0; k < 6; k += 1) {
      const angle = Phaser.Math.FloatBetween(-0.9, 0.9) + (k % 2 ? Math.PI / 2 : 0);
      this.slashLine(
        v.x + width / 2 + Phaser.Math.Between(-160, 160), v.y + height / 2 + Phaser.Math.Between(-120, 120),
        angle, diag * 0.6, color, k * 55,
      );
    }
    // しめの X 字（double-slash。原点は足元なので、交差点が画面の中央に来るように下にずらす）
    [0.6, -0.6].forEach((a, k) => this.slashLine(v.x + width / 2, v.y + height / 2, a, diag * 0.7, color, 380 + k * 70));
    this.time.delayedCall(380, () => {
      this.pfx.play(doubleSlash, v.x + width / 2 - 60, v.y + height / 2 + 100, { palette: rampFrom(color), seed: Phaser.Math.Between(1, 99999) });
    });
    this.time.delayedCall(380, () => this.cameras.main.flash(120, 255, 255, 255));
    // 敵は 1 体ずつ斬られて、まっぷたつになってはじける
    // 画面に映っている敵（少しはみ出ていても）を斬る
    const targets = this.enemies.filter((e) => e.x > v.x - 40 && e.x < v.x + v.w + 40 && e.y > v.y - 40 && e.y < v.y + v.h + 40);
    targets.forEach((e, i) => {
      e.bySpecial = true;
      const delay = Math.min(480, 60 + i * 35);
      this.time.delayedCall(delay, () => {
        if (e.dead) return;
        const angle = Phaser.Math.FloatBetween(0, Math.PI);
        this.slashLine(e.x, e.y, angle, 90, color);
        this.splitEnemy(e, angle);
        this.defeatEnemy(e, player);
      });
    });
    this.time.delayedCall(560, () => { this.cutinActive = false; });
  }

  // 斬られた敵の半分ずつが左右に飛んでいく演出
  splitEnemy(e, angle) {
    const deg = Phaser.Math.RadToDeg(angle);
    [-1, 1].forEach((side) => {
      const start = side < 0 ? deg + 180 : deg;
      const halfArc = this.add.arc(e.x, e.y, e.r, start, start + 180, false, e.color)
        .setStrokeStyle(2, 0x1d1d33).setDepth(9);
      const nx = Math.cos(angle + (Math.PI / 2) * side);
      const ny = Math.sin(angle + (Math.PI / 2) * side);
      this.tweens.add({
        targets: halfArc, x: e.x + nx * 26, y: e.y + ny * 26, angle: side * 25, alpha: 0,
        duration: 420, ease: 'Cubic.Out', onComplete: () => halfArc.destroy(),
      });
    });
  }

  // 体力の表示（右上にハート）と、ダメージ時に画面のふちが赤く光る演出
  createHpUI() {
    // ハートのテクスチャ（白で描いて色はティントで変える）
    if (!this.textures.exists('heart')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(6, 6, 6);
      g.fillCircle(16, 6, 6);
      g.fillTriangle(0.5, 8.5, 21.5, 8.5, 11, 20);
      g.generateTexture('heart', 22, 21);
      g.destroy();
    }
    this.hpTop = this.scoreText.y + 22;
    this.hpRows = [0, 1].map((i) => {
      const y = this.hpTop + 10 + i * HP_ROW_H;
      const label = this.add.text(12, y, '', {
        fontFamily: 'sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#ffffff',
        stroke: '#0b1030', strokeThickness: 3,
      }).setOrigin(0, 0.5).setDepth(50);
      const hearts = [];
      for (let h = 0; h < PLAYER_MAX_HP; h += 1) {
        hearts.push(this.add.image(92 + h * 25, y, 'heart').setDepth(50));
      }
      return { label, hearts };
    });
    const { width, height } = this.scale;
    // 画面のふちの赤いフラッシュ（ダメージ時に一瞬光る）
    this.damageFlash = this.add.graphics().setDepth(140).setAlpha(0);
    for (let k = 0; k < 6; k += 1) {
      const t = 6 + k * 6;
      this.damageFlash.lineStyle(12, 0xff0033, 0.5 - k * 0.07);
      this.damageFlash.strokeRect(t, t, width - t * 2, height - t * 2);
    }
    this.updateHpUI();
  }

  updateHpUI() {
    if (!this.hpRows) return;
    this.hpRows.forEach((row, i) => {
      const p = this.players[i];
      row.label.setVisible(!!p);
      row.hearts.forEach((h, k) => {
        h.setVisible(!!p);
        if (!p) return;
        const full = k < p.hp;
        h.setTint(full ? 0xff3b5c : 0x3a3f5c);
        h.setAlpha(full ? 1 : 0.7);
      });
      if (p) row.label.setText(this.players.length > 1 ? `${i + 1}P 体力` : '体力');
    });
    // アイテム効果の表示はハートの下に
    if (this.powerText) this.powerText.setY(this.hpTop + this.players.length * HP_ROW_H + 2);
  }

  // 敵に触れたら体力 -1（直後は少し無敵。触れていた敵は押し返す）
  damagePlayer(player, touching, time) {
    if (this.cutinActive || time < player.invincibleUntil || time < player.guardUntil) return; // 必殺技の演出中・無敵中・スキルの動きの間はダメージ無し
    player.hp = Math.max(0, player.hp - 1);
    player.invincibleUntil = time + INVINCIBLE_TIME;
    const { x, y } = player.rect;
    // 触れていた敵を押し返す（1 回の接触で 1 ダメージにするため）
    touching.forEach((e) => {
      const a = Math.atan2(e.y - y, e.x - x);
      this.tweens.add({
        targets: e, x: e.x + Math.cos(a) * KNOCKBACK_DIST, y: e.y + Math.sin(a) * KNOCKBACK_DIST,
        duration: 220, ease: 'Quad.Out',
      });
    });
    // 自機：赤く光ってぎゅっと縮む + 「-1」
    const body = player.cute.body;
    const flash = this.add.circle(x, y, 26, 0xff2244, 0.75).setDepth(12);
    this.tweens.add({ targets: flash, scale: 1.8, alpha: 0, duration: 320, onComplete: () => flash.destroy() });
    this.tweens.add({ targets: body, scale: { from: 0.7, to: 1 }, duration: 260, ease: 'Back.Out' });
    const pop = this.add.text(x, y - 28, '-1', {
      fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ff4466',
      stroke: '#ffffff', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: pop, y: y - 60, alpha: 0, duration: 700, onComplete: () => pop.destroy() });
    // 画面：ゆれる + ふちが赤く光る
    this.cameras.main.shake(180, 0.008);
    this.damageFlash.setAlpha(1);
    this.tweens.killTweensOf(this.damageFlash);
    this.tweens.add({ targets: this.damageFlash, alpha: 0, duration: 450 });
    // UI：減ったハートが弾けて、残りのハートがぷるっと震える
    this.updateHpUI();
    const row = this.hpRows[player.index];
    const lost = row.hearts[player.hp];
    if (lost) {
      const ghost = this.add.image(lost.x, lost.y, 'heart').setTint(0xff3b5c).setDepth(51);
      this.tweens.add({ targets: ghost, scale: 2.2, alpha: 0, duration: 450, onComplete: () => ghost.destroy() });
    }
    row.hearts.forEach((h) => {
      this.tweens.killTweensOf(h);
      h.setScale(1);
      this.tweens.add({ targets: h, scale: { from: 1.35, to: 1 }, duration: 300, ease: 'Back.Out' });
    });
    this.tweens.add({ targets: row.label, x: { from: row.label.x - 4, to: row.label.x }, duration: 200, ease: 'Bounce.Out' });

    if (player.hp <= 0) {
      player.down = true;
      player.rect.body.setVelocity(0, 0);
      player.cute.container.setAlpha(0.4);
      if (this.players.every((p) => p.down)) this.triggerGameOver();
    }
  }

  // テスト用：全員の体力を満タンに（ダウンしていても復活）
  healAll() {
    this.players.forEach((p) => { p.hp = PLAYER_MAX_HP; p.down = false; });
    this.updateHpUI();
  }

  // 全員の体力が 0 → ゲームオーバー / 時間切れ → TIME UP（R キー / タップ / クリックでリトライ）
  triggerGameOver(timeUp = false) {
    if (this.gameOver) return;
    this.gameOver = true;
    this.physics.pause();
    if (this.testPanel && this.testPanel.visible) this.toggleTestPanel();
    this.releaseBeam();
    this.cameras.main.shake(300, 0.012);
    const { width, height } = this.scale;
    const font = { fontFamily: 'sans-serif', color: '#ffffff' };
    const shade = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6).setDepth(300).setAlpha(0);
    const title = this.add.text(width / 2, height / 2 - 110, timeUp ? 'TIME UP!' : 'GAME OVER', {
      ...font, fontSize: '64px', fontStyle: 'bold', color: timeUp ? '#7affb0' : '#ff4466', stroke: '#ffffff', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(301).setScale(0.3);
    this.updateTimerUI();
    const scoreLine = this.add.text(width / 2, height / 2 - 40, `SCORE ${this.totalScore()}`, {
      ...font, fontSize: '44px', fontStyle: 'bold', color: '#ffe27a', stroke: '#0b1030', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(301).setAlpha(0);
    const scores = this.players.map((p) => (this.players.length > 1 ? `${p.index + 1}P: ${p.score}` : `${p.score}`));
    const playTime = (this.endless ? `　あそんだ時間 ${this.formatTime(this.elapsed)}` : '')
      + (this.rogue ? `　Lv ${this.level}` : '');
    const result = this.add.text(width / 2, height / 2 + 15, `たおした敵　${scores.join('　')}${playTime}`, {
      ...font, fontSize: '22px', color: '#ffe27a',
    }).setOrigin(0.5).setDepth(301).setAlpha(0);
    const retry = this.add.text(width / 2, height / 2 + 60,
      this.isTouch ? 'タップでリトライ' : 'R キー / クリックでリトライ', {
        ...font, fontSize: '20px',
      }).setOrigin(0.5).setDepth(301).setAlpha(0);
    // タイトルへ戻る（モードを選び直せる）
    const toTitleBtn = this.add.rectangle(width / 2, height / 2 + 120, 220, 44, 0x2e5a2a, 0.9)
      .setStrokeStyle(2, 0xffffff, 0.8).setDepth(302).setAlpha(0);
    const toTitleLabel = this.add.text(width / 2, height / 2 + 120, this.isTouch ? 'タイトルへ' : 'タイトルへ（Enter）', {
      ...font, fontSize: '18px', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(303).setAlpha(0);
    this.tweens.add({ targets: shade, alpha: 1, duration: 400 });
    this.tweens.add({ targets: title, scale: 1, duration: 500, ease: 'Back.Out' });
    this.tweens.add({ targets: [scoreLine, result, retry, toTitleBtn, toTitleLabel], alpha: 1, duration: 400, delay: 400 });
    this.tweens.add({ targets: retry, alpha: 0.35, duration: 600, delay: 900, yoyo: true, repeat: -1 });
    // すぐ押しっぱなしの操作でリトライしてしまわないよう、少し待ってから受け付ける
    this.time.delayedCall(800, () => {
      let leaving = false;
      const restart = () => {
        if (leaving) return;
        leaving = true;
        this.scene.restart({ endless: this.endless, rogue: this.rogue, chars: this.charIds }); // 同じモードでもう一度
      };
      const toTitle = () => {
        if (leaving) return;
        leaving = true;
        this.scene.start('TitleScene');
      };
      this.input.keyboard.once('keydown-R', restart);
      this.input.keyboard.once('keydown-ENTER', toTitle);
      shade.setInteractive();
      shade.once('pointerdown', restart);
      toTitleBtn.setInteractive({ useHandCursor: true });
      toTitleBtn.once('pointerdown', toTitle);
    });
  }

  updateScoreText() {
    if (!this.scoreText) return;
    const parts = this.players.map((p) => (this.players.length > 1 ? `${p.index + 1}P: ${p.score}` : `${p.score}`));
    this.scoreText.setText(`たおした敵　${parts.join('　')}`);
  }

  updateStick(pointer) {
    const dx = pointer.x - STICK_X;
    const dy = pointer.y - STICK_Y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    this.stickKnob.setPosition(STICK_X + Math.cos(angle) * clamped, STICK_Y + Math.sin(angle) * clamped);
    if (dist < STICK_DEAD_ZONE) this.stickVector.set(0, 0);
    else this.stickVector.set(Math.cos(angle), Math.sin(angle));
  }

  resetStick() {
    this.stickPointerId = null;
    this.stickVector.set(0, 0);
    if (this.stickKnob) this.stickKnob.setPosition(STICK_X, STICK_Y);
  }

  releaseDash() {
    this.dashPointerId = null;
    this.touchDashDown = false;
    if (this.dashBtn) this.dashBtn.setFillStyle(0xffffff, 0.2);
  }

  // プレイヤーごとの移動入力（-1〜1 の向き）
  readMove(player) {
    if (player.index === 0) {
      const left = this.cursors.left.isDown || this.wasd.A.isDown;
      const right = this.cursors.right.isDown || this.wasd.D.isDown;
      const up = this.cursors.up.isDown || this.wasd.W.isDown;
      const down = this.cursors.down.isDown || this.wasd.S.isDown;
      let vx = (right ? 1 : 0) - (left ? 1 : 0);
      let vy = (down ? 1 : 0) - (up ? 1 : 0);
      // キー入力がないときはタッチのスティックの向きを使う
      if (vx === 0 && vy === 0) {
        vx = this.stickVector.x;
        vy = this.stickVector.y;
      }
      return { vx, vy, dash: player.shiftDown || this.touchDashDown };
    }
    const k = this.p2Keys;
    return {
      vx: (k.L.isDown ? 1 : 0) - (k.J.isDown ? 1 : 0),
      vy: (k.K.isDown ? 1 : 0) - (k.I.isDown ? 1 : 0),
      dash: player.shiftDown,
    };
  }

  update(time, delta) {
    if (this.levelUpActive) {
      // レベルアップでスキルをえらんでいる間はゲームが止まる
      this.updateBackground(delta);
      return;
    }
    if (this.gameOver) {
      // ゲームオーバー中は背景だけ動かす
      this.updateBackground(delta);
      return;
    }
    if (this.countdownActive) {
      // カウントダウン中はその場で待つ（キャラのアニメと背景だけ動かす）
      this.players.forEach((player) => {
        player.rect.body.setVelocity(0, 0);
        this.updateCuteCharacter(player, 0, 0, time);
      });
      this.updateBackground(delta);
      this.updateSpecialUI(time);
      return;
    }
    // のこり時間（必殺技の演出中は止める）。0 になったら TIME UP。時間無制限モードでは時間切れなし
    if (this.rogue && this.pendingLevelUps > 0 && !this.cutinActive) {
      this.openLevelUp();
      return;
    }
    if (this.endless) {
      if (!this.cutinActive) this.elapsed += delta;
    } else if (!this.cutinActive) {
      this.timeLeft -= delta;
    }
    this.updateTimerUI();
    if (!this.endless && this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.triggerGameOver(true);
      return;
    }
    if (this.areaChanging) {
      // エリア移動の暗転中はその場で待つ
      this.players.forEach((player) => {
        player.rect.body.setVelocity(0, 0);
        this.updateCuteCharacter(player, 0, 0, time);
      });
      this.updateSpecialUI(time);
      return;
    }
    this.players.forEach((player) => {
      player.moveX = 0;
      player.moveY = 0;
      if (player.down) {
        player.rect.body.setVelocity(0, 0);
        this.updateCuteCharacter(player, 0, 0, time);
        return;
      }
      const { vx, vy, dash } = this.readMove(player);
      player.dash = dash;
      player.moveX = vx;
      player.moveY = vy;
      // ローグライトの「はやあし」で速くなる
      const speed = (dash ? PLAYER_DASH_SPEED : PLAYER_SPEED) * (1 + this.rogueLv('speed') * 0.1);
      const velocity = new Phaser.Math.Vector2(vx, vy).normalize().scale(speed);
      if (this.rogue && this.players.length > 1) {
        // 2 人のときは画面（カメラの範囲）の外へは出られない
        const v = this.view();
        const pad = PLAYER_SIZE / 2 + 4;
        if ((player.rect.x < v.x + pad && velocity.x < 0) || (player.rect.x > v.x + v.w - pad && velocity.x > 0)) velocity.x = 0;
        if ((player.rect.y < v.y + pad && velocity.y < 0) || (player.rect.y > v.y + v.h - pad && velocity.y > 0)) velocity.y = 0;
      }
      if (time < player.dashUntil) {
        // いぬの突進中：向きは固定でまっすぐ進み、触れた敵をはねとばす
        velocity.copy(player.dashDir).scale(DASH_SPEED);
        this.updateDogDash(player, time);
      }
      player.rect.body.setVelocity(velocity.x, velocity.y);
      this.updateCuteCharacter(player, vx, vy, time);
      // 動いている向きをビームの向きとして覚えておく
      if (vx !== 0 || vy !== 0) player.aimDir.set(vx, vy).normalize();
    });
    this.updateBeams(time, delta);
    this.updateEnemies(time, delta);
    this.checkBossSpawn(delta);
    if (!this.cutinActive) this.updateBoss(time, delta);
    this.updateBossShots(time, delta);
    this.updateSatellites(time);
    this.updateItems(time, delta);
    this.updateBackground(delta);
    this.updateSpecialUI(time);
    if (this.rogue) this.updateRogue(time, delta);
    else if (!this.cutinActive) this.checkAreaExit();
  }
}
