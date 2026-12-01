/** 兵种（武器即阶级） */
export type Kind = 'fist' | 'stick' | 'stone';
export type Side = 'player' | 'enemy';

export interface UnitDef {
  name: string; weapon: string; cost: number; hp: number; atk: number;
  range: number; speed: number; size: number; color: string; unlockCost: number; desc: string;
}

export const UNITS: Record<Kind, UnitDef> = {
  fist: {
    name: '空手勇士', weapon: '拳头', cost: 30, hp: 60, atk: 6, range: 20, speed: 130,
    size: 46, color: '#5B8DEF', unlockCost: 0,
    desc: '最基础的勇士，便宜、出兵快，靠数量取胜。',
  },
  stick: {
    name: '木棍勇士', weapon: '树枝', cost: 45, hp: 85, atk: 11, range: 22, speed: 120,
    size: 50, color: '#7FB069', unlockCost: 100,
    desc: '捡根树枝就能打，性价比最高的前期主力。',
  },
  stone: {
    name: '石头勇士', weapon: '石头', cost: 60, hp: 110, atk: 16, range: 26, speed: 100,
    size: 54, color: '#9AA5B1', unlockCost: 300,
    desc: '举着石头硬扛，血厚耐打，适合顶在最前面。',
  },
};

export const KIND_ORDER: Kind[] = ['fist', 'stick', 'stone'];
export const ENEMY_COLOR = '#A66CF2';

/** 局外兵种升级：最多 3 级，每级 +20% 攻/血 */
export const UNIT_UPGRADE = { maxLevel: 3, costPerLevel: [0, 80, 200], bonus: 0.2 };

/** 货币：钻石（局外）/ 金币（局内） */
export type Currency = 'gold' | 'diamond';
export const CURRENCY: Record<Currency, { name: string; color: string }> = {
  gold: { name: '金币', color: '#F5C542' },
  diamond: { name: '钻石', color: '#5BC8E8' },
};

/** 战斗参数 */
export const BATTLE = {
  wallX: -320, castleX: 318, attackRange: 14, enemySpeedFactor: 0.62,
  wallHp: 5, goldStart: 100, goldPerSec: 8, goldPerKill: 8,
  spawnGap: 0.75, waveGap: 3.0,
  /** 广告临时升级：最高 5 层，每层 +15%，满层改为回满血 */
  adUpgradeMax: 5, adUpgradeBonus: 0.15,
};

/** 按关卡推导难度 */
export function levelConfig(level: number) {
  const lv = Math.max(1, level);
  return {
    castleHp: 14 + (lv - 1) * 10,
    waveA: 3 + lv,
    waveB: lv >= 2 ? Math.floor(lv / 2) : 0,
    enemyHpMul: 1 + 0.12 * (lv - 1),
    enemyAtkMul: 1 + 0.08 * (lv - 1),
    kinds: (lv >= 4 ? ['fist', 'stick', 'stone'] : lv >= 2 ? ['fist', 'stick'] : ['fist']) as Kind[],
  };
}

/** 奖励：钻石为主 */
export const REWARD = {
  winDiamond: 3,
  killGold: 1,
  adTriple: 3,
  adFloating: 5,
  adRevive: 0,
  signIn: 10,
  dailyTask: 20,
  dailyTaskKills: 10,
};

/** 商城抽奖（钻石） */
export const GACHA_POOL: { amount: number; weight: number }[] = [
  { amount: 5, weight: 45 },
  { amount: 10, weight: 30 },
  { amount: 20, weight: 18 },
  { amount: 50, weight: 7 },
];

export const AD_SLOTS = {
  floating: { title: '看广告领取 5 钻石' },
  revive: { title: '看广告修复城堡' },
  triple: { title: '看广告 · 奖励 ×3' },
  gacha: { title: '看广告再抽一次' },
  adUpgrade: { title: '看广告 · 临时强化在场士兵' },
};

/** 动植物伙伴（永久加成，可叠加） */
export interface CompanionDef { name: string; kind: '动物' | '植物'; desc: string; speedBonus: number; }
export const COMPANIONS: Record<string, CompanionDef> = {
  pig: { name: '小猪', kind: '动物', desc: '全队移动速度 +2%', speedBonus: 0.02 },
  dog: { name: '修狗', kind: '动物', desc: '全队移动速度 +2%', speedBonus: 0.02 },
  sprout: { name: '小豆芽', kind: '植物', desc: '全队攻击 +2%', speedBonus: 0 },
};

/** 道具 */
export const ITEMS: Record<string, { name: string; desc: string }> = {
  bone: { name: '骨头', desc: '修狗的最爱' },
  catTreat: { name: '猫条', desc: '拥有猫猫时，全队额外 +4% 移速' },
};

/** 组合加成：猫猫 + 猫条 */
export const COMBO = { catTreatSpeed: 0.04 };

/** 计算全队移速加成 */
export function petSpeedBonus(owned: Record<string, boolean>, items: Record<string, number>): number {
  let v = 0;
  for (const k of Object.keys(COMPANIONS)) {
    if (owned[k]) v += COMPANIONS[k].speedBonus;
  }
  if (owned['pig'] && (items['catTreat'] ?? 0) > 0) v += COMBO.catTreatSpeed;
  return v;
}

/** 抽奖袋：钻石 + 道具 + 伙伴碎片 */
export type BagDrop =
  | { type: 'diamond'; amount: number; weight: number }
  | { type: 'item'; id: string; amount: number; weight: number }
  | { type: 'pet'; id: string; weight: number };

export const SURPRISE_BAG: BagDrop[] = [
  { type: 'diamond', amount: 5, weight: 40 },
  { type: 'diamond', amount: 15, weight: 18 },
  { type: 'item', id: 'bone', amount: 1, weight: 20 },
  { type: 'item', id: 'catTreat', amount: 1, weight: 15 },
  { type: 'pet', id: 'cat', weight: 4 },
  { type: 'pet', id: 'dog', weight: 3 },
];

/** 局内复活 */
export const REVIVE = { adFree: true, diamondCost: 20 };

/** 金币折算：结算时 100 金币 = 1 钻石 */
export const CONVERT = { goldPerDiamond: 100 };

/** 幸运转盘：8 格，颜色各不相同 */
export interface WheelSlice { id: string; label: string; type: 'diamond' | 'item' | 'pet' | 'gold' | 'summon'; amount: number; color: string; /** 抽到后永久转换的奖励 */ toSummon?: string; }
export const WHEEL: WheelSlice[] = [
  { id: 'd5', label: '5 钻', type: 'diamond', amount: 5, color: '#4FC3F7' },
  { id: 'gold50', label: '50 金币', type: 'gold', amount: 50, color: '#F5C542' },
  { id: 'bone', label: '骨头', type: 'item', amount: 1, color: '#C9A26B', toSummon: 'token' },
  { id: 'pig', label: '小猪', type: 'pet', amount: 1, color: '#F48FB1', toSummon: 'book' },
  { id: 'd20', label: '20 钻', type: 'diamond', amount: 20, color: '#7ED957' },
  { id: 'treat', label: '猫条', type: 'item', amount: 1, color: '#FF9F43', toSummon: 'token' },
  { id: 'dog', label: '修狗', type: 'pet', amount: 1, color: '#B0895A', toSummon: 'book' },
  { id: 'd50', label: '50 钻', type: 'diamond', amount: 50, color: '#9B7BF0' },
];

/** 永久一格：抽到后转成召唤物，不再每天刷新 */
export const PERMANENT_SLOTS = ['bone', 'treat', 'pig', 'dog'];

/** 召唤类道具 */
export const SUMMON_ITEMS: Record<string, { name: string; desc: string; price: number; color: string }> = {
  book: { name: '伙伴召唤书', desc: '召唤一只随机伙伴', price: 200, color: '#B39DDB' },
  token: { name: '伙伴召唤物', desc: '伙伴的小物件', price: 150, color: '#FFB74D' },
};
/** 局内金币带出：每关有上限 */
export const CARRY_OUT = { perLevelCap: 200 };

/** 伙伴金币价格（局外金币购买） */
export const COMPANION_PRICE: Record<string, number> = { pig: 800, dog: 1200, sprout: 500 };

/** 手写关卡：前 5 关固定敌人组合 */
export interface WaveDef { kinds: Kind[]; count: number; gap: number; }
export interface LevelDef { name: string; castleHp: number; reward: number; waves: WaveDef[]; }

export const LEVELS: LevelDef[] = [
  { name: '第一次狩猎', castleHp: 12, reward: 3, waves: [
    { kinds: ['fist'], count: 2, gap: 1.2 },
    { kinds: ['fist'], count: 3, gap: 1 },
    { kinds: ['fist'], count: 4, gap: 0.9 },
  ] },
  { name: '木棒部落', castleHp: 20, reward: 4, waves: [
    { kinds: ['fist'], count: 3, gap: 1 },
    { kinds: ['fist', 'stick'], count: 4, gap: 0.9 },
    { kinds: ['stick'], count: 4, gap: 0.8 },
  ] },
  { name: '部落冲突', castleHp: 30, reward: 5, waves: [
    { kinds: ['fist'], count: 4, gap: 0.9 },
    { kinds: ['stick', 'fist'], count: 6, gap: 0.8 },
    { kinds: ['stick'], count: 6, gap: 0.7 },
  ] },
  { name: '石斧来袭', castleHp: 44, reward: 6, waves: [
    { kinds: ['fist', 'stick'], count: 5, gap: 0.8 },
    { kinds: ['stick', 'stone'], count: 6, gap: 0.75 },
    { kinds: ['stone'], count: 5, gap: 0.7 },
  ] },
  { name: '首领之战', castleHp: 55, reward: 7, waves: [
    { kinds: ['stick', 'stone'], count: 6, gap: 0.7 },
    { kinds: ['stone', 'fist'], count: 8, gap: 0.65 },
    { kinds: ['stone'], count: 7, gap: 0.6 },
  ] },
  { name: '精英·双斧', castleHp: 70, reward: 9, waves: [
    { kinds: ['stone'], count: 6, gap: 0.7 },
    { kinds: ['stone', 'stick'], count: 8, gap: 0.65 },
    { kinds: ['stone'], count: 8, gap: 0.6 },
  ] },
  { name: '沙地伏击', castleHp: 78, reward: 8, waves: [
    { kinds: ['fist'], count: 8, gap: 0.6 },
    { kinds: ['stick', 'stone'], count: 7, gap: 0.65 },
    { kinds: ['stone'], count: 7, gap: 0.55 },
  ] },
  { name: '石阵', castleHp: 88, reward: 9, waves: [
    { kinds: ['stone'], count: 7, gap: 0.6 },
    { kinds: ['stone', 'stick'], count: 9, gap: 0.55 },
    { kinds: ['stone'], count: 9, gap: 0.5 },
  ] },
  { name: '围城', castleHp: 96, reward: 9, waves: [
    { kinds: ['stick'], count: 9, gap: 0.55 },
    { kinds: ['stone'], count: 8, gap: 0.55 },
    { kinds: ['stone', 'fist'], count: 10, gap: 0.5 },
  ] },
  { name: '精英·石潮', castleHp: 110, reward: 12, waves: [
    { kinds: ['stone'], count: 9, gap: 0.55 },
    { kinds: ['stone'], count: 10, gap: 0.5 },
    { kinds: ['stone'], count: 11, gap: 0.45 },
  ] },
  { name: '峡谷', castleHp: 118, reward: 10, waves: [
    { kinds: ['fist', 'stick'], count: 10, gap: 0.5 },
    { kinds: ['stone'], count: 9, gap: 0.5 },
    { kinds: ['stone'], count: 10, gap: 0.45 },
  ] },
  { name: '夜袭', castleHp: 126, reward: 10, waves: [
    { kinds: ['stick'], count: 10, gap: 0.5 },
    { kinds: ['stone', 'stick'], count: 11, gap: 0.45 },
    { kinds: ['stone'], count: 11, gap: 0.45 },
  ] },
  { name: '石墙', castleHp: 134, reward: 11, waves: [
    { kinds: ['stone'], count: 10, gap: 0.5 },
    { kinds: ['stone'], count: 11, gap: 0.45 },
    { kinds: ['stone', 'stick'], count: 12, gap: 0.4 },
  ] },
  { name: '精英·三连', castleHp: 150, reward: 14, waves: [
    { kinds: ['stone'], count: 11, gap: 0.45 },
    { kinds: ['stone'], count: 12, gap: 0.42 },
    { kinds: ['stone'], count: 13, gap: 0.4 },
  ] },
  { name: '荒原', castleHp: 158, reward: 12, waves: [
    { kinds: ['stone'], count: 12, gap: 0.42 },
    { kinds: ['stone', 'fist'], count: 13, gap: 0.4 },
    { kinds: ['stone'], count: 13, gap: 0.38 },
  ] },
  { name: '断桥', castleHp: 166, reward: 12, waves: [
    { kinds: ['stone'], count: 12, gap: 0.4 },
    { kinds: ['stone'], count: 13, gap: 0.38 },
    { kinds: ['stone', 'stick'], count: 14, gap: 0.36 },
  ] },
  { name: '落日', castleHp: 174, reward: 13, waves: [
    { kinds: ['stone'], count: 13, gap: 0.38 },
    { kinds: ['stone'], count: 14, gap: 0.36 },
    { kinds: ['stone'], count: 14, gap: 0.34 },
  ] },
  { name: '铁壁', castleHp: 182, reward: 13, waves: [
    { kinds: ['stone'], count: 14, gap: 0.36 },
    { kinds: ['stone'], count: 15, gap: 0.34 },
    { kinds: ['stone'], count: 15, gap: 0.32 },
  ] },
  { name: '决战前夜', castleHp: 190, reward: 14, waves: [
    { kinds: ['stone'], count: 15, gap: 0.34 },
    { kinds: ['stone'], count: 16, gap: 0.32 },
    { kinds: ['stone'], count: 16, gap: 0.3 },
  ] },
  { name: '首领·石王', castleHp: 230, reward: 20, waves: [
    { kinds: ['stone'], count: 16, gap: 0.32 },
    { kinds: ['stone'], count: 18, gap: 0.3 },
    { kinds: ['stone'], count: 20, gap: 0.28 },
  ] },
];

/** 取关卡定义；超出前 5 关后按公式生成 */
export function levelDef(level: number): LevelDef {
  const idx = level - 1;
  if (idx >= 0 && idx < LEVELS.length) return LEVELS[idx];
  const f = levelConfig(level);
  return {
    name: '第 ' + level + ' 关',
    castleHp: f.castleHp,
    reward: 3 + Math.floor(level / 2),
    waves: [
      { kinds: f.kinds, count: f.waveA, gap: 0.8 },
      { kinds: f.kinds, count: f.waveA + f.waveB, gap: 0.7 },
    ],
  };
}
