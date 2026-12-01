import { _decorator, Component, Node, Graphics, UIOpacity } from 'cc';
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
  private floatReady = true;
  private battleNode: Node | null = null;
  private battle: WarwarBattle | null = null;

  onLoad() {
    Save.load();
    this.currentLevel = Save.unlocked;
    this.rebuild();
  }

  onDestroy() { this.unscheduleAllCallbacks(); }

  private rebuild() {
    this.node.destroyAllChildren();
    const bg = gfx(this.node, 'BG');
    blob(bg, COLORS.grass, () => bg.rect(-375, -667, 750, 1334), COLORS.grass, 0);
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

    this.tree(-120, 300, 0.8);
    this.tree(150, 340, 0.65);

    // 每日任务（可领）
    const daily = node2d(this.node, 'Daily', 560, 92, -20, 420);
    const dg = daily.addComponent(Graphics);
    blob(dg, COLORS.bar, () => dg.roundRect(-280, -46, 560, 92, 16), COLORS.ink, 4);
    label(daily, 'T', '每日任务', -190, 18, 19, COLORS.text, true);
    label(daily, 'S', `击败 ${Math.min(10, Save.dailyKills)}/10 名敌人`, -190, -16, 15, COLORS.textDim);
    const canClaim = Save.canClaimDaily();
    const claim = button(daily, 'Claim', 170, 0, 150, 62,
      canClaim ? '领 20钻' : (Save.dailyClaimed ? '已领' : '进行中'),
      canClaim ? '#2E7D5B' : '#4B5563', COLORS.ink, 16,
      () => {
        if (Save.claimDaily()) { this.rebuild(); toast(this, this.node, '+20 钻石', 330); }
        else toast(this, this.node, Save.dailyClaimed ? '今天已领过' : '还没完成任务', 330);
      }, this);
    claim.setPosition(170, 0, 0);

    // 签到
    const sign = node2d(this.node, 'Sign', 150, 84, -300, -300);
    const sg = sign.addComponent(Graphics);
    const canSign = Save.canSignIn();
    blob(sg, canSign ? '#8A5C1B' : '#3A4553', () => sg.roundRect(-75, -42, 150, 84, 14), COLORS.ink, 4);
    label(sign, 'T', canSign ? '每日签到' : '已签到', 0, 10, 18, COLORS.text, true);
    label(sign, 'S', canSign ? '+10 钻石' : '明天再来', 0, -18, 14, COLORS.diamond);
    sign.on(Node.EventType.TOUCH_END, () => {
      if (Save.signIn()) { this.rebuild(); toast(this, this.node, '+10 钻石', 330); }
      else toast(this, this.node, '今天已签到', 330);
    }, this);

    // 关卡切换
    const left = node2d(this.node, 'Left', 70, 80, -300, -400);
    const lg = left.addComponent(Graphics);
    blob(lg, COLORS.blue, () => { lg.moveTo(16, 28); lg.lineTo(-16, 0); lg.lineTo(16, -28); lg.close(); }, COLORS.ink, 5);
    left.on(Node.EventType.TOUCH_END, () => this.changeLevel(-1), this);

    const right = node2d(this.node, 'Right', 70, 80, 300, -400);
    const rg = right.addComponent(Graphics);
    blob(rg, COLORS.blue, () => { rg.moveTo(-16, 28); rg.lineTo(16, 0); rg.lineTo(-16, -28); rg.close(); }, COLORS.ink, 5);
    right.on(Node.EventType.TOUCH_END, () => this.changeLevel(1), this);

    label(this.node, 'LevelText', `第 ${this.currentLevel} 关`, 0, -352, 26, COLORS.ink, true);

    // 关卡名 + 敌方兵力预览
    const def = LEVELS[Math.min(this.currentLevel - 1, LEVELS.length - 1)];
    const cnt: Record<string, number> = {};
    for (const w of (def ? def.waves : [])) {
      for (let i = 0; i < w.count; i++) {
        const k = w.kinds[i % w.kinds.length];
        cnt[k] = (cnt[k] || 0) + 1;
      }
    }
    const parts: string[] = [];
    for (const k of Object.keys(cnt)) parts.push(`${UNITS[k as Kind].name} ${cnt[k]}`);
    label(this.node, 'LevelName', def ? def.name : '', 0, -386, 18, '#3F5B32', true);
    if (parts.length > 0) {
      label(this.node, 'EnemyPreview', '敌方：' + parts.join(' · '), 0, -414, 15, '#6B3FA0');
    }

    const btn = node2d(this.node, 'BattleBtn', 400, 104, 0, -470);
    const bg2 = btn.addComponent(Graphics);
    blob(bg2, COLORS.blue, () => bg2.roundRect(-200, -52, 400, 104, 20), COLORS.blueDark, 6);
    label(btn, 'T', 'Battle', 0, 0, 42, COLORS.text, true);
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
      label(chip, 'V', `${cur === 'gold' ? Save.gold : Save.diamond}`, 20, 0, 24,
        cur === 'gold' ? COLORS.gold : COLORS.diamond, true);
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
        label(cell, 'I', it.key === 'codex' ? '书' : (it.key === 'shop' ? '店' : ''), 0, 22, 28, '#E8EEF5', true);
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
  private buildFloating() {
    const ball = node2d(this.node, 'FloatingBall', 120, 120, 300, -150);
    const g = ball.addComponent(Graphics);
    blob(g, this.floatReady ? '#2E7D5B' : '#4B5563', () => g.circle(0, 0, 50), COLORS.ink, 5);
    const gem = gfx(ball, 'Gem');
    blob(gem, COLORS.diamond, () => {
      gem.moveTo(0, 22); gem.lineTo(18, 0); gem.lineTo(0, -22); gem.lineTo(-18, 0); gem.close();
    }, COLORS.ink, 4);
    label(ball, 'T', '+5', 0, -62, 18, COLORS.ink, true);
    ball.on(Node.EventType.TOUCH_END, () => this.floatAd(), this);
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

  private tree(x: number, y: number, s: number) {
    const t = gfx(this.node, 'Trunk', x, y - 26 * s);
    blob(t, '#8B5A2B', () => t.rect(-6 * s, -18 * s, 12 * s, 36 * s), COLORS.ink, 4);
    const l = gfx(this.node, 'Leaf', x, y + 16 * s);
    blob(l, '#6FA84A', () => l.circle(0, 0, 30 * s), COLORS.ink, 4);
  }
}
