import { Component, Node, Graphics, UIOpacity } from 'cc';
import { COLORS, node2d, gfx, blob, label, button, toast, showAd, hex, debounceTap, closeExisting } from './warwarKit';
import { Save } from './warwarSave';
import { WHEEL, AD_SLOTS, PERMANENT_SLOTS, SUMMON_ITEMS, COMPANIONS, ITEMS } from './warwarConfig';

const DEG = Math.PI / 180;
const SEG = 45;
const R = 196;

function isSpecial(id: string): boolean { return PERMANENT_SLOTS.indexOf(id) >= 0; }

function slotView(i: number) {
  const s = WHEEL[i];
  const perm = isSpecial(s.id) && Save.isPermanentDrawn(s.id);
  if (perm && s.toSummon) {
    const item = SUMMON_ITEMS[s.toSummon];
    return { label: item.name, color: item.color, grey: false, converted: true, type: s.type, id: s.id };
  }
  if (!isSpecial(s.id) && Save.wheelDrawnToday(s.id)) {
    return { label: s.label, color: '#CFCFCF', grey: true, converted: false, type: s.type, id: s.id };
  }
  return { label: s.label, color: s.color, grey: false, converted: false, type: s.type, id: s.id };
}

function canWin(i: number): boolean {
  const s = WHEEL[i];
  if (isSpecial(s.id)) return true;
  return !Save.wheelDrawnToday(s.id);
}

/** 扇形（多边形，不用 arc） */
function wedge(g: Graphics, i: number, r: number, fill: string, stroke: string, lw: number) {
  const a0 = 90 - i * SEG;
  const a1 = 90 - (i + 1) * SEG;
  g.moveTo(0, 0);
  for (let k = 0; k <= 12; k++) {
    const a = (a0 + (a1 - a0) * (k / 12)) * DEG;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.close();
  g.fillColor = hex(fill);
  g.fill();
  if (lw > 0) {
    g.strokeColor = hex(stroke);
    g.lineWidth = lw;
    g.stroke();
  }
}

/** 每格的图标 */
function drawIcon(parent: Node, i: number, type: string, id: string, converted: boolean) {
  const s = WHEEL[i];
  const dark = '#2B2418';
  if (converted && s.toSummon === 'book') {
    const g = gfx(parent, 'ic');
    blob(g, '#FFFFFF', () => g.roundRect(-16, -20, 32, 40, 5), dark, 3);
    blob(g, '#B39DDB', () => g.rect(-16, -4, 32, 8), dark, 2);
  } else if (converted && s.toSummon === 'token') {
    const g = gfx(parent, 'ic');
    blob(g, '#FFFFFF', () => {
      g.moveTo(0, 20); g.lineTo(18, 8); g.lineTo(12, -18); g.lineTo(-12, -18); g.lineTo(-18, 8); g.close();
    }, dark, 3);
  } else if (type === 'diamond') {
    const g = gfx(parent, 'ic');
    blob(g, '#E8F7FF', () => {
      g.moveTo(0, 20); g.lineTo(18, 0); g.lineTo(0, -20); g.lineTo(-18, 0); g.close();
    }, dark, 3);
  } else if (type === 'gold') {
    const g = gfx(parent, 'ic');
    blob(g, '#FFE082', () => g.circle(0, 0, 17), dark, 3);
    blob(g, '#C9A227', () => g.circle(0, 0, 9), '#C9A227', 0);
  } else if (id === 'bone') {
    const g = gfx(parent, 'ic');
    blob(g, '#FFF3E0', () => {
      g.rect(-12, -5, 24, 10);
      g.circle(-13, 6, 7); g.circle(-13, -6, 7);
      g.circle(13, 6, 7); g.circle(13, -6, 7);
    }, dark, 3);
  } else if (id === 'treat') {
    const g = gfx(parent, 'ic');
    blob(g, '#FFCC80', () => g.roundRect(-6, -20, 12, 40, 4), dark, 3);
    blob(g, '#E65100', () => g.rect(-6, -4, 12, 8), dark, 2);
  } else if (id === 'pig') {
    const g = gfx(parent, 'ic');
    blob(g, '#FFCDD2', () => g.circle(0, 0, 17), dark, 3);
    blob(g, '#F48FB1', () => g.circle(0, -4, 8), dark, 2);
    blob(g, '#F48FB1', () => { g.moveTo(-16, 12); g.lineTo(-6, 18); g.lineTo(-12, 2); g.close(); }, dark, 2);
    blob(g, '#F48FB1', () => { g.moveTo(16, 12); g.lineTo(6, 18); g.lineTo(12, 2); g.close(); }, dark, 2);
  } else if (id === 'dog') {
    const g = gfx(parent, 'ic');
    blob(g, '#D7CCC8', () => g.circle(0, 0, 17), dark, 3);
    blob(g, '#8D6E63', () => { g.moveTo(-14, 10); g.lineTo(-4, 16); g.lineTo(-10, 0); g.close(); }, dark, 2);
    blob(g, '#8D6E63', () => { g.moveTo(14, 10); g.lineTo(4, 16); g.lineTo(10, 0); g.close(); }, dark, 2);
    blob(g, '#5D4037', () => g.circle(0, -6, 4), '#5D4037', 0);
  }
}

export function openWheel(host: Component, parent: Node) {
  closeExisting(parent, 'WheelMask');
  const mask = node2d(parent, 'WheelMask', 750, 1334, 0, 0);
  const mg = mask.addComponent(Graphics);
  blob(mg, '#05080D', () => mg.rect(-375, -667, 750, 1334), COLORS.ink, 0);
  mask.addComponent(UIOpacity).opacity = 232;

  // 卡片阴影
  const shadow = node2d(mask, 'Shadow', 740, 1100, 0, -8);
  const shg = shadow.addComponent(Graphics);
  blob(shg, '#000000', () => shg.roundRect(-360, -540, 720, 1080, 30), '#000000', 0);
  shadow.addComponent(UIOpacity).opacity = 70;

  const panel = node2d(mask, 'WheelPanel', 720, 1080, 0, 6);
  const pg = panel.addComponent(Graphics);
  blob(pg, '#FFF9EC', () => pg.roundRect(-360, -540, 720, 1080, 30), '#E4D3B0', 5);
  // 顶部色带
  blob(pg, '#FFE0A3', () => pg.roundRect(-360, 400, 720, 140, 30), '#E4C88C', 4);

  label(panel, 'Title', '幸 运 抽 奖', 0, 470, 40, '#5A3E1B', true);
  const subLabel = label(panel, 'Sub', '', 0, 424, 15, '#8A6F45');

  const wheelRoot = node2d(panel, 'WheelRoot', 2 * R + 40, 2 * R + 40, 0, 120);
  wheelRoot.angle = 0;

  // 外圈 + 铆钉（独立节点，不随重绘消失）
  const rimNode = node2d(wheelRoot, 'Rim', 2 * R + 40, 2 * R + 40, 0, 0);
  const rimG = rimNode.addComponent(Graphics);
  blob(rimG, '#E8BE7A', () => rimG.circle(0, 0, R + 18), '#B98A4C', 4);

  const buildSectors = () => {
    for (const c of wheelRoot.children.slice()) {
      if (c && c.isValid && c.name !== 'Rim') c.destroy();
    }

    for (let i = 0; i < WHEEL.length; i++) {
      const v = slotView(i);
      const sec = node2d(wheelRoot, `Sec_${i}`, 2 * R + 20, 2 * R + 20, 0, 0);
      const g = sec.addComponent(Graphics);
      wedge(g, i, R, v.color, '#FFFFFF', 4);
      // 内圈浅色分层，增加质感
      const inner = node2d(wheelRoot, `In_${i}`, 2 * R, 2 * R, 0, 0);
      const ig = inner.addComponent(Graphics);
      wedge(ig, i, R * 0.58, v.grey ? '#E6E6E6' : '#FFFFFF', v.color, 0);
      inner.addComponent(UIOpacity).opacity = 38;

      // 图标 + 文字
      const mid = (90 - (i + 0.5) * SEG) * DEG;
      const icon = node2d(wheelRoot, `Ic_${i}`, 60, 60, Math.cos(mid) * R * 0.76, Math.sin(mid) * R * 0.76);
      drawIcon(icon, i, v.type, v.id, v.converted);

      const txt = node2d(wheelRoot, `Lb_${i}`, 150, 34, Math.cos(mid) * R * 0.46, Math.sin(mid) * R * 0.46);
      label(txt, 'T', v.label, 0, 0, 13, v.grey ? '#8F8F8F' : '#3A2C16', true);
    }

    // 中心
    const hub = node2d(wheelRoot, 'Hub', 140, 140, 0, 0);
    const hg = hub.addComponent(Graphics);
    blob(hg, '#FFFFFF', () => hg.circle(0, 0, 52), '#B98A4C', 5);
    blob(hg, '#FFE0A3', () => hg.circle(0, 0, 38), '#E4C88C', 3);
    label(hub, 'H', 'GO', 0, 0, 24, '#5A3E1B', true);

    const left = WHEEL.filter((s, i) => canWin(i)).length;
    subLabel.string = Save.wheelFreeToday() ? '今日首抽免费 · 之后每次看广告' : '每次抽奖需要看一次广告';
    labelRefresh(left);
  };

  let leftLabel: Node | null = null;
  const labelRefresh = (left: number) => {
    if (leftLabel && leftLabel.isValid) leftLabel.destroy();
    leftLabel = node2d(panel, 'Left', 400, 40, 0, -196);
    label(leftLabel, 'T', `可中格子 ${left} 个`, 0, 0, 16, '#8A6F45');
  };

  // 指针
  const pointer = node2d(panel, 'Pointer', 70, 70, 0, 120 + R - 2);
  const ptG = pointer.addComponent(Graphics);
  blob(ptG, '#FF6B6B', () => {
    ptG.moveTo(-26, 30); ptG.lineTo(26, 30); ptG.lineTo(0, -22); ptG.close();
  }, '#7A2A2A', 4);

  buildSectors();

  let spinning = false;
  let rotation = 0;

  const settle = (idx: number) => {
    const s = WHEEL[idx];
    const converted = isSpecial(s.id) && Save.isPermanentDrawn(s.id);
    let msg = '';
    if (converted && s.toSummon) {
      Save.addItem(s.toSummon, 1);
      msg = `${SUMMON_ITEMS[s.toSummon].name} ×1`;
      Save.markWheel(s.id);
    } else if (s.type === 'diamond') {
      Save.addDiamond(s.amount); msg = `钻石 ×${s.amount}`; Save.markWheel(s.id);
    } else if (s.type === 'gold') {
      Save.addGold(s.amount); msg = `金币 ×${s.amount}`; Save.markWheel(s.id);
    } else if (s.type === 'item') {
      Save.addItem(s.id, s.amount); msg = `${ITEMS[s.id].name} ×${s.amount}`;
      Save.markPermanent(s.id); Save.markWheel(s.id);
    } else if (s.type === 'pet') {
      Save.addCompanion(s.id); msg = `伙伴 ${COMPANIONS[s.id].name}`;
      Save.markPermanent(s.id); Save.markWheel(s.id);
    }
    spinning = false;
    buildSectors();
    showPrize(panel, msg, slotView(idx).color);
  };

  /** 中奖弹层 */
  const showPrize = (parentNode: Node, msg: string, color: string) => {
    const card = node2d(parentNode, 'Prize', 520, 190, 0, 120);
    const cg = card.addComponent(Graphics);
    blob(cg, '#FFFFFF', () => cg.roundRect(-260, -95, 520, 190, 24), color, 6);
    label(card, 'T', '恭喜获得', 0, 46, 22, '#8A6F45');
    label(card, 'V', msg, 0, -6, 32, '#3A2C16', true);
    card.addComponent(UIOpacity);
    host.scheduleOnce(() => { if (card.isValid) card.destroy(); }, 1.6);
    toast(host, parent, `抽到 ${msg}`, 380);
  };

  const spin = () => {
    if (spinning || !mask.isValid) return;
    if (!debounceTap('wheel_spin')) return;
    const pool: number[] = [];
    for (let i = 0; i < WHEEL.length; i++) if (canWin(i)) pool.push(i);
    if (pool.length === 0) { toast(host, parent, '今天的奖励已抽完', 380); return; }

    const idx = pool[Math.floor(Math.random() * pool.length)];
    spinning = true;

    const run = () => {
      if (!mask.isValid || !wheelRoot.isValid) { spinning = false; return; }
      const turns = 4 + Math.floor(Math.random() * 2);
      const from = rotation;
      const target = from + turns * 360 + idx * SEG;
      const frames = 140;
      let f = 0;
      host.schedule(() => {
        if (!mask.isValid || !wheelRoot.isValid) { spinning = false; return; }
        f++;
        const t = Math.min(1, f / frames);
        const ease = 1 - Math.pow(1 - t, 3);
        wheelRoot.angle = from + (target - from) * ease;
        // 指针轻微跳动
        if (pointer.isValid) {
          const wob = Math.sin(t * 40) * 4 * (1 - t);
          pointer.setPosition(0, 120 + R - 2 + wob, 0);
        }
        if (t >= 1) {
          rotation = target % 360;
          settle(idx);
        }
      }, 0.016, frames - 1, 0);
    };

    if (Save.wheelFreeToday()) run();
    else showAd(host, mask, AD_SLOTS.gacha.title, run);
  };

  button(panel, 'SpinBtn', 0, -306, 470, 98, '抽 一 次', '#E8A33D', '#7A5216', 28, spin, host);

  const close = node2d(panel, 'CloseBtn', 80, 80, 300, 500);
  const cg = close.addComponent(Graphics);
  blob(cg, '#F2E3C6', () => cg.circle(0, 0, 34), '#C9AE86', 3);
  label(close, 'X', '×', 0, 2, 34, '#8A6F45', true);
  close.on(Node.EventType.TOUCH_END, () => { if (mask.isValid) mask.destroy(); }, host);
}
