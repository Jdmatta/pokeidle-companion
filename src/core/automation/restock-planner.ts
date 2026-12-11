import {
  AccountAutomationConfig,
  InventorySnapshot,
  NpcItemCategory,
  NpcItemId,
  RestockItemRule
} from '../types';

export interface NpcCatalogItem {
  id: NpcItemId;
  name: string;
  category: NpcItemCategory;
  marketTabPt: string;
  price: number;
  effect: string;
  priority: number;
}

export const NPC_MAX_BUY_PER_ORDER = 9999;

export const NPC_CATALOG: ReadonlyArray<NpcCatalogItem> = [
  { id: 'small_potion', name: 'Small Potion', category: 'potion', marketTabPt: 'Poções', price: 50, effect: '+60 HP', priority: 1 },
  { id: 'great_potion', name: 'Great Potion', category: 'potion', marketTabPt: 'Poções', price: 150, effect: '+150 HP', priority: 1 },
  { id: 'ultra_potion', name: 'Ultra Potion', category: 'potion', marketTabPt: 'Poções', price: 400, effect: '+400 HP', priority: 1 },
  { id: 'hyper_potion', name: 'Hyper Potion', category: 'potion', marketTabPt: 'Poções', price: 800, effect: '+1.000 HP', priority: 1 },
  { id: 'ultimate_potion', name: 'Ultimate Potion', category: 'potion', marketTabPt: 'Poções', price: 1500, effect: '+3.000 HP', priority: 1 },
  { id: 'golden_potion', name: 'Golden Potion', category: 'potion', marketTabPt: 'Poções', price: 2500, effect: '50% HP máx', priority: 1 },
  { id: 'revive', name: 'Revive', category: 'revive', marketTabPt: 'Revives', price: 600, effect: '10% HP', priority: 2 },
  { id: 'max_revive', name: 'Max Revive', category: 'revive', marketTabPt: 'Revives', price: 5000, effect: '100% HP', priority: 2 },
  { id: 'poke_ball', name: 'Poke Ball', category: 'ball', marketTabPt: 'Pokebolas', price: 5, effect: '×1', priority: 3 },
  { id: 'great_ball', name: 'Great Ball', category: 'ball', marketTabPt: 'Pokebolas', price: 20, effect: '×2', priority: 3 },
  { id: 'super_ball', name: 'Super Ball', category: 'ball', marketTabPt: 'Pokebolas', price: 50, effect: '×3', priority: 3 },
  { id: 'ultra_ball', name: 'Ultra Ball', category: 'ball', marketTabPt: 'Pokebolas', price: 130, effect: '×4', priority: 3 }
];

export const NPC_CATALOG_MAP: Record<NpcItemId, NpcCatalogItem> = NPC_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<NpcItemId, NpcCatalogItem>
);

export function createDefaultAutomationConfig(): AccountAutomationConfig {
  return {
    autoRecoverEnabled: false,
    autoBuyEnabled: false,
    pinnedHuntName: '',
    maxGoldToSpend: 25000,
    minGoldToKeep: 10000,
    maxDeathsIn5Min: 3,
    items: [
      { itemId: 'small_potion', enabled: true, minStock: 10, targetStock: 40 },
      { itemId: 'great_potion', enabled: false, minStock: 10, targetStock: 30 },
      { itemId: 'ultra_potion', enabled: false, minStock: 10, targetStock: 30 },
      { itemId: 'hyper_potion', enabled: false, minStock: 5, targetStock: 20 },
      { itemId: 'ultimate_potion', enabled: false, minStock: 5, targetStock: 20 },
      { itemId: 'golden_potion', enabled: false, minStock: 5, targetStock: 20 },
      { itemId: 'revive', enabled: true, minStock: 5, targetStock: 15 },
      { itemId: 'max_revive', enabled: false, minStock: 2, targetStock: 10 },
      { itemId: 'poke_ball', enabled: false, minStock: 20, targetStock: 100 },
      { itemId: 'great_ball', enabled: false, minStock: 20, targetStock: 80 },
      { itemId: 'super_ball', enabled: false, minStock: 15, targetStock: 60 },
      { itemId: 'ultra_ball', enabled: true, minStock: 15, targetStock: 50 }
    ]
  };
}

export interface PlannedPurchaseOrder {
  itemId: NpcItemId;
  name: string;
  category: NpcItemCategory;
  marketTabPt: string;
  unitPrice: number;
  currentStock: number;
  quantity: number;
  totalCost: number;
}

export interface RestockPlanResult {
  orders: PlannedPurchaseOrder[];
  totalCost: number;
  startingGold: number;
  effectiveBudget: number;
  projectedRemainingGold: number;
  skippedReasons: string[];
}

export function planRestock(input: {
  currentGold: number;
  inventory: InventorySnapshot;
  config: AccountAutomationConfig;
}): RestockPlanResult {
  const startingGold = Math.max(0, Math.floor(input.currentGold));
  const minKeep = Math.max(0, Math.floor(input.config.minGoldToKeep));
  const maxSpend = Math.max(0, Math.floor(input.config.maxGoldToSpend));

  const spendableAboveReserve = Math.max(0, startingGold - minKeep);
  const effectiveBudget = Math.min(maxSpend, spendableAboveReserve);

  const skippedReasons: string[] = [];
  if (effectiveBudget <= 0) {
    skippedReasons.push(
      spendableAboveReserve <= 0
        ? `Saldo (${startingGold.toLocaleString('pt-BR')}) está igual ou abaixo da reserva mínima (${minKeep.toLocaleString('pt-BR')}).`
        : 'Limite máximo de gasto por ciclo está em 0.'
    );
    return {
      orders: [],
      totalCost: 0,
      startingGold,
      effectiveBudget: 0,
      projectedRemainingGold: startingGold,
      skippedReasons
    };
  }

  const prioritizedRules: Array<{ rule: RestockItemRule; catalog: NpcCatalogItem }> = input.config.items
    .filter((r) => r.enabled && NPC_CATALOG_MAP[r.itemId])
    .map((rule) => ({ rule, catalog: NPC_CATALOG_MAP[rule.itemId] }))
    .sort((a, b) => a.catalog.priority - b.catalog.priority);

  let remainingBudget = effectiveBudget;
  const orders: PlannedPurchaseOrder[] = [];
  let totalCost = 0;

  for (const { rule, catalog } of prioritizedRules) {
    const currentStock = Math.max(0, Math.floor(input.inventory[rule.itemId] ?? 0));
    const minStock = Math.max(0, Math.floor(rule.minStock));
    const targetStock = Math.max(minStock, Math.floor(rule.targetStock));

    if (currentStock > minStock) {
      continue;
    }

    const needed = Math.min(NPC_MAX_BUY_PER_ORDER, Math.max(0, targetStock - currentStock));
    if (needed <= 0) continue;

    const affordable = Math.floor(remainingBudget / catalog.price);
    const quantity = Math.min(needed, affordable);

    if (quantity <= 0) {
      skippedReasons.push(
        `Orçamento insuficiente para ${catalog.name} (${catalog.price.toLocaleString('pt-BR')} Coins/un).`
      );
      continue;
    }

    const cost = quantity * catalog.price;
    remainingBudget -= cost;
    totalCost += cost;

    orders.push({
      itemId: catalog.id,
      name: catalog.name,
      category: catalog.category,
      marketTabPt: catalog.marketTabPt,
      unitPrice: catalog.price,
      currentStock,
      quantity,
      totalCost: cost
    });
  }

  return {
    orders,
    totalCost,
    startingGold,
    effectiveBudget,
    projectedRemainingGold: startingGold - totalCost,
    skippedReasons
  };
}
