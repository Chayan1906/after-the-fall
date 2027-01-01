import { INVENTORY_SIZE, ITEMS } from '../config/constants.js';

export class InventorySystem {
  constructor() {
    this.slots = new Array(INVENTORY_SIZE).fill(null);
  }

  clear() {
    this.slots.fill(null);
  }

  count(itemId) {
    let total = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s && s.id === itemId) total += s.qty;
    }
    return total;
  }

  has(itemId, qty = 1) {
    return this.count(itemId) >= qty;
  }

  add(itemId, qty = 1) {
    const def = ITEMS[itemId];
    if (!def || qty <= 0) return { added: 0, leftover: qty };
    let remaining = qty;

    // Fill existing stacks first
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === itemId && s.qty < def.maxStack) {
        const space = def.maxStack - s.qty;
        const put = Math.min(space, remaining);
        s.qty += put;
        remaining -= put;
      }
    }

    // Empty slots
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      if (!this.slots[i]) {
        const put = Math.min(def.maxStack, remaining);
        this.slots[i] = { id: itemId, qty: put };
        remaining -= put;
      }
    }

    return { added: qty - remaining, leftover: remaining };
  }

  remove(itemId, qty = 1) {
    let remaining = qty;
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === itemId) {
        const take = Math.min(s.qty, remaining);
        s.qty -= take;
        remaining -= take;
        if (s.qty <= 0) this.slots[i] = null;
      }
    }
    return qty - remaining;
  }

  removeAt(index, qty = 1) {
    const s = this.slots[index];
    if (!s) return 0;
    const take = Math.min(s.qty, qty);
    s.qty -= take;
    if (s.qty <= 0) this.slots[index] = null;
    return take;
  }

  useSlot(index, player) {
    const s = this.slots[index];
    if (!s) return { ok: false, msg: 'Empty slot.' };
    const def = ITEMS[s.id];
    if (!def || !def.use) return { ok: false, msg: 'Item cannot be used directly.' };

    const u = def.use;
    if (u.repair) {
      const repaired = player.repairEquippedWeapon(u.repair);
      if (!repaired) return { ok: false, msg: 'Weapon is already at full durability.' };
      this.removeAt(index, 1);
      return { ok: true, msg: `Repaired ${player.getEquippedWeaponDef().name}.` };
    }

    if (u.health && u.health > 0 && !u.hunger && !u.hydration && !u.stamina && player.health >= 100) {
      return { ok: false, msg: 'Health is already full.' };
    }

    if (u.health) player.modifyHealth(u.health);
    if (u.stamina) player.stamina = Math.min(100, player.stamina + u.stamina);
    if (u.hunger) player.hunger = Math.min(100, player.hunger + u.hunger);
    if (u.hydration) player.hydration = Math.min(100, player.hydration + u.hydration);

    this.removeAt(index, 1);
    return { ok: true, msg: `Used ${def.name}.` };
  }

  serialize() {
    return this.slots.map((s) => (s ? { id: s.id, qty: s.qty } : null));
  }

  deserialize(data) {
    this.clear();
    if (!Array.isArray(data)) return;
    for (let i = 0; i < Math.min(this.slots.length, data.length); i++) {
      const s = data[i];
      if (s && ITEMS[s.id] && s.qty > 0) {
        this.slots[i] = { id: s.id, qty: s.qty };
      }
    }
  }
}
