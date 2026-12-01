import {
  _decorator, Component, Node, Graphics, Label, UIOpacity,
  resources, SpriteFrame, Sprite, Texture2D, Color, UITransform, AudioClip, AudioSource,
} from 'cc';
import {
  COLORS, node2d, gfx, blob, label, button, toast, punch, floatText, showAd, confirmDialog, hex,
  debounceTap, closeExisting,
} from './warwarKit';
import {
  UNITS, KIND_ORDER, ENEMY_COLOR, BATTLE, levelConfig, levelDef, REWARD, AD_SLOTS, UNIT_UPGRADE,
  CONVERT, REVIVE, CARRY_OUT, Kind, Side,
} from './warwarConfig';
import { Save } from './warwarSave';

const { ccclass } = _decorator;

interface Unit {
  node: Node; hpFill: Node; kind: Kind; side: Side;
  speed: number; hp: number; maxHp: number; atk: number; size: number; cd: number; dead: boolean;
}

type State = 'idle' | 'playing' | 'paused' | 'win' | 'lose' | 'revive';

@ccclass('warwarBattle')
export class WarwarBattle extends Component {
  public onFinish: ((level: number, win: boolean, stars: number, diamond: number) => void) | null = null;
  public onExit: (() => void) | null = null;

  private state: State = 'idle';
  private level = 1;
  private waveIndex = 1;
  private wallHp = BATTLE.wallHp;
  private gold = 0;
  private castleHp = 0;
  private castleMax = 0;
  private reviveUsed = false;
  private adUpLv = 0;
  private diamondEarned = 0;

  private units: Unit[] = [];
  private queue: { kind: Kind; delay: number }[] = [];
  private waveTimer = 0;

  private goldLabel: Label | null = null;
  private waveLabel: Label | null = null;
  private wallLabel: Label | null = null;
  private castleLabel: Label | null = null;
  private tipLabel: Label | null = null;
  private adUpLabel: Label | null = null;
  private wallSegs: Node[] = [];
  private wallBody: Node | null = null;
  private pBarFill: Node | null = null;
  private pBarNum: Label | null = null;
  private eBarFill: Node | null = null;
  private eBarNum: Label | null = null;
  private castleFill: Node | null = null;
  private frames: Record<string, SpriteFrame> = {};
  private bgFrame: SpriteFrame | null = null;
  private clips: Record<string, AudioClip> = {};
  private audio: AudioSource | null = null;
  private pool: Record<string, Node[]> = {};
  private combo = 0;
  private comboTimer = 0;
  private comboLabel: Label | null = null;
  private tutStep = 0;
  private tutLabel: Label | null = null;

  onLoad() { this.preloadSprites(); this.preloadAudio(); }

  private preloadAudio() {
    this.audio = this.node.getComponent(AudioSource) || this.node.addComponent(AudioSource);
    for (const k of ['atk', 'hit', 'kill', 'win', 'lose']) {
      resources.load('audio/' + k, AudioClip, (err, clip) => {
        if (!err && clip) this.clips[k] = clip;
      });
    }
  }

  private sfx(name: string, vol = 1) {
    const c = this.clips[name];
    if (!c || !this.audio || !this.audio.isValid) return;
    this.audio.playOneShot(c, vol);
  }

  /** 屏幕抖动 */
  private shake(strength = 6, ticks = 9) {
    const node = this.node;
    if (!node || !node.isValid) return;
    const bx = node.position.x;
    const by = node.position.y;
    let i = 0;
    this.schedule(() => {
      if (!node.isValid) return;
      i++;
      if (i >= ticks) { node.setPosition(bx, by, 0); return; }
      node.setPosition(bx + (Math.random() * 2 - 1) * strength, by + (Math.random() * 2 - 1) * strength, 0);
    }, 0.016, ticks - 1, 0);
  }

  private preloadSprites() {
    resources.load('home/bgGrass/spriteFrame', SpriteFrame, (err, sf) => {
      if (!err && sf) this.bgFrame = sf;
    });
    for (const k of ['tile_coin', 'tile_gem']) {
      resources.load('home/' + k + '/spriteFrame', SpriteFrame, (err, sf) => {
        if (!err && sf) {
          this.frames[k] = sf;
          const old = this.node.getChildByName('Hud');
          if (old && old.isValid && this.state !== 'idle') { old.destroy(); this.buildHud(); }
        }
      });
    }
    for (const key of ['caveman_fist', 'caveman_stick']) {
      resources.load('sprites/' + key + '/spriteFrame', SpriteFrame, (err, sf) => {
        if (err || !sf) return;
        this.frames[key] = sf;
        const tex = sf.texture as Texture2D;
        if (tex && tex.setFilters) tex.setFilters(Texture2D.Filter.NEAREST, Texture2D.Filter.NEAREST);
      });
    }
  }
  onDestroy() { this.unscheduleAllCallbacks(); }

  startLevel(level: number) {
    this.unscheduleAllCallbacks();
    this.level = Math.max(1, level);
    this.waveIndex = 1;
    this.wallHp = BATTLE.wallHp;
    this.gold = BATTLE.goldStart;
    this.reviveUsed = false;
    this.adUpLv = 0;
    this.diamondEarned = 0;
    this.units = [];
    this.queue = [];
    this.waveTimer = 0;

    const def = levelDef(this.level);
    this.castleMax = def.castleHp;
    this.castleHp = def.castleHp;

    this.state = 'playing';
    this.node.destroyAllChildren();
    this.wallSegs = [];

    this.buildStage();
    this.buildHud();
    this.buildBottom();
    this.refreshWall();
    this.refreshCastle();
    this.startWave();

    // 第 1 关首次进入：新手引导
    if (this.level === 1 && !Save.tutorialDone) {
      this.tutStep = 1;
      this.showTut('① 点击「空手勇士」出兵');
    }
  }

  // ---------- 场景 ----------
  /** 战场道路曲线（与主页同一条） */
  private roadY(x: number): number {
    const P0 = { x: -430, y: -230 }, P1 = { x: -130, y: -230 }, P2 = { x: 60, y: 0 }, P3 = { x: 430, y: 0 };
    let best = -230;
    let bestD = 1e9;
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const u = 1 - t;
      const px = u * u * u * P0.x + 3 * u * u * t * P1.x + 3 * u * t * t * P2.x + t * t * t * P3.x;
      const py = u * u * u * P0.y + 3 * u * u * t * P1.y + 3 * u * t * t * P2.y + t * t * t * P3.y;
      const d = Math.abs(px - x);
      if (d < bestD) { bestD = d; best = py; }
    }
    return best;
  }

  /** 代码城堡（同主页样式） */
  private drawFort(root: Node, flag: string) {
    const ink = COLORS.ink;
    const stone = '#D7DEE6';
    const stoneDark = '#B4BFCB';

    const base = gfx(root, 'Base');
    blob(base, '#9AA7B4', () => base.roundRect(-84, -86, 168, 18, 4), ink, 3);

    const towers = gfx(root, 'Towers');
    blob(towers, stoneDark, () => {
      towers.roundRect(-86, -70, 44, 120, 4);
      towers.roundRect(42, -70, 44, 120, 4);
    }, ink, 4);

    const merlons = gfx(root, 'Merlons');
    blob(merlons, stone, () => {
      for (const tx of [-86, 42]) {
        for (let i = 0; i < 3; i++) merlons.roundRect(tx + i * 15, 50, 11, 16, 2);
      }
    }, ink, 3);

    const wall = gfx(root, 'Wall');
    blob(wall, stone, () => wall.roundRect(-48, -70, 96, 104, 4), ink, 4);

    const wallTop = gfx(root, 'WallTop');
    blob(wallTop, stone, () => {
      for (let i = 0; i < 4; i++) wallTop.roundRect(-48 + i * 25, 34, 16, 16, 2);
    }, ink, 3);

    const gate = gfx(root, 'Gate');
    blob(gate, '#7A5230', () => {
      gate.roundRect(-22, -70, 44, 46, 3);
      gate.circle(0, -24, 22);
    }, ink, 4);

    const slits = gfx(root, 'Slits');
    blob(slits, '#6E7B88', () => {
      slits.roundRect(-70, -10, 6, 22, 3);
      slits.roundRect(64, -10, 6, 22, 3);
    }, ink, 2);

    const pole = gfx(root, 'Pole');
    pole.strokeColor = hex('#6B5442');
    pole.lineWidth = 4;
    pole.moveTo(-64, 66); pole.lineTo(-64, 122);
    pole.stroke();

    const fl = gfx(root, 'Flag');
    blob(fl, flag, () => {
      fl.moveTo(-64, 122);
      fl.lineTo(-20, 110);
      fl.lineTo(-64, 96);
      fl.close();
    }, ink, 3);
  }

  private buildStage() {
    const root = this.node;

    // 背景（与主页一致）
    const skyFix = gfx(root, 'SkyFix');
    blob(skyFix, '#A6E1F5', () => skyFix.rect(-375, 0, 750, 667), '#A6E1F5', 0);
    const bgNode = node2d(root, 'BG', 750, 750, 0, 292);
    if (this.bgFrame) {
      const sp = bgNode.addComponent(Sprite);
      sp.sizeMode = Sprite.SizeMode.CUSTOM;
      sp.spriteFrame = this.bgFrame;
    }
    const gnd = gfx(root, 'Ground');
    blob(gnd, '#23BF76', () => gnd.rect(-375, -502, 750, 502), '#23BF76', 0);

    // 曲线道路
    const RP0 = { x: -430, y: -230 }, RP1 = { x: -130, y: -230 }, RP2 = { x: 60, y: 0 }, RP3 = { x: 430, y: 0 };
    const rAt = (t: number) => {
      const u = 1 - t;
      return {
        x: u * u * u * RP0.x + 3 * u * u * t * RP1.x + 3 * u * t * t * RP2.x + t * t * t * RP3.x,
        y: u * u * u * RP0.y + 3 * u * u * t * RP1.y + 3 * u * t * t * RP2.y + t * t * t * RP3.y,
      };
    };
    const roadG = gfx(root, 'Road');
    roadG.fillColor = hex('#C9A26F');
    roadG.moveTo(-430, -230 - 74);
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const c = rAt(t);
      roadG.lineTo(c.x, c.y - 74);
    }
    for (let i = 30; i >= 0; i--) {
      const t = i / 30;
      const c = rAt(t);
      roadG.lineTo(c.x, c.y + 74);
    }
    roadG.close();
    roadG.fill();

    const topLine = gfx(root, 'RoadTop');
    topLine.strokeColor = hex('#6B4A2A');
    topLine.lineWidth = 5;
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const c = rAt(t);
      if (i === 0) topLine.moveTo(c.x, c.y + 74); else topLine.lineTo(c.x, c.y + 74);
    }
    topLine.stroke();

    // 我方城堡
    const wall = node2d(root, 'Wall', 220, 220, BATTLE.wallX, this.roadY(BATTLE.wallX));
    wall.setScale(0.72, 0.72, 1);
    this.drawFort(wall, '#E05B5B');
    this.wallBody = wall;

    const makeBar = (x: number, y: number, color: string) => {
      const bg = node2d(root, 'HpBarBg', 130, 24, x, y);
      const bgg = bg.addComponent(Graphics);
      blob(bgg, '#1B2430', () => bgg.roundRect(-62, -11, 124, 22, 11), '#10161E', 2);
      const fill = node2d(root, 'HpBarFill', 120, 20, x - 58, y);
      const fg = fill.addComponent(Graphics);
      blob(fg, color, () => fg.roundRect(0, -8, 116, 16, 8), color, 0);
      const num = label(root, 'HpNum', '', x, y, 16, '#FFFFFF', true);
      return { fill, num };
    };
    const pb = makeBar(BATTLE.wallX, this.roadY(BATTLE.wallX) + 100, '#3DDC84');
    this.pBarFill = pb.fill;
    this.pBarNum = pb.num;
    const eb = makeBar(BATTLE.castleX, this.roadY(BATTLE.castleX) + 100, '#E05B5B');
    this.eBarFill = eb.fill;
    this.eBarNum = eb.num;

    // 敌方城堡
    const castle = node2d(root, 'Castle', 220, 220, BATTLE.castleX, this.roadY(BATTLE.castleX));
    castle.setScale(0.72, 0.72, 1);
    this.drawFort(castle, '#6B3FA0');
    this.castleFill = castle;
  }

  private paintWall(_broken: boolean) { /* 由 drawFort 负责外观 */ }

  private buildHud() {
    const bar = node2d(this.node, 'Hud', 750, 150, 0, 592);
    const g = bar.addComponent(Graphics);
    blob(g, '#3F4A5A', () => g.rect(-375, -75, 750, 150), '#2B333F', 0);

    const icon = (key: string, x: number, size: number) => {
      const sf = this.frames[key];
      if (!sf) return;
      const n = node2d(bar, key, size, size, x, -34);
      const sp = n.addComponent(Sprite);
      sp.sizeMode = Sprite.SizeMode.CUSTOM;
      sp.spriteFrame = sf;
    };
    icon('tile_coin', -292, 44);
    this.goldLabel = label(bar, 'Gold', `${BATTLE.goldStart}`, -240, -34, 28, '#FFFFFF', true);
    icon('tile_gem', 236, 42);
    label(bar, 'Gem', `${Save.diamond}`, 288, -34, 28, '#FFFFFF', true);
    this.waveLabel = label(bar, 'Wave', `第 ${this.level} 关 · 第 1 波`, 0, -30, 26, '#FFFFFF', true);

    const pause = node2d(this.node, 'Pause', 76, 76, 320, 470);
    const pg = pause.addComponent(Graphics);
    blob(pg, COLORS.panelLight, () => pg.roundRect(-36, -36, 72, 72, 16), COLORS.ink, 4);
    const b1 = gfx(pause, 'P1', -9, 0);
    blob(b1, COLORS.text, () => b1.rect(-5, -16, 10, 32), COLORS.text, 0);
    const b2 = gfx(pause, 'P2', 9, 0);
    blob(b2, COLORS.text, () => b2.rect(-5, -16, 10, 32), COLORS.text, 0);
    pause.on(Node.EventType.TOUCH_END, () => this.togglePause(), this);
  }

  // ---------- 底部 ----------
  private buildBottom() {
    const bar = node2d(this.node, 'Bottom', 750, 250, 0, -545);
    const bg = bar.addComponent(Graphics);
    blob(bg, COLORS.panel, () => bg.rect(-375, -125, 750, 250), COLORS.ink, 0);

    const xs = [-252, -68, 116];
    for (let i = 0; i < KIND_ORDER.length; i++) {
      const kind = KIND_ORDER[i];
      const card = this.buildCard(bar, kind, xs[i], 12);
      card.on(Node.EventType.TOUCH_END, () => this.trySummon(kind), this);
    }

    // 看广告：临时强化在场士兵
    const up = node2d(bar, 'AdUpgrade', 130, 150, 288, 12);
    const ug = up.addComponent(Graphics);
    blob(ug, '#2E2438', () => ug.roundRect(-65, -75, 130, 150, 16), '#A66CF2', 5);
    this.adUpLabel = label(up, 'T', '广告', 0, 30, 22, '#D9B8FF', true);
    label(up, 'S', '强化', 0, 4, 20, '#D9B8FF', true);
    label(up, 'C', `Lv${this.adUpLv}/${BATTLE.adUpgradeMax}`, 0, -32, 14, '#9C86B8');
    up.on(Node.EventType.TOUCH_END, () => this.watchAdUpgrade(), this);

    this.tipLabel = label(this.node, 'Tip', '打掉敌方城堡即可通关', 0, 232, 24, COLORS.text, true);
    this.comboLabel = label(this.node, 'Combo', '', 0, 300, 40, '#FFD166', true);
    this.comboLabel.node.active = false;
    this.tutLabel = label(this.node, 'Tutorial', '', 0, -330, 20, '#FFF3C4', true);
    this.tutLabel.node.active = false;
  }

  private buildCard(parent: Node, kind: Kind, x: number, y: number): Node {
    const def = UNITS[kind];
    const owned = Save.owned[kind] === true;
    const lv = Save.levelOf(kind);
    const card = node2d(parent, `Card_${kind}`, 176, 160, x, y);
    const g = card.addComponent(Graphics);
    const accent = owned ? def.color : '#5A6675';
    blob(g, owned ? '#243244' : '#1A212E', () => g.roundRect(-88, -80, 176, 160, 16), accent, 5);

    const av = node2d(card, 'Av', 56, 56, -52, 44);
    const ag = av.addComponent(Graphics);
    blob(ag, accent, () => ag.circle(0, 0, 26), COLORS.ink, 4);

    label(card, 'N', def.name, 26, 58, 17, owned ? COLORS.text : '#8A97A8', true);
    label(card, 'W', owned ? def.weapon : '未解锁', 26, 34, 12, COLORS.textDim);
    label(card, 'S', `攻 ${def.atk} 血 ${def.hp}`, 0, -6, 13, COLORS.text);
    if (owned) {
      label(card, 'L', `Lv${lv}`, -60, -52, 14, COLORS.gold, true);
      label(card, 'C', `${def.cost}`, 40, -52, 15, COLORS.soul, true);
    } else {
      label(card, 'C', '图鉴解锁', 0, -52, 13, '#E05B5B', true);
    }
    return card;
  }

  // ---------- 操作 ----------
  private trySummon(kind: Kind) {
    if (this.state !== 'playing') return;
    if (!debounceTap('summon')) return;
    if (!Save.owned[kind]) { toast(this, this.node, '先去图鉴解锁该兵种', 230); return; }
    const def = UNITS[kind];
    if (this.gold < def.cost) { toast(this, this.node, `金币不足（需要 ${def.cost}）`, 230); return; }
    this.gold -= def.cost;
    this.spawnUnit(kind, 'player', BATTLE.wallX + 46);
    if (this.tutStep === 1) { this.tutStep = 2; this.showTut('② 士兵会自动前进攻击敌人'); }
  }

  /** 看广告：在场我方士兵强化 1 层；满层则回满血 */
  private watchAdUpgrade() {
    if (this.state !== 'playing') return;
    if (!debounceTap('adup')) return;
    showAd(this, this.node, AD_SLOTS.adUpgrade.title, () => {
      if (this.state !== 'playing') return;
      const mine = this.units.filter(u => u.side === 'player' && !u.dead);
      if (this.adUpLv >= BATTLE.adUpgradeMax) {
        for (const u of mine) { u.hp = u.maxHp; this.refreshHpBar(u); }
        toast(this, this.node, '强化已满：全军回满血', 230);
        return;
      }
      this.adUpLv++;
      const mul = 1 + BATTLE.adUpgradeBonus;
      for (const u of mine) {
        u.maxHp = Math.round(u.maxHp * mul);
        u.hp = u.maxHp;
        u.atk = Math.max(1, Math.round(u.atk * mul));
        this.refreshHpBar(u);
      }
      toast(this, this.node, `在场士兵强化 Lv${this.adUpLv}`, 230);
      const c = this.node.getChildByName('Bottom');
      const up = c?.getChildByName('AdUpgrade');
      const t = up?.getChildByName('C');
      if (t && t.isValid) {
        const l = t.getComponent(Label);
        if (l) l.string = `Lv${this.adUpLv}/${BATTLE.adUpgradeMax}`;
      }
    });
  }

  // ---------- 单位 ----------
  private spawnUnit(kind: Kind, side: Side, x: number) {
    const def = UNITS[kind];
    const jitter = (Math.random() * 2 - 1) * 58;
    let spawnX = x;
    for (const o of this.units) {
      if (o.dead || o.side !== side || !o.node || !o.node.isValid) continue;
      if (Math.abs(o.node.position.x - spawnX) < def.size * 0.7) spawnX = o.node.position.x + def.size * 0.7;
    }
    const poolKey = side + '_' + kind;
    let n = this.takePooled(poolKey);
    const reused = n !== null;
    if (!n) n = node2d(this.node, side + '_' + kind, def.size, def.size, spawnX, jitter);
    n.active = true;
    n.setScale(1, 1, 1);
    n.setPosition(spawnX, this.roadY(spawnX), 0);

    if (!reused) {
      this.paintUnit(n, kind, side, def.size);
      const barY = def.size / 2 + 12;
      const hpBg = gfx(n, 'HpBg', 0, barY);
      blob(hpBg, '#1B2430', () => hpBg.roundRect(-def.size / 2, -4, def.size, 8, 4), COLORS.ink, 3);
      const hpFill = gfx(n, 'HpFill', -def.size / 2, barY);
      const hc = side === 'player' ? COLORS.hpGood : COLORS.hpBad;
      blob(hpFill, hc, () => hpFill.roundRect(0, -3, def.size, 6, 3), hc, 0);
    }
    const hpFillNode = n.getChildByName('HpFill') as Node;

    const cfg = levelConfig(this.level);
    const metaMul = 1 + UNIT_UPGRADE.bonus * (Save.levelOf(kind) - 1);
    const hpMul = side === 'enemy' ? cfg.enemyHpMul : metaMul;
    const atkMul = side === 'enemy' ? cfg.enemyAtkMul : metaMul;
    const hp = Math.round(def.hp * hpMul);
    const atk = Math.max(1, Math.round(def.atk * atkMul));

    const u: Unit = {
      node: n, hpFill: hpFillNode, kind, side,
      speed: side === 'enemy' ? def.speed * BATTLE.enemySpeedFactor : def.speed * (1 + Save.petSpeed()),
      hp, maxHp: hp, atk, size: def.size, cd: 0, dead: false,
    };
    this.refreshHpBar(u);
    this.units.push(u);
  }

  /** 可爱小人（与主页一致） */
  private paintUnit(parent: Node, kind: Kind, side: Side, size: number) {
    const H = size;
    const ink = side === 'player' ? '#2F4030' : '#6B3FA0';
    const skin = '#F7CFA8';
    const tunic = side === 'player' ? '#C98C4A' : '#9B6BC9';

    const sh = gfx(parent, 'Shadow');
    blob(sh, '#000000', () => sh.ellipse(0, -H * 0.52, H * 0.32, H * 0.08), '#000000', 0);
    sh.node.addComponent(UIOpacity).opacity = 40;

    const body = gfx(parent, 'Body');
    blob(body, tunic, () => body.roundRect(-H * 0.22, -H * 0.42, H * 0.44, H * 0.42, H * 0.12), ink, 3);

    const head = gfx(parent, 'Head', 0, H * 0.32);
    blob(head, skin, () => head.circle(0, 0, H * 0.28), ink, 3);

    const hair = gfx(parent, 'Hair', 0, H * 0.32);
    blob(hair, '#3A2A1A', () => {
      hair.circle(-H * 0.1, H * 0.21, H * 0.08);
      hair.circle(0, H * 0.25, H * 0.09);
      hair.circle(H * 0.11, H * 0.2, H * 0.07);
    }, ink, 2);

    const eyes = gfx(parent, 'Eyes', 0, H * 0.34);
    blob(eyes, '#2B2418', () => { eyes.circle(-H * 0.1, 0, H * 0.05); eyes.circle(H * 0.1, 0, H * 0.05); }, '#2B2418', 0);

    const spark = gfx(parent, 'Spark', 0, H * 0.34);
    blob(spark, '#FFFFFF', () => { spark.circle(-H * 0.11, H * 0.02, H * 0.02); spark.circle(H * 0.09, H * 0.02, H * 0.02); }, '#FFFFFF', 0);

    const mouth = gfx(parent, 'Mouth', 0, H * 0.24);
    mouth.strokeColor = hex('#2B2418');
    mouth.lineWidth = Math.max(2, H * 0.05);
    mouth.moveTo(-H * 0.07, H * 0.02);
    mouth.lineTo(0, -H * 0.02);
    mouth.lineTo(H * 0.07, H * 0.02);
    mouth.stroke();

    if (kind === 'stick' || kind === 'stone') {
      const w = gfx(parent, 'Weapon');
      w.strokeColor = hex('#8A5A2B');
      w.lineWidth = Math.max(3, H * 0.1);
      w.moveTo(H * 0.24, -H * 0.1);
      w.lineTo(H * 0.46, H * 0.26);
      w.stroke();
      if (kind === 'stone') {
        w.fillColor = hex('#9AA5B1');
        w.moveTo(H * 0.38, H * 0.2);
        w.lineTo(H * 0.62, H * 0.32);
        w.lineTo(H * 0.4, H * 0.4);
        w.close();
        w.fill();
      }
    }
  }

  private refreshHpBar(u: Unit) {
    if (!u.hpFill || !u.hpFill.isValid) return;
    u.hpFill.setScale(Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp))), 1, 1);
  }

  private showTut(text: string) {
    if (!this.tutLabel || !this.tutLabel.isValid) return;
    this.tutLabel.node.active = true;
    this.tutLabel.string = text;
  }

  private finishTut() {
    this.tutStep = 0;
    if (this.tutLabel && this.tutLabel.isValid) this.tutLabel.node.active = false;
    Save.tutorialDone = true;
    Save.persist();
  }

  private addCombo() {
    this.combo++;
    this.comboTimer = 3;
    if (!this.comboLabel || !this.comboLabel.isValid) return;
    if (this.combo >= 2) {
      this.comboLabel.node.active = true;
      this.comboLabel.string = 'x' + this.combo + ' 连击';
    }
  }

  private takePooled(key: string): Node | null {
    const arr = this.pool[key];
    if (!arr) return null;
    while (arr.length > 0) {
      const n = arr.pop();
      if (n && n.isValid) return n;
    }
    return null;
  }

  private removeUnit(u: Unit) {
    if (u.dead) return;
    u.dead = true;
    if (!u.node || !u.node.isValid) return;
    const key = u.side + '_' + u.kind;
    const arr = this.pool[key] || (this.pool[key] = []);
    if (arr.length < 40) {
      u.node.active = false;
      arr.push(u.node);
    } else {
      u.node.destroy();
    }
  }

  // ---------- 暂停 / 退出 ----------
  private togglePause() {
    if (this.state !== 'playing') return;
    if (!debounceTap('pause')) return;
    this.state = 'paused';
    confirmDialog(this, this.node, '已暂停', `第 ${this.level} 关 · 第 ${this.waveIndex} 波`, [
      { text: '继续战斗', fill: '#2E7D5B', stroke: COLORS.ink, cb: () => { this.state = 'playing'; } },
      { text: '重新开始', fill: '#B8862B', stroke: COLORS.ink, cb: () => this.startLevel(this.level) },
      { text: '退出关卡', fill: '#8C4A4A', stroke: COLORS.ink, cb: () => this.exitBattle() },
    ]);
  }

  private exitBattle() {
    this.unscheduleAllCallbacks();
    this.state = 'idle';
    const cb = this.onExit; this.onExit = null; this.onFinish = null;
    if (cb) cb();
  }

  // ---------- 波次 ----------
  private startWave() {
    const def = levelDef(this.level);
    const w = def.waves[Math.min(this.waveIndex - 1, def.waves.length - 1)];
    let d = 0;
    for (let i = 0; i < w.count; i++) {
      this.queue.push({ kind: w.kinds[i % w.kinds.length], delay: d });
      d += w.gap;
    }
    this.tip(`${def.name} · 第 ${this.waveIndex} 波`, COLORS.warn);
  }

  private updateWaves(dt: number) {
    if (this.queue.length > 0) {
      this.queue[0].delay -= dt;
      if (this.queue[0].delay <= 0) {
        const q = this.queue.shift();
        if (q) this.spawnUnit(q.kind, 'enemy', BATTLE.castleX - 46);
      }
      return;
    }
    if (!this.units.some(u => u.side === 'enemy' && !u.dead)) {
      this.waveTimer += dt;
      if (this.waveTimer >= BATTLE.waveGap) {
        this.waveTimer = 0;
        this.waveIndex++;
        this.startWave();
      }
    }
  }

  private findTarget(u: Unit): Unit | null {
    let best: Unit | null = null;
    let bestD = Number.MAX_VALUE;
    for (const o of this.units) {
      if (o.dead || o.side === u.side || !o.node || !o.node.isValid) continue;
      const d = Math.abs(o.node.position.x - u.node.position.x);
      const reach = (u.size + o.size) / 2 + BATTLE.attackRange;
      if (d > reach) continue;
      const closer = d < bestD - 0.001;
      const tie = Math.abs(d - bestD) <= 0.001 && best !== null && o.node.uuid < best.node.uuid;
      if (closer || tie) { bestD = d; best = o; }
    }
    return best;
  }

  // ---------- 主循环 ----------
  update(dt: number) {
    if (this.state !== 'playing') return;
    const step = Math.min(dt, 0.05);

    this.gold = Math.min(99999, this.gold + BATTLE.goldPerSec * step);
    this.updateWaves(step);

    for (const u of this.units) {
      if (u.dead || !u.node || !u.node.isValid) continue;
      const enemy = this.findTarget(u);
      if (enemy) {
        u.cd -= step;
        if (u.cd <= 0) { u.cd = 0.9; this.hit(u, enemy); }
        continue;
      }
      const p = u.node.position;
      if (u.side === 'player' && p.x >= BATTLE.castleX - 62) {
        u.cd -= step;
        if (u.cd <= 0) { u.cd = 0.9; this.hitCastle(u); }
        continue;
      }
      const nx = Math.max(BATTLE.wallX + 60,
        Math.min(BATTLE.castleX - 62, p.x + (u.side === 'player' ? 1 : -1) * u.speed * step));
      u.node.setPosition(nx, this.roadY(nx), 0);
    }

    const hitting: Unit[] = [];
    const seen: Record<string, boolean> = {};
    for (const u of this.units) {
      if (u.dead || u.side !== 'enemy' || !u.node || !u.node.isValid) continue;
      if (u.node.position.x > BATTLE.wallX + 60) continue;
      const id = u.node.uuid;
      if (seen[id]) continue;          // 同一敌人同帧只结算一次
      seen[id] = true;
      hitting.push(u);
    }
    if (hitting.length > 0) {
      for (const u of hitting) this.removeUnit(u);
      this.damageWall(hitting.length);  // 每个敌人扣 1 点，但不重复结算同一敌人
      if (this.state !== 'playing') return;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= step;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        if (this.comboLabel && this.comboLabel.isValid) this.comboLabel.node.active = false;
      }
    }

    this.units = this.units.filter(u => !u.dead);
    this.refreshUi();
  }

  private hit(from: Unit, target: Unit) {
    this.sfx(from.side === 'player' ? 'atk' : 'hit', 0.45);
    target.hp -= from.atk;
    this.refreshHpBar(target);
    punch(this, target.node);
    floatText(this, this.node, `-${from.atk}`, target.node.position.x, target.node.position.y + 28,
      from.side === 'player' ? '#FFFFFF' : '#FFB4B4', 18);
    if (target.hp <= 0) {
      this.removeUnit(target);
      if (from.side === 'player') {
        this.gold = Math.min(99999, this.gold + BATTLE.goldPerKill);
        Save.addDailyKill(1);
        this.sfx('kill', 0.6);
        this.addCombo();
        if (this.tutStep === 2) { this.tutStep = 3; this.showTut('③ 打掉敌方城堡就通关'); }
        floatText(this, this.node, `+${BATTLE.goldPerKill}`, target.node.position.x, 60, COLORS.gold, 16);
      }
    }
  }

  private hitCastle(u: Unit) {
    if (this.castleHp <= 0) return;
    this.castleHp = Math.max(0, this.castleHp - u.atk);
    this.refreshCastle();
    this.sfx('hit', 0.5);
    this.shake(4);
    if (this.tutStep === 3) this.finishTut();
    punch(this, this.node.getChildByName('Castle')!);
    if (this.castleHp <= 0) this.win();
  }

  private damageWall(n: number) {
    if (this.state !== 'playing') return;
    this.wallHp = Math.max(0, this.wallHp - n);
    this.refreshWall();
    this.sfx('hit', 0.7);
    this.shake(7);
    this.tip('城堡受损！', COLORS.bad);
    if (this.wallHp <= 0) this.onWallBroken();
  }

  // ---------- 结算 ----------
  private win() {
    if (this.state === 'win' || this.state === 'lose') return;
    this.state = 'win';
    this.sfx('win', 0.8);
    this.diamondEarned = levelDef(this.level).reward
      + Math.floor(this.gold / CONVERT.goldPerDiamond);
    this.showResult(true);
  }

  private onWallBroken() {
    if (this.reviveUsed) { this.lose(); return; }
    this.state = 'revive';
    const doRevive = () => {
      this.reviveUsed = true;
      this.wallHp = BATTLE.wallHp;
      this.refreshWall();
      this.state = 'playing';
    };
    confirmDialog(this, this.node, '城堡被攻破！', `看广告免费修复，或花 ${REVIVE.diamondCost} 钻石立即修复`, [
      { text: '看广告修复（免费）', fill: '#2E7D5B', stroke: COLORS.ink, cb: () => {
        showAd(this, this.node, AD_SLOTS.revive.title, doRevive);
      } },
      { text: `花 ${REVIVE.diamondCost} 钻石修复`, fill: '#2B6E9E', stroke: COLORS.ink, cb: () => {
        if (Save.spendDiamond(REVIVE.diamondCost)) doRevive();
        else { toast(this, this.node, '钻石不足', 230); this.state = 'revive'; }
      } },
      { text: '放弃本局', fill: '#8C4A4A', stroke: COLORS.ink, cb: () => this.lose() },
    ]);
  }

  private lose() {
    if (this.state === 'lose') return;
    this.state = 'lose';
    this.sfx('lose', 0.8);
    this.diamondEarned = 0;
    this.showResult(false);
  }

  private showResult(win: boolean) {
    closeExisting(this.node, 'Result');
    const mask = node2d(this.node, 'Result', 750, 1334, 0, 0);
    const mg = mask.addComponent(Graphics);
    blob(mg, '#05080D', () => mg.rect(-375, -667, 750, 1334), COLORS.ink, 0);
    mask.addComponent(UIOpacity).opacity = 230;

    const panel = node2d(mask, 'Panel', 600, 540, 0, 20);
    const pg = panel.addComponent(Graphics);
    blob(pg, COLORS.panel, () => pg.roundRect(-300, -270, 600, 540, 26), COLORS.ink, 6);

    const stars = this.wallHp >= BATTLE.wallHp ? 3 : (this.wallHp >= 3 ? 2 : 1);
    label(panel, 'T', win ? '通关成功！' : '闯关失败', 0, 208, 40, win ? COLORS.good : COLORS.bad, true);
    label(panel, 'S', `第 ${this.level} 关`, 0, 166, 21, COLORS.textDim);

    if (win) {
      for (let i = 0; i < 3; i++) {
        const s = node2d(panel, `Star${i}`, 64, 64, -80 + i * 80, 110);
        const sg = s.addComponent(Graphics);
        blob(sg, i < stars ? COLORS.soul : '#4B5563', () => {
          sg.moveTo(0, 24); sg.lineTo(7, 6); sg.lineTo(26, 4); sg.lineTo(11, -6);
          sg.lineTo(16, -24); sg.lineTo(0, -14); sg.lineTo(-16, -24); sg.lineTo(-11, -6);
          sg.lineTo(-26, 4); sg.lineTo(-7, 6); sg.close();
        }, COLORS.ink, 3);
      }
      label(panel, 'R', `钻石 +${this.diamondEarned}`, 0, 40, 28, COLORS.diamond, true);
      label(panel, 'R2', `看广告可拿 ${this.diamondEarned * 3} 钻石`, 0, 8, 16, '#B8C6D4');
      button(panel, 'Triple', 0, -56, 470, 92, '看广告 · 钻石 ×3', '#E8A33D', '#7A5216', 26,
        () => this.watchTriple(mask), this);
      button(panel, 'Back', 0, -146, 460, 76, '回到地图', '#2E7D5B', COLORS.ink, 22,
        () => this.finish(true, stars), this);
    } else {
      label(panel, 'R', '再试一次吧', 0, 30, 22, COLORS.textDim);
      button(panel, 'Retry', 0, -50, 460, 76, '重新挑战', '#B8862B', COLORS.ink, 22,
        () => { mask.destroy(); this.startLevel(this.level); }, this);
      button(panel, 'Back', 0, -146, 460, 76, '回到地图', '#2E7D5B', COLORS.ink, 22,
        () => this.finish(false, 0), this);
    }
  }

  private watchTriple(mask: Node) {
    showAd(this, mask, AD_SLOTS.triple.title, () => {
      this.diamondEarned *= REWARD.adTriple;
      if (mask.isValid) mask.destroy();
      this.showResult(true);
      toast(this, this.node, '钻石奖励 ×3！', 300);
    });
  }

  private finish(win: boolean, stars: number) {
    this.unscheduleAllCallbacks();
    this.state = 'idle';
    const cb = this.onFinish;
    this.onFinish = null; this.onExit = null;
    if (cb) cb(this.level, win, stars, this.diamondEarned);
  }

  /** 结算带出的金币（受每关上限限制） */
  takeGold(): number {
    return Math.min(Math.max(0, Math.floor(this.gold)), CARRY_OUT.perLevelCap);
  }

  // ---------- UI 刷新 ----------
  private tip(t: string, color: string) {
    if (this.tipLabel && this.tipLabel.isValid) {
      this.tipLabel.string = t;
      this.tipLabel.color = hex(color);
    }
  }

  private refreshWall() {
    this.paintWall(this.wallHp <= 2);
    for (let i = 0; i < this.wallSegs.length; i++) {
      const s = this.wallSegs[i];
      if (s && s.isValid) s.active = i < this.wallHp;
    }
    if (this.wallLabel && this.wallLabel.isValid) this.wallLabel.string = `${this.wallHp}`;
    if (this.pBarFill && this.pBarFill.isValid) this.pBarFill.setScale(Math.max(0, this.wallHp / Math.max(1, BATTLE.wallHp)), 1, 1);
    if (this.pBarNum && this.pBarNum.isValid) this.pBarNum.string = this.wallHp + '/' + BATTLE.wallHp;
  }

  private refreshCastle() {
    if (this.castleFill && this.castleFill.isValid) {
      this.castleFill.setScale(Math.max(0, this.castleHp / Math.max(1, this.castleMax)), 1, 1);
    }
    if (this.castleLabel && this.castleLabel.isValid) this.castleLabel.string = `${this.castleHp}`;
    if (this.eBarFill && this.eBarFill.isValid) this.eBarFill.setScale(Math.max(0, this.castleHp / Math.max(1, this.castleMax)), 1, 1);
    if (this.eBarNum && this.eBarNum.isValid) this.eBarNum.string = this.castleHp + '/' + this.castleMax;
  }

  private refreshUi() {
    if (this.goldLabel && this.goldLabel.isValid) this.goldLabel.string = `${Math.floor(this.gold)}`;
    if (this.waveLabel && this.waveLabel.isValid) {
      this.waveLabel.string = `第 ${this.level} 关 · 第 ${this.waveIndex} 波`;
    }
  }
}
