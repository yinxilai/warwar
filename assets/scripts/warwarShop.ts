import { Component, Node, Graphics, UIOpacity } from 'cc';
import { COLORS, node2d, gfx, blob, label, button, toast, debounceTap, closeExisting } from './warwarKit';
import { Save } from './warwarSave';
import { COMPANIONS, COMPANION_PRICE, SUMMON_ITEMS } from './warwarConfig';

/** 商城：金币购买伙伴 / 伙伴召唤物 */
export function openGoods(host: Component, parent: Node) {
  closeExisting(parent, 'GoodsMask');
  const mask = node2d(parent, 'GoodsMask', 750, 1334, 0, 0);
  const mg = mask.addComponent(Graphics);
  blob(mg, '#05080D', () => mg.rect(-375, -667, 750, 1334), COLORS.ink, 0);
  mask.addComponent(UIOpacity).opacity = 240;

  const panel = node2d(mask, 'GoodsPanel', 700, 1000, 0, 0);
  const pg = panel.addComponent(Graphics);
  blob(pg, COLORS.panel, () => pg.roundRect(-350, -500, 700, 1000, 26), COLORS.ink, 6);

  const refresh = () => {
    for (const c of panel.children.slice()) {
      if (c && c.isValid && c.name !== 'GoodsBG') c.destroy();
    }
    label(panel, 'Title', '伙伴商城', 0, 442, 34, COLORS.text, true);
    label(panel, 'Gold', `金币 ${Save.gold}`, 0, 404, 20, COLORS.gold, true);

    // ---- 伙伴 ----
    label(panel, 'SecA', '伙伴（永久）', -300, 350, 20, COLORS.textDim);
    const petIds = Object.keys(COMPANION_PRICE);
    for (let i = 0; i < petIds.length; i++) {
      const id = petIds[i];
      const def = COMPANIONS[id];
      const price = COMPANION_PRICE[id];
      const owned = Save.companions[id] === true;
      const y = 284 - i * 118;
      const row = node2d(panel, `PetRow_${id}`, 620, 104, 0, y);
      const rg = row.addComponent(Graphics);
      blob(rg, owned ? '#1E3A2A' : '#243244', () => rg.roundRect(-310, -52, 620, 104, 16),
        owned ? '#4FD1C5' : '#F0A0C0', 4);
      label(row, 'N', def.name, -230, 20, 22, COLORS.text, true);
      label(row, 'D', def.desc, -230, -14, 14, COLORS.textDim);
      button(row, 'Buy', 210, 0, 170, 70, owned ? '已拥有' : `${price} 金币`,
        owned ? '#4B5563' : '#2E7D5B', COLORS.ink, 17, () => {
          if (!debounceTap('buy_pet')) return;
          if (Save.companions[id]) { toast(host, parent, '已拥有该伙伴', 330); return; }
          if (Save.gold < price) { toast(host, parent, '金币不足', 330); return; }
          Save.gold -= price;
          Save.addCompanion(id);
          Save.persist();
          refresh();
          toast(host, parent, `获得 ${def.name}`, 330);
        }, host);
    }

    // ---- 召唤物 ----
    label(panel, 'SecB', '伙伴召唤物', -300, -84, 20, COLORS.textDim);
    const itemIds = Object.keys(SUMMON_ITEMS);
    for (let i = 0; i < itemIds.length; i++) {
      const id = itemIds[i];
      const def = SUMMON_ITEMS[id];
      const have = Save.items[id] ?? 0;
      const y = -150 - i * 118;
      const row = node2d(panel, `ItemRow_${id}`, 620, 104, 0, y);
      const rg = row.addComponent(Graphics);
      blob(rg, '#243244', () => rg.roundRect(-310, -52, 620, 104, 16), def.color, 4);
      label(row, 'N', `${def.name} ×${have}`, -230, 20, 22, COLORS.text, true);
      label(row, 'D', def.desc, -230, -14, 14, COLORS.textDim);
      button(row, 'Buy', 210, 0, 170, 70, `${def.price} 金币`, '#2E7D5B', COLORS.ink, 17, () => {
        if (!debounceTap('buy_item')) return;
        if (Save.gold < def.price) { toast(host, parent, '金币不足', 330); return; }
        Save.gold -= def.price;
        Save.addItem(id, 1);
        Save.persist();
        refresh();
        toast(host, parent, `获得 ${def.name} ×1`, 330);
      }, host);
    }

    button(panel, 'Close', 0, -440, 300, 70, '关闭', '#8C4A4A', COLORS.ink, 22,
      () => { if (mask.isValid) mask.destroy(); }, host);
  };

  refresh();
}
