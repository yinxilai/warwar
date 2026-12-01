import { sys } from 'cc';
import { Kind, petSpeedBonus } from './warwarConfig';

const KEY = 'warwar_save_v3';

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export const Save = {
  gold: 0,
  diamond: 0,
  unlocked: 1,
  stars: {} as Record<string, number>,
  /** 兵种解锁：kind -> true */
  owned: { fist: true } as Record<string, boolean>,
  /** 伙伴 / 道具 */
  companions: {} as Record<string, boolean>,
  items: {} as Record<string, number>,
  /** 兵种等级 1~3 */
  unitLevel: { fist: 1 } as Record<string, number>,
  /** 每日签到日期 */
  signDate: '',
  /** 每日任务：击败数 + 是否已领 */
  dailyKills: 0,
  dailyDate: '',
  chestDate: '',
  chestAds: 0,
  dailyClaimed: false,
  /** 抽奖 */
  gachaDate: '',
  gachaToday: 0,
  /** 转盘：当天已中的格子 */
  tutorialDone: false,
  wheelDate: '',
  /** 永久格：抽到后转换，不再刷新 */
  permanentDrawn: {} as Record<string, boolean>,
  wheelDrawn: {} as Record<string, boolean>,

  load() {
    try {
      const raw = sys.localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as any;
        this.gold = this.num(p.gold);
        this.diamond = this.num(p.diamond);
        this.unlocked = Math.max(1, this.num(p.unlocked) || 1);
        this.owned = { fist: true };
        if (p.owned && typeof p.owned === 'object') {
          for (const k of Object.keys(p.owned)) if (p.owned[k] === true) this.owned[k] = true;
        }
        this.unitLevel = { fist: 1 };
        if (p.unitLevel && typeof p.unitLevel === 'object') {
          for (const k of Object.keys(p.unitLevel)) {
            const v = this.num(p.unitLevel[k]);
            if (v >= 1) this.unitLevel[k] = Math.min(3, v);
          }
        }
        this.companions = {};
        if (p.companions && typeof p.companions === 'object') {
          for (const k of Object.keys(p.companions)) if (p.companions[k] === true) this.companions[k] = true;
        }
        this.items = {};
        if (p.items && typeof p.items === 'object') {
          for (const k of Object.keys(p.items)) { const v = this.num(p.items[k]); if (v > 0) this.items[k] = v; }
        }
        this.stars = {};
        if (p.stars && typeof p.stars === 'object') {
          for (const k of Object.keys(p.stars)) {
            const v = Number(p.stars[k]);
            const lv = parseInt(k, 10);
            if (!isNaN(lv) && v >= 0 && v <= 3) this.stars[String(lv)] = v;
          }
        }
        this.signDate = typeof p.signDate === 'string' ? p.signDate : '';
        this.dailyDate = typeof p.dailyDate === 'string' ? p.dailyDate : '';
        this.chestDate = typeof p.chestDate === 'string' ? p.chestDate : '';
        this.chestAds = this.num(p.chestAds);
        this.dailyKills = this.num(p.dailyKills);
        this.dailyClaimed = p.dailyClaimed === true;
        this.gachaDate = typeof p.gachaDate === 'string' ? p.gachaDate : '';
        this.gachaToday = this.num(p.gachaToday);
        this.tutorialDone = p.tutorialDone === true;
        this.wheelDate = typeof p.wheelDate === 'string' ? p.wheelDate : '';
        this.wheelDrawn = {};
        this.permanentDrawn = {};
        if (p.permanentDrawn && typeof p.permanentDrawn === 'object') {
          for (const k of Object.keys(p.permanentDrawn)) if (p.permanentDrawn[k] === true) this.permanentDrawn[k] = true;
        }
        if (p.wheelDrawn && typeof p.wheelDrawn === 'object') {
          for (const k of Object.keys(p.wheelDrawn)) if (p.wheelDrawn[k] === true) this.wheelDrawn[k] = true;
        }
      }
    } catch (e) { /* 存档损坏用默认值 */ }

    const d = today();
    if (this.signDate !== d) { this.signDate = ''; }
    if (this.dailyDate !== d) { this.dailyDate = d; this.dailyKills = 0; this.dailyClaimed = false; }
    if (this.gachaDate !== d) { this.gachaDate = d; this.gachaToday = 0; }
    if (this.wheelDate !== d) { this.wheelDate = d; this.wheelDrawn = {}; }
    this.persist();
  },

  num(v: any): number {
    const n = Number(v);
    if (!isFinite(n) || n <= 0) return 0;
    return Math.min(999999999, Math.floor(n));
  },

  persist() {
    try {
      sys.localStorage.setItem(KEY, JSON.stringify({
        gold: this.gold, diamond: this.diamond, unlocked: this.unlocked,
        stars: this.stars, owned: this.owned, unitLevel: this.unitLevel,
        signDate: this.signDate, dailyDate: this.dailyDate, chestDate: this.chestDate, chestAds: this.chestAds,
        dailyKills: this.dailyKills, dailyClaimed: this.dailyClaimed,
        gachaDate: this.gachaDate, gachaToday: this.gachaToday,
        companions: this.companions, items: this.items,
        wheelDate: this.wheelDate, wheelDrawn: this.wheelDrawn, permanentDrawn: this.permanentDrawn,
        tutorialDone: this.tutorialDone,
      }));
    } catch (e) { /* ignore */ }
  },

  addGold(n: number) { this.gold = Math.max(0, this.gold + Math.floor(n)); this.persist(); },
  addDiamond(n: number) { this.diamond = Math.max(0, this.diamond + Math.floor(n)); this.persist(); },

  spendDiamond(n: number): boolean {
    const v = Math.floor(n);
    if (v <= 0 || this.diamond < v) return false;
    this.diamond -= v;
    this.persist();
    return true;
  },

  unlockNext(level: number) {
    if (level + 1 > this.unlocked) { this.unlocked = level + 1; this.persist(); }
  },

  setStars(level: number, stars: number) {
    const s = Math.max(0, Math.min(3, Math.floor(stars)));
    const cur = this.stars[String(level)] ?? 0;
    if (s > cur) { this.stars[String(level)] = s; this.persist(); }
  },

  totalStars(): number {
    let sum = 0;
    for (const k of Object.keys(this.stars)) sum += this.stars[k] ?? 0;
    return sum;
  },

  addItem(id: string, n = 1) { this.items[id] = (this.items[id] ?? 0) + n; this.persist(); },
  addCompanion(id: string) { this.companions[id] = true; this.persist(); },
  petSpeed(): number { return petSpeedBonus(this.companions, this.items); },

  levelOf(kind: Kind): number { return Math.max(1, Math.min(3, this.unitLevel[kind] ?? 1)); },

  // ---- 签到 ----
  canSignIn(): boolean { return this.signDate !== today(); },
  signIn() {
    if (!this.canSignIn()) return false;
    this.signDate = today();
    this.addDiamond(10);
    return true;
  },

  // ---- 每日任务 ----
  addDailyKill(n = 1) {
    if (this.dailyDate !== today()) { this.dailyDate = today(); this.dailyKills = 0; this.dailyClaimed = false; }
    this.dailyKills += n;
    this.persist();
  },
  chestReady(): boolean {
    return this.chestDate !== today();
  },

  /** 当天还能看几次宝箱广告 */
  chestAdsLeft(): number {
    if (this.chestDate !== today()) return 2;
    return Math.max(0, 2 - this.chestAds);
  },

  useChestAd(): boolean {
    if (this.chestReady()) return false;
    if (this.chestAdsLeft() <= 0) return false;
    this.chestAds++;
    this.persist();
    return true;
  },

  /** 领每日宝箱：成功返回获得的钻石数 */
  claimChest(): number {
    if (!this.chestReady()) return 0;
    this.chestDate = today();
    this.diamond += 20;
    this.chestAds = 0;
    this.persist();
    return 20;
  },

  canClaimDaily(): boolean {
    return !this.dailyClaimed && this.dailyKills >= 10;
  },
  claimDaily(): boolean {
    if (!this.canClaimDaily()) return false;
    this.dailyClaimed = true;
    this.addDiamond(20);
    return true;
  },

  // ---- 幸运转盘 ----
  wheelDrawnToday(id: string): boolean {
    if (this.wheelDate !== today()) { this.wheelDate = today(); this.wheelDrawn = {}; this.persist(); }
    return this.wheelDrawn[id] === true;
  },
  isPermanentDrawn(id: string): boolean { return this.permanentDrawn[id] === true; },
  markPermanent(id: string) { this.permanentDrawn[id] = true; this.persist(); },
  markWheel(id: string) {
    this.wheelDrawn[id] = true;
    this.wheelDate = today();
    this.persist();
  },
  allWheelDrawn(ids: string[]): boolean {
    return ids.every(id => this.wheelDrawnToday(id));
  },

  /** 今天是否还没转过盘（首转免费） */
  wheelFreeToday(): boolean {
    return Object.keys(this.wheelDrawn).filter(k => this.wheelDrawn[k] === true).length === 0;
  },

  // ---- 抽奖 ----
  drawsToday(): number {
    if (this.gachaDate !== today()) { this.gachaDate = today(); this.gachaToday = 0; this.persist(); }
    return this.gachaToday;
  },
  freeDrawAvailable(): boolean { return this.drawsToday() === 0; },
  adSecondsForNext(): number { return Math.min(11, 3 + this.drawsToday() * 2); },
  markDraw() { this.gachaToday = this.drawsToday() + 1; this.persist(); },
};
