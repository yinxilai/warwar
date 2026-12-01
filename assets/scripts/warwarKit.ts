import {
  _decorator, Component, Node, UITransform, Graphics, Label, Color, Layers, UIOpacity,
} from 'cc';

/** 全局配色（卡通风格） */
export const COLORS = {
  grass: '#7EC850', grassDark: '#63AE3C',
  road: '#C9A063', roadDark: '#AD7F45',
  stone: '#C9D2DA', stoneDark: '#A8B4BF',
  ink: '#23301F',
  panel: '#2E3A46', panelLight: '#3B4A59',
  bar: '#3F4A5A',
  text: '#FFFFFF', textDim: '#B8C6D4',
  soul: '#F5C542', gold: '#F5C542', gem: '#4FD1C5', diamond: '#5BC8E8', sky: '#9BD9F0',
  hpGood: '#6FE36F', hpBad: '#E85D5D',
  wallHurt: '#C0705E',
  enemyStone: '#B98BC9', enemyStoneDark: '#8E6BA8',
  blue: '#3FA9F5', blueDark: '#2B7FBF',
  cleared: '#3FAE5A', current: '#F5A623', locked: '#7A8797',
  nav: '#3A4553', navActive: '#4C5A6B',
  good: '#7FE3A0', warn: '#FFD27A', bad: '#F08A8A',
  teal: '#4FD1C5',
};

export function hex(s: string): Color {
  const v = s.replace('#', '');
  return new Color(
    parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16),
    parseInt(v.slice(4, 6), 16), 255,
  );
}

export function node2d(parent: Node, name: string, w: number, h: number, x: number, y: number): Node {
  const n = new Node(name);
  n.layer = Layers.Enum.UI_2D;
  parent.addChild(n);
  n.addComponent(UITransform).setContentSize(w, h);
  n.setPosition(x, y, 0);
  return n;
}

export function gfx(parent: Node, name: string, x = 0, y = 0): Graphics {
  return node2d(parent, name, 10, 10, x, y).addComponent(Graphics);
}

export function blob(g: Graphics, fill: string, path: () => void, stroke = COLORS.ink, lw = 5) {
  path();
  g.fillColor = hex(fill);
  g.fill();
  if (lw > 0) {
    g.strokeColor = hex(stroke);
    g.lineWidth = lw;
    g.stroke();
  }
}

export function label(parent: Node, name: string, text: string, x: number, y: number,
  size: number, color = COLORS.text, bold = false): Label {
  const n = node2d(parent, name, 760, size * 1.8, x, y);
  const l = n.addComponent(Label);
  l.string = text;
  l.fontSize = size;
  l.lineHeight = size * 1.25;
  l.color = hex(color);
  l.horizontalAlign = Label.HorizontalAlign.CENTER;
  l.verticalAlign = Label.VerticalAlign.CENTER;
  l.isBold = bold;
  return l;
}

export function button(parent: Node, name: string, x: number, y: number, w: number, h: number,
  text: string, fill: string, stroke: string, fontSize: number, cb: () => void,
  host: Component): Node {
  const n = node2d(parent, name, w, h, x, y);
  const g = n.addComponent(Graphics);
  blob(g, fill, () => g.roundRect(-w / 2, -h / 2, w, h, 18), stroke, 5);
  label(n, name + 'T', text, 0, 0, fontSize, COLORS.text, true);
  n.on(Node.EventType.TOUCH_END, cb, host);
  return n;
}

/** 浮层提示，1.4 秒后自动消失（节点销毁安全） */
export function toast(host: Component, parent: Node, text: string, y = -60) {
  const old = parent.getChildByName('Toast');
  if (old && old.isValid) old.destroy();
  const t = node2d(parent, 'Toast', 620, 84, 0, y);
  const g = t.addComponent(Graphics);
  blob(g, '#000000', () => g.roundRect(-310, -42, 620, 84, 18), COLORS.ink, 0);
  t.addComponent(UIOpacity).opacity = 205;
  label(t, 'T', text, 0, 0, 24, COLORS.text, true);
  host.scheduleOnce(() => { if (t.isValid) t.destroy(); }, 1.4);
}

/** 单位受击/出手的弹性反馈 */
export function punch(host: Component, node: Node) {
  if (!node || !node.isValid) return;
  node.setScale(1.16, 1.16, 1);
  host.scheduleOnce(() => { if (node.isValid) node.setScale(1, 1, 1); }, 0.08);
}

/** 飘字（伤害 / 金币），向上飘并淡出 */
export function floatText(host: Component, parent: Node, text: string,
  x: number, y: number, color: string, size = 26) {
  const n = node2d(parent, 'Float', 200, 60, x, y);
  const l = label(n, 'T', text, 0, 0, size, color, true);
  const op = n.addComponent(UIOpacity);
  host.scheduleOnce(() => { if (l.isValid) l.node.setPosition(0, 26, 0); }, 0.01);
  host.scheduleOnce(() => { if (op.isValid) op.opacity = 0; }, 0.45);
  host.scheduleOnce(() => { if (n.isValid) n.destroy(); }, 0.7);
}

/**
 * 模拟激励视频（上线替换成微信广告 SDK 即可）。
 * 3 秒倒计时，期间不可关闭；结束回调 onDone。
 */
let lastAdAt = 0;
const AD_CD = 60;

export function showAd(host: Component, parent: Node, title: string, onDone: () => void, seconds = 3) {
  const now = Date.now();
  if (now - lastAdAt < AD_CD * 1000) {
    toast(host, parent, '广告冷却中，请稍后再试', 330);
    return;
  }
  lastAdAt = now;
  const mask = node2d(parent, 'AdMask', 750, 1334, 0, 0);
  const mg = mask.addComponent(Graphics);
  blob(mg, '#05080D', () => mg.rect(-375, -667, 750, 1334), COLORS.ink, 0);
  mask.addComponent(UIOpacity).opacity = 232;

  const panel = node2d(mask, 'AdPanel', 620, 330, 0, 0);
  const pg = panel.addComponent(Graphics);
  blob(pg, COLORS.panel, () => pg.roundRect(-310, -165, 620, 330, 24), COLORS.ink, 6);

  label(panel, 'AdTitle', title, 0, 108, 26, COLORS.text, true);
  label(panel, 'AdTag', '广告播放中…', 0, 60, 19, COLORS.textDim);
  const cnt = label(panel, 'AdCount', String(seconds), 0, -6, 76, COLORS.gold, true);
  label(panel, 'AdTip', '演示版：模拟 3 秒广告', 0, -108, 15, '#5F6E7D');
  label(panel, 'AdReward', '完整观看后可获得奖励', 0, -136, 13, '#4B5866');

  let left = Math.max(1, seconds);
  host.schedule(() => {
    left--;
    if (!mask.isValid) { return; }
    if (left <= 0) {
      mask.destroy();
      onDone();
    } else if (cnt.isValid) {
      cnt.string = `${left}`;
    }
  }, 1, Math.max(0, seconds - 1), 0);
}

/** 确认弹窗（暂停/退出共用） */
export function confirmDialog(host: Component, parent: Node, title: string, desc: string,
  buttons: { text: string; fill: string; stroke: string; cb: () => void }[]) {
  const mask = node2d(parent, 'DialogMask', 750, 1334, 0, 0);
  const mg = mask.addComponent(Graphics);
  blob(mg, '#05080D', () => mg.rect(-375, -667, 750, 1334), COLORS.ink, 0);
  mask.addComponent(UIOpacity).opacity = 200;

  const panel = node2d(mask, 'DialogPanel', 600, 420, 0, 40);
  const pg = panel.addComponent(Graphics);
  blob(pg, COLORS.panel, () => pg.roundRect(-300, -210, 600, 420, 24), COLORS.ink, 6);

  label(panel, 'Title', title, 0, 128, 38, COLORS.text, true);
  label(panel, 'Desc', desc, 0, 76, 19, COLORS.textDim);

  const n = buttons.length;
  for (let i = 0; i < n; i++) {
    const b = buttons[i];
    const y = -20 - i * 96;
    button(panel, `DlgBtn${i}`, 0, y, 460, 82, b.text, b.fill, b.stroke, 26,
      () => { if (mask.isValid) mask.destroy(); b.cb(); }, host);
  }
  return mask;
}

/** 全局点击防抖：同一 key 在 gap 毫秒内只生效一次 */
const lastTapAt: Record<string, number> = {};
export function debounceTap(key: string, gap = 300): boolean {
  const now = Date.now();
  const last = lastTapAt[key] || 0;
  if (now - last < gap) return false;
  lastTapAt[key] = now;
  return true;
}

/** 同名单弹层：创建前先关掉旧的，避免叠加 */
export function closeExisting(parent: Node, name: string) {
  if (!parent || !parent.isValid) return;
  const old = parent.getChildByName(name);
  if (old && old.isValid) old.destroy();
}
