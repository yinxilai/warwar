import { _decorator, Component, Node, Graphics, UIOpacity, resources, SpriteFrame, Sprite, UITransform } from 'cc';
import { COLORS, node2d, gfx, blob, label, button, toast, showAd, hex, debounceTap, closeExisting } from './warwarKit';
import { Save } from './warwarSave';
import {
  UNITS, KIND_ORDER, REWARD, AD_SLOTS, UNIT_UPGRADE, SURPRISE_BAG, COMPANIONS, ITEMS,
  COMPANION_PRICE, LEVELS, Kind, Currency,
} from './warwarConfig';
import { WarwarBattle } from './warwarBattle';
import { openWheel } from './warwarWheel';
import { openGoods } from './warwarShop';

const { ccclass } = _decorator;
type View = 'home' | 'ladder';

@ccclass('warwarMap')
export class WarwarMap extends Component {
  private view: View = 'home';
  private currentLevel = 1;
  private ladderPage = 0;
  private art: Record<string, SpriteFrame> = {};
  private floatReady = true;
  private battleNode: Node | null = null;
  private battle: WarwarBattle | null = null;

  onLoad() {
    for (const k of ['houseSmall1', 'castleSmall', 'sun', 'cloud1', 'cloud2', 'treePine', 'treeSmall_green1', 'bush1', 'bush2', 'bushOrange1', 'hills', 'tile_coin', 'tile_gem', 'castleWall', 'tileStone', 'bgGrass']) {
      resources.load('home/' + k + '/spriteFrame', SpriteFrame, (err, sf) => {
        if (!err && sf) {
          this.art[k] = sf;
          if (this.art['hills'] && this.art['houseSmall1'] && this.view === 'home') {
            this.rebuild();
          }
        }
      });
    }
    Save.load();
    this.currentLevel = Save.unlocked;
    this.rebuild();
  }

  onDestroy() { this.unscheduleAllCallbacks(); }

  private rebuild() {
    this.node.destroyAllChildren();
    const bg = gfx(this.node, 'BG');
    blob(bg, '#F3E2C0', () => bg.rect(-375, -667, 750, 1334), '#E4CEA2', 0);
    if (this.view === 'home') this.buildHome();
    else this.buildLadder();
    this.buildTopBar();
    this.buildNav();
    // 宝箱已移除
  }

  // ==================== 主页 ====================
  private put(key: string, x: number, y: number, w: number, h: number, sc = 1, rot = 0): Node | null {
    const sf = this.art[key];
    if (!sf) return null;
    const n = node2d(this.node, key, w, h, x, y);
    const sp = n.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.spriteFrame = sf;
    n.setScale(sc, sc, 1);
    n.angle = rot;
    return n;
  }

  private buildHome() {
    // 背景：天空 + 远山（保持不变）
    this.put('bgGrass', 0, 292, 750, 750);
    // 下方草地：取背景图底部同色，衔接无缝
    const gnd = gfx(this.node, 'Ground');
    blob(gnd, '#23BF76', () => gnd.rect(-375, -502, 750, 419), '#23BF76', 0);

    // 道路：沿曲线生成宽度变化的多边形，边缘自然起伏
    const RP0 = { x: -430, y: -230 }, RP1 = { x: -130, y: -230 }, RP2 = { x: 60, y: 0 }, RP3 = { x: 430, y: 0 };
    const rAt = (t: number) => {
      const u = 1 - t;
      return {
        x: u * u * u * RP0.x + 3 * u * u * t * RP1.x + 3 * u * t * t * RP2.x + t * t * t * RP3.x,
        y: u * u * u * RP0.y + 3 * u * u * t * RP1.y + 3 * u * t * t * RP2.y + t * t * t * RP3.y,
      };
    };
    const buildRoad = (g: Graphics, grow: number, color: string) => {
      g.fillColor = hex(color);
      const N = 28;
      const left: any[] = [];
      const right: any[] = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const p0 = rAt(Math.max(0, t - 0.004));
        const p1 = rAt(Math.min(1, t + 0.004));
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const hw = 78 + Math.sin(t * 9.3) * 7 + Math.sin(t * 4.1 + 1.2) * 5 + grow;
        const c = rAt(t);
        left.push({ x: c.x + nx * hw, y: c.y + ny * hw });
        right.push({ x: c.x - nx * hw, y: c.y - ny * hw });
      }
      g.moveTo(left[0].x, left[0].y);
      for (const q of left) g.lineTo(q.x, q.y);
      for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
      g.close();
      g.fill();
    };

    const road = gfx(this.node, 'Road');
    buildRoad(road, 0, '#C9A26F');

    // 上边界双线（下边界无描边）
    const strokeTop = (g: Graphics, color: string, w: number, lift: number) => {
      g.strokeColor = hex(color);
      g.lineWidth = w;
      const N = 28;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const p0 = rAt(Math.max(0, t - 0.004));
        const p1 = rAt(Math.min(1, t + 0.004));
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const hw = 78 + Math.sin(t * 9.3) * 7 + Math.sin(t * 4.1 + 1.2) * 5;
        const c = rAt(t);
        const x = c.x + nx * hw;
        const y = c.y + ny * hw + lift;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    };
    const topBand = gfx(this.node, 'RoadTopBand');
    strokeTop(topBand, '#E9CFA4', 4, 2);
    const strokeBottom = (g: Graphics, color: string, w: number) => {
      g.strokeColor = hex(color);
      g.lineWidth = w;
      const N = 28;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const p0 = rAt(Math.max(0, t - 0.004));
        const p1 = rAt(Math.min(1, t + 0.004));
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const hw = 78 + Math.sin(t * 9.3) * 7 + Math.sin(t * 4.1 + 1.2) * 5;
        const c = rAt(t);
        const x = c.x - nx * hw;
        const y = c.y - ny * hw;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    };

    const topLine = gfx(this.node, 'RoadTopLine');
    strokeTop(topLine, '#6B4A2A', 3, 0);
    const botLine = gfx(this.node, 'RoadBotLine');
    strokeBottom(botLine, '#C09A66', 2);

    // 接触阴影：路面两侧向内暗部
    const shTop = gfx(this.node, 'RoadShadowTop');
    strokeTop(shTop, '#6E4E28', 8, 2);
    shTop.node.addComponent(UIOpacity).opacity = 45;
    const shBot = gfx(this.node, 'RoadShadowBot');
    strokeBottom(shBot, '#6E4E28', 8);
    shBot.node.addComponent(UIOpacity).opacity = 45;

    // 建筑
    this.drawCastle(-320, -232, '#E05B5B');
    this.drawCastle(320, 0, '#6B3FA0');
    this.buildBattleGroup();
    this.buildChest();
    // 小人 + 猫
    const k1 = this.drawKid(-286, -238, '#C98C4A', 'stick', 0.5);
    this.floatKid(k1, -238, 0);
    const k2 = this.drawKid(-250, -246, '#7FB069', 'none', 0.45);
    this.floatKid(k2, -246, 1.6);
    const cat = this.drawCat(-268, -254, 0.38);
    this.floatKid(cat, -254, 3.1);

  }

  /** 右下角：关卡切换 + 战斗按钮 */
  private buildBattleGroup() {
    const total = LEVELS.length;
    const lvl = Math.min(this.currentLevel, total);

    const btn = node2d(this.node, 'BattleBtn', 240, 76, 0, -397);
    const bg = btn.addComponent(Graphics);
    blob(bg, '#FFC94A', () => bg.roundRect(-120, -40, 240, 80, 18), '#B07E1E', 5);
    label(btn, 'T', '战斗', 0, 0, 30, '#5A3E10', true);
    btn.on(Node.EventType.TOUCH_END, () => this.play(this.currentLevel), this);

    const lv = label(this.node, 'LevelText', '第 ' + lvl + ' 关', 0, -333, 22, '#FFFFFF', true);
    const left = node2d(this.node, 'LvLeft', 64, 64, -108, -333);
    const lg = left.addComponent(Graphics);
    blob(lg, '#FFFFFF', () => { lg.moveTo(12, 20); lg.lineTo(-12, 0); lg.lineTo(12, -20); lg.close(); }, '#4FA8D8', 4);
    lg.node.addComponent(UIOpacity).opacity = 220;
    left.on(Node.EventType.TOUCH_END, () => { this.changeLevel(-1); lv.string = '第 ' + Math.min(this.currentLevel, total) + ' 关'; }, this);
    const right = node2d(this.node, 'LvRight', 64, 64, 108, -333);
    const rg = right.addComponent(Graphics);
    blob(rg, '#FFFFFF', () => { rg.moveTo(-12, 20); rg.lineTo(12, 0); rg.lineTo(-12, -20); rg.close(); }, '#4FA8D8', 4);
    rg.node.addComponent(UIOpacity).opacity = 220;
    right.on(Node.EventType.TOUCH_END, () => { this.changeLevel(1); lv.string = '第 ' + Math.min(this.currentLevel, total) + ' 关'; }, this);
  }

  /** 左上角：每日宝箱 */
  private buildChest() {
    label(this.node, 'ChestTip', '每日宝箱', -250, 136, 22, '#FFFFFF', true);
    label(this.node, 'ChestNum', Save.chestReady() ? '免费 +20' : (Save.chestAdsLeft() > 0 ? ('广告 +20  ' + Save.chestAdsLeft() + '/2') : '明天再来'), -250, 108, 18, '#E9CFA4', true);
    const state = Save.chestReady() ? 1 : (Save.chestAdsLeft() > 0 ? 2 : 3);
    const bodyColor = state === 1 ? '#B8862B' : (state === 2 ? '#8E7B4A' : '#7C8288');
    const trimColor = state === 1 ? '#F5C542' : (state === 2 ? '#C9B26A' : '#9AA0A6');
    const box = node2d(this.node, 'Chest', 120, 100, -250, 50);
    const g = box.addComponent(Graphics);
    blob(g, bodyColor, () => g.roundRect(-46, -34, 92, 70, 10), COLORS.ink, 4);
    blob(g, trimColor, () => g.rect(-46, -2, 92, 12), COLORS.ink, 3);
    blob(g, trimColor, () => g.circle(0, -18, 11), COLORS.ink, 3);

    if (state === 1) {
      const dot = gfx(box, 'Dot', 40, 30);
      blob(dot, '#E05B5B', () => dot.circle(0, 0, 10), '#FFFFFF', 3);
      const pulse = () => {
        if (!box.isValid) return;
        const sc = 1 + Math.sin(Date.now() / 420) * 0.05;
        box.setScale(sc, sc, 1);
        this.scheduleOnce(pulse, 0.05);
      };
      pulse();
    }
    box.on(Node.EventType.TOUCH_END, () => {
      if (!debounceTap('daily_chest')) return;
      const got = Save.claimChest();
      if (got > 0) {
        toast(this, this.node, '每日宝箱 +' + got + ' 钻石', 330);
        this.rebuild();
        return;
      }
      if (!Save.useChestAd()) { toast(this, this.node, '今天的宝箱广告已用完，明天再来', 330); return; }
      showAd(this, this.node, '看广告领 20 钻石', () => {
        Save.addDiamond(20);
        Save.persist();
        toast(this, this.node, '+20 钻石', 330);
        this.rebuild();
      });
    }, this);
  }

  private buildLadder() {
    const total = LEVELS.length;
    const perPage = 9;
    const maxPage = Math.max(0, Math.ceil(total / perPage) - 1);
    this.ladderPage = Math.min(Math.max(0, this.ladderPage), maxPage);

    const start = this.ladderPage * perPage + 1;
    const count = Math.min(perPage, total - (start - 1));

    label(this.node, 'T', '关卡地图', 0, 452, 32, COLORS.ink, true);
    label(this.node, 'Page', `第 ${start}-${start + count - 1} 关 / 共 ${total} 关`, 0, 414, 16, '#3F5B32', true);

    const pos: { level: number; x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      pos.push({ level: start + i, x: (i % 2 === 0) ? -105 : 105, y: -330 + i * 92 });
    }

    for (let i = 0; i < pos.length - 1; i++) {
      const a = pos[i], b = pos[i + 1];
      const p = gfx(this.node, `Path${i}`);
      p.lineWidth = 20;
      p.strokeColor = hex('#8C6A3F');
      p.moveTo(a.x, a.y); p.lineTo(b.x, b.y); p.stroke();
    }

    for (const p of pos) {
      const cleared = p.level < Save.unlocked;
      const current = p.level === Save.unlocked;
      const n = node2d(this.node, `Lv${p.level}`, 76, 76, p.x, p.y);
      const g = n.addComponent(Graphics);
      blob(g, cleared ? COLORS.cleared : (current ? COLORS.current : COLORS.locked),
        () => g.circle(0, 0, 30), COLORS.ink, 5);
      label(n, 'N', `${p.level}`, 0, 0, current ? 28 : 22, current ? '#2B2418' : '#DDE4EC', true);
      if (p.level <= Save.unlocked) n.on(Node.EventType.TOUCH_END, () => this.play(p.level), this);
    }

    // 翻页
    if (this.ladderPage > 0) {
      const prev = node2d(this.node, 'PrevPage', 120, 76, -220, -470);
      const pg = prev.addComponent(Graphics);
      blob(pg, COLORS.blue, () => pg.roundRect(-60, -38, 120, 76, 16), COLORS.ink, 4);
      label(prev, 'T', '◀ 前页', 0, 0, 20, COLORS.text, true);
      prev.on(Node.EventType.TOUCH_END, () => { this.ladderPage--; this.rebuild(); }, this);
    }
    if (this.ladderPage < maxPage) {
      const next = node2d(this.node, 'NextPage', 120, 76, 220, -470);
      const ng = next.addComponent(Graphics);
      blob(ng, COLORS.blue, () => ng.roundRect(-60, -38, 120, 76, 16), COLORS.ink, 4);
      label(next, 'T', '后页 ▶', 0, 0, 20, COLORS.text, true);
      next.on(Node.EventType.TOUCH_END, () => { this.ladderPage++; this.rebuild(); }, this);
    }

    const jump = node2d(this.node, 'JumpNow', 200, 62, 0, -470);
    const jg = jump.addComponent(Graphics);
    blob(jg, '#8A5C1B', () => jg.roundRect(-100, -31, 200, 62, 14), COLORS.ink, 4);
    label(jump, 'T', '回到当前关', 0, 0, 18, COLORS.text, true);
    jump.on(Node.EventType.TOUCH_END, () => {
      this.ladderPage = Math.floor((Save.unlocked - 1) / perPage);
      this.rebuild();
    }, this);
  }

  // ==================== 顶栏 ====================
  private topIcon(parent: Node, key: string, x: number, y: number, size: number, fallback: string, tint = '#FFFFFF') {
    const sf = this.art[key];
    if (!sf) {
      const g = gfx(parent, 'FallbackIcon', x, y);
      blob(g, fallback, () => g.circle(0, 0, size * 0.42), COLORS.ink, 3);
      return;
    }
    const n = node2d(parent, key, size, size, x, y);
    const sp = n.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.spriteFrame = sf;
    sp.color = hex(tint);
  }

  private buildTopBar() {
    const bar = node2d(this.node, 'TopBar', 750, 150, 0, 592);
    const g = bar.addComponent(Graphics);
    blob(g, '#3F4A5A', () => g.rect(-375, -75, 750, 150), '#2B333F', 0);

    this.topIcon(bar, 'tile_coin', -292, -34, 46, '#F5C542', '#FFD65A');
    label(bar, 'GoldV', String(Save.gold), -240, -34, 30, '#FFFFFF', true);
    this.topIcon(bar, 'tile_gem', 236, -34, 44, '#5BC8E8', '#7FD4FF');
    label(bar, 'GemV', String(Save.diamond), 288, -34, 30, '#FFFFFF', true);

  }

  private buildNav() {
    const nav = node2d(this.node, 'Nav', 750, 140, 0, -572);
    const g = nav.addComponent(Graphics);
    blob(g, COLORS.nav, () => g.rect(-375, -70, 750, 140), COLORS.ink, 0);

    const items = [
      { key: 'home', text: '主页' }, { key: 'ladder', text: '关卡' },
      { key: 'lucky', text: '抽奖' }, { key: 'codex', text: '图鉴' }, { key: 'shop', text: '商城' },
    ];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const cell = node2d(nav, `Nav_${it.key}`, 142, 132, -300 + i * 150, 0);
      const cg = cell.addComponent(Graphics);
      const active = (it.key === 'home' && this.view === 'home') || (it.key === 'ladder' && this.view === 'ladder');
      if (it.key === 'lucky') {
        const sw = gfx(cell, 'Sw', 0, 20);
        sw.lineWidth = 7; sw.strokeColor = hex('#E8EEF5');
        sw.moveTo(-18, -16); sw.lineTo(18, 20); sw.stroke();
        sw.moveTo(18, -16); sw.lineTo(-18, 20); sw.stroke();
      } else {
        if (active) blob(cg, COLORS.navActive, () => cg.roundRect(-66, -64, 132, 128, 12), COLORS.ink, 3);
        this.navIcon(it.key, cell);
      }
      label(cell, 'L', it.text, 0, -44, 16, active ? '#FFE066' : COLORS.textDim, active);
      cell.on(Node.EventType.TOUCH_END, () => {
        if (it.key === 'home') { this.view = 'home'; this.rebuild(); }
        else if (it.key === 'ladder') { this.view = 'ladder'; this.rebuild(); }
        else if (it.key === 'lucky') openWheel(this, this.node);
        else if (it.key === 'codex') this.openCodex();
        else openGoods(this, this.node);
      }, this);
    }
  }

  // ==================== 悬浮球广告 ====================
  private chestPulse: Node | null = null;
  private buildFloating() {
    const box = node2d(this.node, 'FloatingBall', 130, 130, -290, -452);
    const g = box.addComponent(Graphics);
    blob(g, '#B8862B', () => g.roundRect(-52, -40, 104, 80, 12), COLORS.ink, 5);
    blob(g, '#F5C542', () => g.rect(-52, -4, 104, 12), COLORS.ink, 3);
    blob(g, '#F5C542', () => g.circle(0, -22, 12), COLORS.ink, 3);
    label(box, 'T', '免费', 0, -62, 18, COLORS.ink, true);
    box.on(Node.EventType.TOUCH_END, () => this.floatAd(), this);
    this.chestPulse = box;
    const pulse = () => {
      if (!box.isValid) return;
      const sc = 1 + Math.sin(Date.now() / 300) * 0.06;
      box.setScale(sc, sc, 1);
      this.scheduleOnce(pulse, 0.05);
    };
    pulse();
  }

  private floatAd() {
    if (!this.floatReady) { toast(this, this.node, '冷却中，稍后再来', 330); return; }
    this.floatReady = false;
    showAd(this, this.node, AD_SLOTS.floating.title, () => {
      Save.addDiamond(REWARD.adFloating);
      this.rebuild();
      toast(this, this.node, `+${REWARD.adFloating} 钻石`, 330);
    });
    this.scheduleOnce(() => { this.floatReady = true; this.rebuild(); }, 30);
  }

  // ==================== 图鉴（解锁 + 升级） ====================
  private openCodex() {
    if (!debounceTap('codex')) return;
    closeExisting(this.node, 'Codex');
    const mask = node2d(this.node, 'Codex', 750, 1334, 0, 0);
    const mg = mask.addComponent(Graphics);
    blob(mg, '#05080D', () => mg.rect(-375, -667, 750, 1334), COLORS.ink, 0);
    mask.addComponent(UIOpacity).opacity = 236;

    const panel = node2d(mask, 'P', 700, 1020, 0, 0);
    const pg = panel.addComponent(Graphics);
    blob(pg, COLORS.panel, () => pg.roundRect(-350, -510, 700, 1020, 26), COLORS.ink, 6);

    label(panel, 'T', '图鉴 · 勇士', 0, 448, 32, COLORS.text, true);
    label(panel, 'D', `钻石 ${Save.diamond}`, 0, 410, 18, COLORS.diamond, true);

    for (let i = 0; i < KIND_ORDER.length; i++) {
      const kind = KIND_ORDER[i];
      const def = UNITS[kind];
      const owned = Save.owned[kind] === true;
      const lv = Save.levelOf(kind);
      const y = 270 - i * 250;
      const card = node2d(panel, `U_${kind}`, 620, 220, 0, y);
      const cg = card.addComponent(Graphics);
      blob(cg, owned ? '#243244' : '#1A212E',
        () => cg.roundRect(-310, -110, 620, 220, 20), owned ? def.color : '#4B5563', 4);

      const av = node2d(card, 'Av', 100, 100, -235, 0);
      const ag = av.addComponent(Graphics);
      blob(ag, owned ? def.color : '#4B5563', () => ag.circle(0, 0, 46), COLORS.ink, 5);

      label(card, 'N', def.name, -100, 60, 24, owned ? COLORS.text : '#8A97A8', true);
      label(card, 'W', `${def.weapon} · 攻 ${def.atk} 血 ${def.hp}`, -100, 24, 15, COLORS.textDim);
      label(card, 'D', def.desc, -100, -10, 14, '#9FB0C9');
      label(card, 'L', owned ? `Lv${lv} / 3` : '未解锁', -100, -50, 16, owned ? COLORS.gold : '#E05B5B', true);

      if (!owned) {
        button(card, 'Unlock', 200, -30, 170, 74, `${def.unlockCost} 钻石`, '#8A5C1B', COLORS.ink, 18,
          () => {
            if (!Save.spendDiamond(def.unlockCost)) { toast(this, this.node, '钻石不足', 330); return; }
            Save.owned[kind] = true;
            Save.persist();
            mask.destroy();
            this.openCodex();
            toast(this, this.node, `解锁 ${def.name}`, 330);
          }, this);
      } else {
        const maxed = lv >= UNIT_UPGRADE.maxLevel;
        const price = maxed ? 0 : UNIT_UPGRADE.costPerLevel[lv];
        button(card, 'Up', 200, -30, 170, 74,
          maxed ? '已满级' : `升级 ${price} 钻`, maxed ? '#4B5563' : '#2E7D5B', COLORS.ink, 17,
          () => {
            if (maxed) { toast(this, this.node, '已经 3 级了', 330); return; }
            if (!Save.spendDiamond(price)) { toast(this, this.node, '钻石不足', 330); return; }
            Save.unitLevel[kind] = lv + 1;
            Save.persist();
            mask.destroy();
            this.openCodex();
            toast(this, this.node, `${def.name} 升到 Lv${lv + 1}`, 330);
          }, this);
      }
    }

    button(panel, 'Close', 0, -450, 300, 74, '关闭', '#8C4A4A', COLORS.ink, 22,
      () => { if (mask.isValid) mask.destroy(); }, this);
  }

  // ==================== 商城（钻石抽奖） ====================
  private openShop() {
    const mask = node2d(this.node, 'Shop', 750, 1334, 0, 0);
    const mg = mask.addComponent(Graphics);
    blob(mg, '#05080D', () => mg.rect(-375, -667, 750, 1334), COLORS.ink, 0);
    mask.addComponent(UIOpacity).opacity = 236;

    const panel = node2d(mask, 'P', 700, 900, 0, 0);
    const pg = panel.addComponent(Graphics);
    blob(pg, COLORS.panel, () => pg.roundRect(-350, -450, 700, 900, 26), COLORS.ink, 6);

    label(panel, 'T', '神秘宝箱', 0, 388, 34, COLORS.text, true);
    label(panel, 'D', `钻石 ${Save.diamond}`, 0, 348, 18, COLORS.diamond, true);

    const box = node2d(panel, 'Box', 200, 160, 0, 240);
    const bg = box.addComponent(Graphics);
    blob(bg, '#B8862B', () => bg.roundRect(-85, -55, 170, 110, 14), COLORS.ink, 6);
    blob(bg, '#F5C542', () => bg.rect(-85, 4, 170, 12), COLORS.ink, 3);

    const free = Save.freeDrawAvailable();
    const adSec = Save.adSecondsForNext();
    label(panel, 'Cnt', `今日已抽 ${Save.drawsToday()} 次`, 0, 122, 17, COLORS.textDim);
    button(panel, 'Draw', 0, 50, 460, 88, free ? '免费抽一次' : `看广告抽（${adSec} 秒）`,
      free ? '#2E7D5B' : '#8A5C1B', COLORS.ink, 24, () => this.doDraw(mask), this);

    label(panel, 'PT', '意想不到袋子', -300, -36, 18, COLORS.textDim);
    for (let i = 0; i < SURPRISE_BAG.length; i++) {
      const it = SURPRISE_BAG[i];
      const y = -78 - i * 40;
      const dot = gfx(panel, `Dot${i}`, -290, y);
      blob(dot, it.type === 'diamond' ? COLORS.diamond : '#C9A26B', () => dot.circle(0, 0, 9), COLORS.ink, 3);
      const name = it.type === 'diamond' ? `钻石 ×${it.amount}`
        : it.type === 'item' ? `${ITEMS[it.id].name} ×${it.amount}`
        : `伙伴：${COMPANIONS[it.id].name}`;
      label(panel, `PN${i}`, name, -160, y, 16, COLORS.text);
      label(panel, `PP${i}`, `${it.weight}%`, 210, y, 16, COLORS.diamond, true);
    }
    label(panel, 'Tip', '每天刷新：首抽免费，之后广告时长递增', 0, -330, 14, '#5F6E7D');

    button(panel, 'Close', 0, -398, 300, 72, '关闭', '#8C4A4A', COLORS.ink, 22,
      () => { if (mask.isValid) mask.destroy(); }, this);
  }

  private doDraw(mask: Node) {
    const grant = () => {
      let total = 0;
      for (const it of SURPRISE_BAG) total += it.weight;
      let roll = Math.random() * total;
      let picked = SURPRISE_BAG[0];
      for (const it of SURPRISE_BAG) { roll -= it.weight; if (roll <= 0) { picked = it; break; } }
      let msg = '';
      if (picked.type === 'diamond') { Save.addDiamond(picked.amount); msg = `钻石 ×${picked.amount}`; }
      else if (picked.type === 'item') { Save.addItem(picked.id, picked.amount); msg = `${ITEMS[picked.id].name} ×${picked.amount}`; }
      else { Save.addCompanion(picked.id); msg = `伙伴：${COMPANIONS[picked.id].name}`; }
      Save.markDraw();
      if (mask.isValid) mask.destroy();
      this.openShop();
      toast(this, this.node, `抽到 ${msg}`, 330);
    };
    if (Save.freeDrawAvailable()) { grant(); return; }
    const sec = Save.adSecondsForNext();
    showAd(this, this.node, AD_SLOTS.gacha.title, grant, sec);
  }

  // ==================== 交互 ====================
  private changeLevel(dir: number) {
    const next = this.currentLevel + dir;
    if (next < 1 || next > Save.unlocked) { toast(this, this.node, '还没有解锁该关卡', 330); return; }
    this.currentLevel = next;
    this.rebuild();
  }

  // ==================== 战斗 ====================
  private play(level: number) {
    if (!debounceTap('play')) return;
    const canvas = this.node.parent;
    if (!canvas) return;
    if (!this.battleNode || !this.battleNode.isValid) {
      this.battleNode = node2d(canvas, 'BattleRoot', 750, 1334, 0, 0);
      this.battle = this.battleNode.addComponent(WarwarBattle);
    }
    const b = this.battle;
    if (!b) return;

    b.onFinish = (lv, win, stars, diamond) => {
      Save.addDiamond(diamond);
      Save.addGold(b.takeGold());
      if (win) {
        Save.setStars(lv, stars);
        Save.unlockNext(lv);
        this.currentLevel = Math.min(Save.unlocked, lv + 1);
      }
      this.returnToMap();
    };
    b.onExit = () => this.returnToMap();

    this.node.active = false;
    this.battleNode.active = true;
    b.startLevel(level);
  }

  private returnToMap() {
    if (this.battleNode && this.battleNode.isValid) this.battleNode.active = false;
    this.node.active = true;
    this.rebuild();
  }

  private buildClouds() {
    const make = (key: string, x: number, y: number, sc: number, speed: number, phase: number) => {
      const n = this.put(key, x, y, 220 * sc, 130 * sc);
      if (!n) return;
      const drift = () => {
        if (!n.isValid) return;
        const tt = (Date.now() / 1000) % 40;
        n.setPosition(x + tt * speed, y + Math.sin(Date.now() / 900 + phase) * 6, 0);
        this.scheduleOnce(drift, 0.06);
      };
      drift();
    };
    make('cloud1', -190, 428, 1.0, 9, 0);
    make('cloud2', 140, 462, 0.8, 6, 1.5);
    make('cloud1', 330, 398, 0.6, 12, 2.6);
  }

  private navIcon(kind: string, cell: Node) {
    const ink = '#E8EEF5';
    const g = gfx(cell, 'ico_' + kind, 0, 18);
    if (kind === 'home') {
      blob(g, ink, () => { g.moveTo(-20, -2); g.lineTo(0, 16); g.lineTo(20, -2); g.close(); }, COLORS.ink, 3);
      blob(g, ink, () => g.rect(-13, -22, 26, 20), COLORS.ink, 3);
    } else if (kind === 'ladder') {
      blob(g, '#B7C3D0', () => g.rect(-4, -20, 8, 38), COLORS.ink, 3);
      blob(g, ink, () => { g.moveTo(5, 18); g.lineTo(20, 10); g.lineTo(5, 2); g.close(); }, COLORS.ink, 3);
    } else if (kind === 'codex') {
      blob(g, ink, () => g.roundRect(-20, -16, 24, 34, 5), COLORS.ink, 3);
      blob(g, '#7FD8E8', () => g.roundRect(-2, -18, 24, 34, 5), COLORS.ink, 3);
    } else {
      blob(g, ink, () => g.roundRect(-18, -8, 34, 20, 4), COLORS.ink, 3);
    }
  }

  private floatKid(n: Node, baseY: number, phase: number) {
    const tick = () => {
      if (!n || !n.isValid) return;
      n.setPosition(n.position.x, baseY + Math.sin(Date.now() / 520 + phase) * 5, 0);
      this.scheduleOnce(tick, 0.05);
    };
    tick();
  }

  /** 代码绘制的小房子 */
  private drawHouse(x: number, y: number, roof: string) {
    const root = node2d(this.node, 'House', 200, 180, x, y);
    const ink = COLORS.ink;
    // 地基
    const base = gfx(root, 'Base');
    blob(base, '#C7A97B', () => base.roundRect(-72, -70, 144, 16, 5), ink, 3);
    // 墙
    const wall = gfx(root, 'Wall');
    blob(wall, '#F6E7C8', () => wall.roundRect(-60, -58, 120, 76, 6), ink, 4);
    // 屋顶
    const rf = gfx(root, 'Roof');
    blob(rf, roof, () => { rf.moveTo(-82, 14); rf.lineTo(0, 80); rf.lineTo(82, 14); rf.close(); }, ink, 4);
    // 烟囱
    const ch = gfx(root, 'Chimney');
    blob(ch, '#B9825A', () => ch.roundRect(34, 44, 16, 26, 3), ink, 3);
    // 门
    const door = gfx(root, 'Door');
    blob(door, '#8A5A2B', () => door.roundRect(-18, -58, 36, 48, 4), ink, 3);
    const knob = gfx(root, 'Knob');
    blob(knob, '#F5C542', () => knob.circle(8, -36, 3), '#F5C542', 0);
    // 窗
    const win = gfx(root, 'Window');
    blob(win, '#9BD9F0', () => win.roundRect(24, -26, 26, 26, 4), ink, 3);
    const bar = gfx(root, 'WinBar');
    bar.strokeColor = hex(ink);
    bar.lineWidth = 2;
    bar.moveTo(37, -26); bar.lineTo(37, 0);
    bar.moveTo(24, -13); bar.lineTo(50, -13);
    bar.stroke();
    return root;
  }

  /** 代码绘制的小城堡 */
  private drawCastle(x: number, y: number, flag: string) {
    const root = node2d(this.node, 'Castle', 220, 220, x, y);
    root.setScale(0.72, 0.72, 1);
    const ink = COLORS.ink;
    const stone = '#D7DEE6';
    const stoneDark = '#B4BFCB';
    // 地基
    const base = gfx(root, 'Base');
    blob(base, '#9AA7B4', () => base.roundRect(-84, -86, 168, 18, 4), ink, 3);
    // 两侧塔楼
    const towers = gfx(root, 'Towers');
    blob(towers, stoneDark, () => {
      towers.roundRect(-86, -70, 44, 120, 4);
      towers.roundRect(42, -70, 44, 120, 4);
    }, ink, 4);
    // 塔楼城垛
    const merlons = gfx(root, 'Merlons');
    blob(merlons, stone, () => {
      for (const tx of [-86, 42]) {
        for (let i = 0; i < 3; i++) merlons.roundRect(tx + i * 15, 50, 11, 16, 2);
      }
    }, ink, 3);
    // 主墙
    const wall = gfx(root, 'Wall');
    blob(wall, stone, () => wall.roundRect(-48, -70, 96, 104, 4), ink, 4);
    // 主墙城垛
    const wallTop = gfx(root, 'WallTop');
    blob(wallTop, stone, () => {
      for (let i = 0; i < 4; i++) wallTop.roundRect(-48 + i * 25, 34, 16, 16, 2);
    }, ink, 3);
    // 城门
    const gate = gfx(root, 'Gate');
    blob(gate, '#7A5230', () => {
      gate.roundRect(-22, -70, 44, 46, 3);
      gate.circle(0, -24, 22);
    }, ink, 4);
    const gateLine = gfx(root, 'GateLine');
    gateLine.strokeColor = hex('#5E3E22');
    gateLine.lineWidth = 3;
    gateLine.moveTo(0, -70); gateLine.lineTo(0, -6);
    gateLine.stroke();
    // 箭窗
    const slits = gfx(root, 'Slits');
    blob(slits, '#6E7B88', () => {
      slits.roundRect(-70, -10, 6, 22, 3);
      slits.roundRect(64, -10, 6, 22, 3);
      slits.roundRect(-26, 10, 5, 18, 2);
      slits.roundRect(21, 10, 5, 18, 2);
    }, ink, 2);
    // 旗杆 + 旗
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
    return root;
  }

  private drawKid(x: number, y: number, tunic: string, weapon: string, scale = 1) {
    const root = node2d(this.node, 'Kid', 140, 160, x, y);
    root.setScale(scale, scale, 1);
    const skin = '#F7CFA8';
    const ink = COLORS.ink;
    const sh = gfx(root, 'Shadow');
    blob(sh, '#000000', () => sh.ellipse(0, -46, 30, 8), '#000000', 0);
    sh.node.addComponent(UIOpacity).opacity = 40;
    const legs = gfx(root, 'Legs');
    blob(legs, skin, () => { legs.roundRect(-14, -46, 11, 22, 5); legs.roundRect(3, -46, 11, 22, 5); }, ink, 3);
    const body = gfx(root, 'Body');
    blob(body, tunic, () => body.roundRect(-22, -24, 44, 44, 14), ink, 4);
    const arms = gfx(root, 'Arms');
    blob(arms, skin, () => { arms.circle(-25, -8, 8); arms.circle(25, -8, 8); }, ink, 3);
    const head = gfx(root, 'Head', 0, 30);
    blob(head, skin, () => head.circle(0, 0, 28), ink, 4);
    const hair = gfx(root, 'Hair', 0, 30);
    blob(hair, '#3A2A1A', () => { hair.circle(-10, 22, 8); hair.circle(0, 26, 9); hair.circle(11, 21, 7); }, ink, 2);
    const eye = gfx(root, 'Eyes', 0, 32);
    blob(eye, '#2B2418', () => { eye.circle(-10, 0, 5); eye.circle(10, 0, 5); }, '#2B2418', 0);
    const spark = gfx(root, 'Spark', 0, 32);
    blob(spark, '#FFFFFF', () => { spark.circle(-11, 2, 2); spark.circle(9, 2, 2); }, '#FFFFFF', 0);
    const cheek = gfx(root, 'Cheek', 0, 22);
    blob(cheek, '#F7A0A0', () => { cheek.circle(-17, 0, 5); cheek.circle(17, 0, 5); }, '#F7A0A0', 0);
    cheek.node.addComponent(UIOpacity).opacity = 150;
    const mouth = gfx(root, 'Mouth', 0, 16);
    mouth.strokeColor = hex('#2B2418'); mouth.lineWidth = 3;
    mouth.moveTo(-7, 2); mouth.lineTo(0, -2); mouth.lineTo(7, 2); mouth.stroke();
    if (weapon === 'stick') {
      const w = gfx(root, 'Stick');
      blob(w, '#8A5A2B', () => w.rect(26, -34, 6, 62), ink, 3);
      blob(w, '#8A5A2B', () => w.circle(29, 30, 9), ink, 3);
    }
    return root;
  }

  private drawCat(x: number, y: number, sc = 1) {
    const root = node2d(this.node, 'Cat', 120, 130, x, y);
    root.setScale(sc, sc, 1);
    const fur = '#F2B366';
    const ink = COLORS.ink;
    const sh = gfx(root, 'Shadow');
    blob(sh, '#000000', () => sh.ellipse(0, -40, 26, 7), '#000000', 0);
    sh.node.addComponent(UIOpacity).opacity = 40;
    const tail = gfx(root, 'Tail');
    tail.strokeColor = hex(fur); tail.lineWidth = 8;
    tail.moveTo(22, -20); tail.lineTo(40, -4); tail.lineTo(34, 14); tail.stroke();
    const body = gfx(root, 'Body');
    blob(body, fur, () => body.roundRect(-24, -34, 48, 40, 18), ink, 4);
    const head = gfx(root, 'Head', 0, 16);
    blob(head, fur, () => head.circle(0, 0, 26), ink, 4);
    const ears = gfx(root, 'Ears', 0, 16);
    blob(ears, fur, () => { ears.moveTo(-22, 12); ears.lineTo(-14, 32); ears.lineTo(-4, 18); ears.close(); ears.moveTo(22, 12); ears.lineTo(14, 32); ears.lineTo(4, 18); ears.close(); }, ink, 3);
    const eyes = gfx(root, 'Eyes', 0, 18);
    blob(eyes, '#2B2418', () => { eyes.circle(-9, 0, 5); eyes.circle(9, 0, 5); }, '#2B2418', 0);
    const glow = gfx(root, 'EyeShine', 0, 18);
    blob(glow, '#FFFFFF', () => { glow.circle(-10, 2, 2); glow.circle(8, 2, 2); }, '#FFFFFF', 0);
    const blush = gfx(root, 'Blush', 0, 8);
    blob(blush, '#F7A0A0', () => { blush.circle(-16, 0, 4); blush.circle(16, 0, 4); }, '#F7A0A0', 0);
    blush.node.addComponent(UIOpacity).opacity = 150;
    const mm = gfx(root, 'Mouth');
    mm.strokeColor = hex('#8A5A2B'); mm.lineWidth = 2;
    mm.moveTo(-5, 6); mm.lineTo(-2, 3); mm.lineTo(0, 6); mm.lineTo(2, 3); mm.lineTo(5, 6); mm.stroke();
    const nose = gfx(root, 'Nose', 0, 8);
    blob(nose, '#E88A8A', () => nose.circle(0, 0, 3), ink, 0);
    const paws = gfx(root, 'Paws');
    blob(paws, fur, () => { paws.ellipse(-12, -34, 8, 5); paws.ellipse(12, -34, 8, 5); }, ink, 2);
    const wh = gfx(root, 'Whisker');
    wh.strokeColor = hex('#8A6F45'); wh.lineWidth = 2;
    wh.moveTo(-12, 10); wh.lineTo(-26, 12); wh.moveTo(-12, 4); wh.lineTo(-26, 2);
    wh.moveTo(12, 10); wh.lineTo(26, 12); wh.moveTo(12, 4); wh.lineTo(26, 2); wh.stroke();
    return root;
  }

  private tree(x: number, y: number, s: number) {
    const t = gfx(this.node, 'Trunk', x, y - 26 * s);
    blob(t, '#8B5A2B', () => t.rect(-6 * s, -18 * s, 12 * s, 36 * s), COLORS.ink, 4);
    const l = gfx(this.node, 'Leaf', x, y + 16 * s);
    blob(l, '#6FA84A', () => l.circle(0, 0, 30 * s), COLORS.ink, 4);
  }
}
