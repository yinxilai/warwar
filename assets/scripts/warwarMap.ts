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
    for (const k of ['houseSmall1', 'castleSmall', 'grass1']) {
      resources.load('terrain/' + k + '/spriteFrame', SpriteFrame, (err, sf) => {
        if (!err && sf) {
          this.art[k] = sf;
          if (this.art['houseSmall1'] && this.art['castleSmall'] && this.art['grass1'] && this.view === 'home') {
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
    blob(bg, '#D8B77C', () => bg.rect(-375, -667, 750, 1334), '#C6A268', 0);
    if (this.view === 'home') this.buildHome();
    else this.buildLadder();
    this.buildTopBar();
    this.buildNav();
    this.buildFloating();
  }

  // ==================== 主页 ====================
  private buildHome() {
    const hill = gfx(this.node, 'Hill');
    blob(hill, '#8FD3F0', () => hill.roundRect(-420, 150, 840, 340, 170), '#8FD3F0', 0);
    const road = gfx(this.node, 'Road');
    blob(road, COLORS.road, () => road.rect(-375, -40, 750, 100), COLORS.roadDark, 0);

    // 我方神庙（下移）
    const temple = node2d(this.node, 'Temple', 170, 200, -280, -150);
    const tg = temple.addComponent(Graphics);
    blob(tg, '#EDEFF2', () => tg.rect(-55, 0, 110, 120), COLORS.ink, 5);
    const roof = gfx(temple, 'Roof');
    blob(roof, '#EDEFF2', () => {
      roof.moveTo(-75, 120); roof.lineTo(0, 166); roof.lineTo(75, 120); roof.close();
    }, COLORS.ink, 5);

    // 敌方塔（上移）
    const tower = node2d(this.node, 'Tower', 170, 220, 290, 150);
    const tw = tower.addComponent(Graphics);
    blob(tw, '#D9B382', () => {
      tw.moveTo(-52, 0); tw.lineTo(52, 0); tw.lineTo(34, 140); tw.lineTo(-34, 140); tw.close();
    }, COLORS.ink, 5);
    const flag = gfx(tower, 'Flag');
    blob(flag, '#E06B5B', () => flag.rect(3, 148, 42, 22), COLORS.ink, 4);

    if (this.art['houseSmall1']) {
      const hn = node2d(this.node, 'HouseArt', 170, 120, -290, -52);
      const hs = hn.addComponent(Sprite);
      hs.sizeMode = Sprite.SizeMode.CUSTOM;
      hs.spriteFrame = this.art['houseSmall1'];
    }
    if (this.art['castleSmall']) {
      const cn = node2d(this.node, 'CastleArt', 200, 158, 292, -34);
      const cs = cn.addComponent(Sprite);
      cs.sizeMode = Sprite.SizeMode.CUSTOM;
      cs.spriteFrame = this.art['castleSmall'];
    }
    // 草叶：Kenney 素材，固定错落位置
    const grassAt: number[][] = [
      [-300, 90, 1.3, -6], [-80, 60, 0.9, 4], [95, 130, 1.4, 8], [235, 40, 0.8, -10],
      [-255, -320, 1.2, 5], [55, -290, 1.0, -4], [275, -240, 1.3, 9], [-40, -510, 0.9, -7],
      [205, -530, 1.1, 3], [-315, -60, 1.0, 12], [330, 220, 0.85, -5], [-140, -180, 0.95, 6],
    ];
    for (const q of grassAt) {
      const sf = this.art['grass1'];
      if (!sf) break;
      const gn = node2d(this.node, 'Grass', 40, 46, q[0], q[1]);
      const gs = gn.addComponent(Sprite);
      gs.sizeMode = Sprite.SizeMode.CUSTOM;
      gs.spriteFrame = sf;
      gn.setScale(q[2], q[2], 1);
      gn.angle = q[3];
    }
    this.buildClouds();
    const k1 = this.drawKid(-250, -120, '#C98C4A', 'stick', 1);
    this.floatKid(k1, -120, 0);
    const k2 = this.drawKid(-170, -140, '#7FB069', 'none', 0.85);
    this.floatKid(k2, -140, 1.6);
    const cat = this.drawCat(-206, -172, 0.8);
    this.floatKid(cat, -172, 3.1);
    this.tree(-120, 300, 0.8);
    this.tree(150, 340, 0.65);

    // 每日任务：右上角小图标 + 红点
    const taskBtn = node2d(this.node, 'TaskBtn', 96, 96, 318, 470);
    const tbg = taskBtn.addComponent(Graphics);
    blob(tbg, '#3A4553', () => tbg.circle(0, 0, 44), COLORS.ink, 4);
    const tgi = gfx(taskBtn, 'Icon');
    blob(tgi, '#FFE0A3', () => tgi.roundRect(-20, -22, 40, 44, 6), COLORS.ink, 3);
    blob(tgi, '#8A5A2B', () => tgi.rect(-14, 4, 28, 4), '#8A5A2B', 0);
    if (Save.canClaimDaily()) {
      const dot = gfx(taskBtn, 'Dot');
      blob(dot, '#E05B5B', () => dot.circle(30, 30, 10), '#FFFFFF', 3);
    }
    taskBtn.on(Node.EventType.TOUCH_END, () => {
      if (!debounceTap('task')) return;
      if (Save.claimDaily()) { this.rebuild(); toast(this, this.node, '+20 钻石', 330); }
      else toast(this, this.node, Save.dailyClaimed ? '今天已领过' : '击败 10 名敌人后可领', 330);
    }, this);

    // 关卡切换
    const left = node2d(this.node, 'Left', 70, 80, -240, -400);
    const lg = left.addComponent(Graphics);
    blob(lg, '#8FD6F5', () => { lg.moveTo(16, 28); lg.lineTo(-16, 0); lg.lineTo(16, -28); lg.close(); }, '#4FA8D8', 5);
    left.addComponent(UIOpacity).opacity = 64;
    left.on(Node.EventType.TOUCH_END, () => this.changeLevel(-1), this);

    const right = node2d(this.node, 'Right', 70, 80, 240, -400);
    const rg = right.addComponent(Graphics);
    blob(rg, '#8FD6F5', () => { rg.moveTo(-16, 28); rg.lineTo(16, 0); rg.lineTo(-16, -28); rg.close(); }, '#4FA8D8', 5);
    right.addComponent(UIOpacity).opacity = 64;
    right.on(Node.EventType.TOUCH_END, () => this.changeLevel(1), this);


    const btn = node2d(this.node, 'BattleBtn', 300, 84, 0, -400);
    const bg2 = btn.addComponent(Graphics);
    blob(bg2, '#8FD6F5', () => bg2.roundRect(-150, -42, 300, 84, 18), '#4FA8D8', 6);
    btn.addComponent(UIOpacity).opacity = 51;
    label(btn, 'T', 'Battle', 0, 0, 32, COLORS.text, true);
    btn.on(Node.EventType.TOUCH_END, () => this.play(this.currentLevel), this);

    // 呼吸动画
    const pulse = () => {
      if (!btn.isValid) return;
      const s = 1 + Math.sin(Date.now() / 380) * 0.035;
      btn.setScale(s, s, 1);
      this.scheduleOnce(pulse, 0.05);
    };
    pulse();
  }

  // ==================== 伙伴商店 ====================
  private buildCompanions() {
    const ids = Object.keys(COMPANION_PRICE);
    const bonus = Math.round(Save.petSpeed() * 100);
    label(this.node, 'PetBonus', `伙伴移速 +${bonus}%`, 0, -206, 14, '#2B6E2B', true);

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const def = COMPANIONS[id];
      const price = COMPANION_PRICE[id];
      const owned = Save.companions[id] === true;
      const x = -230 + i * 230;
      const chip = node2d(this.node, `Pet_${id}`, 210, 92, x, -272);
      const cg = chip.addComponent(Graphics);
      blob(cg, owned ? '#1E3A2A' : '#243244',
        () => cg.roundRect(-105, -46, 210, 92, 16),
        owned ? '#4FD1C5' : (def.kind === '动物' ? '#F0A0C0' : '#7FB069'), 4);
      label(chip, 'N', def.name, 0, 22, 18, COLORS.text, true);
      label(chip, 'D', owned ? '已拥有' : `${price} 金币`, 0, -8, 15,
        owned ? COLORS.good : COLORS.gold, true);
      label(chip, 'B', owned ? def.desc : '点击购买', 0, -32, 11, COLORS.textDim);

      chip.on(Node.EventType.TOUCH_END, () => {
        if (Save.companions[id]) { toast(this, this.node, `${def.name} 已拥有`, 330); return; }
        if (Save.gold < price) { toast(this, this.node, '金币不足', 330); return; }
        Save.gold -= price;
        Save.addCompanion(id);
        Save.persist();
        this.rebuild();
        toast(this, this.node, `获得伙伴 ${def.name}`, 330);
      }, this);
    }
  }

  // ==================== 关卡串 ====================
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
  private buildTopBar() {
    const bar = node2d(this.node, 'TopBar', 750, 108, 0, 612);
    const g = bar.addComponent(Graphics);
    blob(g, COLORS.bar, () => g.rect(-375, -54, 750, 108), COLORS.ink, 0);

    const mk = (x: number, cur: Currency) => {
      const chip = node2d(bar, `Cur_${cur}`, 200, 66, x, 0);
      const cg = chip.addComponent(Graphics);
      blob(cg, '#232E3D', () => cg.roundRect(-100, -33, 200, 66, 14), COLORS.ink, 3);
      const ic = gfx(chip, 'Ic', -68, 0);
      blob(ic, cur === 'gold' ? COLORS.gold : COLORS.diamond, () => ic.circle(0, 0, 16), COLORS.ink, 3);
      label(chip, 'V', `${cur === 'gold' ? Save.gold : Save.diamond}`, 10, 0, 24,
        cur === 'gold' ? COLORS.gold : COLORS.diamond, true);
      const plus = node2d(chip, 'Plus', 40, 40, 78, 0);
      const plg = plus.addComponent(Graphics);
      blob(plg, '#2E7D5B', () => plg.circle(0, 0, 17), COLORS.ink, 3);
      label(plus, 'P', '+', 0, 1, 24, COLORS.text, true);
      plus.on(Node.EventType.TOUCH_END, () => { if (debounceTap('plus_' + cur)) openGoods(this, this.node); }, this);
    };
    mk(-180, 'gold');
    mk(180, 'diamond');
    label(bar, 'Name', '第 N 关', 0, 0, 20, COLORS.textDim);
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
        blob(cg, COLORS.navActive, () => cg.roundRect(-62, -68, 124, 156, 14), COLORS.ink, 4);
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
    const box = node2d(this.node, 'FloatingBall', 140, 140, 300, -300);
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
    const make = (x: number, y: number, sc: number, speed: number, phase: number) => {
      const c = gfx(this.node, 'Cloud', x, y);
      blob(c, '#FFFFFF', () => {
        c.circle(-34 * sc, 0, 20 * sc);
        c.circle(-14 * sc, 8 * sc, 26 * sc);
        c.circle(10 * sc, 6 * sc, 24 * sc);
        c.circle(30 * sc, -2 * sc, 18 * sc);
      }, '#DCE9F2', 3);
      const drift = () => {
        if (!c.node.isValid) return;
        const tt = (Date.now() / 1000) % 40;
        c.node.setPosition(x + tt * speed, y + Math.sin(Date.now() / 900 + phase) * 6, 0);
        this.scheduleOnce(drift, 0.06);
      };
      drift();
    };
    make(-230, 470, 1.0, 10, 0);
    make(120, 520, 0.75, 7, 1.2);
    make(300, 430, 0.9, 12, 2.4);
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

  /** 草堆：土墩 + 多根长短不一的草叶 */
  private tuft(x: number, y: number, sc: number) {
    const mound = gfx(this.node, 'Mound', x, y);
    blob(mound, '#B08B4F', () => mound.ellipse(0, -2, 20 * sc, 7 * sc), '#9A7740', 2);
    const blades: number[][] = [
      [-12, 16, -5], [-8, 24, -2], [-3, 30, 1], [2, 26, 3], [7, 20, 5], [11, 13, 8],
    ];
    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      const g = gfx(this.node, 'Blade', x, y);
      g.strokeColor = hex(i % 2 === 0 ? '#8FA63C' : '#7C9433');
      g.lineWidth = 3 * sc;
      g.moveTo(b[0] * sc, 0);
      g.bezierCurveTo(b[0] * sc * 0.6, b[1] * 0.5 * sc, b[0] * sc * 0.3, b[1] * 0.8 * sc, b[2] * sc, b[1] * sc);
      g.stroke();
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
    const nose = gfx(root, 'Nose', 0, 8);
    blob(nose, '#E88A8A', () => nose.circle(0, 0, 3), ink, 0);
    const blush = gfx(root, 'Blush', 0, 8);
    blob(blush, '#F7A0A0', () => { blush.circle(-16, 0, 4); blush.circle(16, 0, 4); }, '#F7A0A0', 0);
    blush.node.addComponent(UIOpacity).opacity = 150;
    const mm = gfx(root, 'Mouth');
    mm.strokeColor = hex('#8A5A2B'); mm.lineWidth = 2;
    mm.moveTo(-5, 6); mm.lineTo(-2, 3); mm.lineTo(0, 6); mm.lineTo(2, 3); mm.lineTo(5, 6); mm.stroke();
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
