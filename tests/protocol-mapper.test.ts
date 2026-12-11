import { describe, expect, it } from 'vitest';
import {
  buildServerCatalogIndex,
  extractTelemetryFromWsState,
  isInvalidHuntLabel,
  mapServerItemToNpcId,
  resolveHuntSlug
} from '../src/core/automation/protocol-mapper';
import { buildBuyOnlyPlan } from '../src/core/automation/recovery-machine';
import { createDefaultAutomationConfig } from '../src/core/automation/restock-planner';
import { parseGameHudText } from '../src/core/parser/telemetry-parser';
import { buildMainWorldWsBridgeScript } from '../src/preload/ws-bridge-script';

describe('Hunt detection regression & telemetry parser', () => {
  it('never captures "ao morrer/reset" from the built-in PokeIdle sidebar toggle', () => {
    const hudWithSidebar = `
      Treinador Nv 12
      Automações
      Usar Revive ao desmaiar
      Usar Poções
      Voltar à hunt ao morrer/reset
      XP/h: 45K
    `;
    const parsed = parseGameHudText(hudWithSidebar);
    expect(parsed.huntName).toBeUndefined();
    expect(isInvalidHuntLabel('ao morrer/reset')).toBe(true);
    expect(isInvalidHuntLabel('reset/aomorre')).toBe(true);
    expect(isInvalidHuntLabel('Centro de Cerulean')).toBe(true);
    expect(isInvalidHuntLabel('Bulbasaur')).toBe(false);
  });

  it('detects Centro de Cerulean as Pokémon Center', () => {
    const parsed = parseGameHudText('Centro de Cerulean\nCurar equipe');
    expect(parsed.inPokemonCenter).toBe(true);
  });
});

describe('Server catalog mapping & WS state extraction', () => {
  const sampleWelcome = {
    hunts: [
      { slug: 'caterpie', nome: 'Caterpie', nivel: 5 },
      { slug: 'bulbasaur', nome: 'Bulbasaur', nivel: 10 },
      { slug: 'charmander-vulcao', nome: 'Charmander', nivel: 12 }
    ],
    catalogoBolas: [
      { id: 1, nome: 'Poké Ball', priceGold: 5, compravel: true },
      { id: 2, nome: 'Great Ball', priceGold: 20, compravel: true },
      { id: 3, nome: 'Super Ball', priceGold: 50, compravel: true },
      { id: 4, nome: 'Ultra Ball', priceGold: 130, compravel: true },
      { id: 5, nome: 'Beast Ball', priceGold: 0, compravel: false }
    ],
    itensNossos: [
      { id: 101, name: 'Small Potion', category: 'heal', npcPrice: 50 },
      { id: 102, name: 'Great Potion', category: 'heal', npcPrice: 150 },
      { id: 106, name: 'Poção Dourada', category: 'heal', npcPrice: 2500 },
      { id: 201, name: 'Revive', category: 'revive', npcPrice: 600 },
      { id: 202, name: 'Max Revive', category: 'revive', npcPrice: 5000 }
    ]
  };

  it('maps server balls, potions, revives by name and price fallback', () => {
    const catalog = buildServerCatalogIndex(sampleWelcome);
    expect(catalog.byNpcItemId.poke_ball).toMatchObject({ kind: 'ball', serverId: 1, price: 5 });
    expect(catalog.byNpcItemId.ultra_ball).toMatchObject({ kind: 'ball', serverId: 4, price: 130 });
    expect(catalog.byNpcItemId.small_potion).toMatchObject({ kind: 'item', serverId: 101, price: 50 });
    expect(catalog.byNpcItemId.golden_potion).toMatchObject({ kind: 'item', serverId: 106, price: 2500 });
    expect(catalog.byNpcItemId.revive).toMatchObject({ kind: 'item', serverId: 201, price: 600 });
    expect(
      mapServerItemToNpcId({ kind: 'item', category: 'heal', name: 'Localized Potion', price: 800 })
    ).toBe('hyper_potion');
  });

  it('resolves exact hunt slugs from human labels and ignores invalid strings', () => {
    const catalog = buildServerCatalogIndex(sampleWelcome);
    expect(resolveHuntSlug('Charmander · Nv 12', catalog.hunts)?.slug).toBe('charmander-vulcao');
    expect(resolveHuntSlug('bulbasaur', catalog.hunts)?.slug).toBe('bulbasaur');
    expect(resolveHuntSlug('ao morrer/reset', catalog.hunts)).toBeNull();
  });

  it('extracts exact gold, level, inventory, huntSlug, and center state from WS estado', () => {
    const catalog = buildServerCatalogIndex(sampleWelcome);
    const hunting = extractTelemetryFromWsState(
      {
        level: 18,
        gold: 42350,
        huntSlug: 'charmander-vulcao',
        noCentro: false,
        items: { '101': 7, '201': 2 },
        balls: { '4': 11 },
        diaSazonal: { tipo: 'FIRE', nome: 'Dia do Fogo' }
      },
      catalog
    );

    expect(hunting.trainerLevel).toBe(18);
    expect(hunting.currentGold).toBe(42350);
    expect(hunting.inPokemonCenter).toBe(false);
    expect(hunting.huntSlug).toBe('charmander-vulcao');
    expect(hunting.huntName).toBe('Charmander');
    expect(hunting.huntLevel).toBe(12);
    expect(hunting.inventory?.small_potion).toBe(7);
    expect(hunting.inventory?.revive).toBe(2);
    expect(hunting.inventory?.ultra_ball).toBe(11);
    expect(hunting.seasonalType).toBe('FIRE');

    const inCenter = extractTelemetryFromWsState(
      { level: 18, gold: 42350, huntSlug: 'charmander-vulcao', noCentro: true },
      catalog
    );
    expect(inCenter.inPokemonCenter).toBe(true);
    expect(inCenter.huntSlug).toBeNull();
  });

  it('builds buy-only steps strictly respecting maxGoldToSpend and minGoldToKeep', () => {
    const cfg = createDefaultAutomationConfig();
    cfg.maxGoldToSpend = 2000;
    cfg.minGoldToKeep = 10000;
    const plan = buildBuyOnlyPlan({
      currentGold: 11500, // only 1500 available above minGoldToKeep
      inventory: { small_potion: 0, revive: 0, ultra_ball: 0 },
      config: cfg
    });
    expect(plan.totalPlannedGold).toBeLessThanOrEqual(1500);
    expect(plan.steps.every((s) => s.type === 'BUY_ITEM')).toBe(true);
    expect(plan.steps.length).toBeGreaterThan(0);
  });
});

describe('Main-world WebSocket bridge script execution', () => {
  it('wraps WebSocket, tracks welcome/estado, and executes centro.curar, shop.buy, and hunt.select', async () => {
    const sentPayloads: Array<Record<string, unknown>> = [];
    const postedToPreload: Array<Record<string, unknown>> = [];
    const messageHandlers: Array<(ev: unknown) => void> = [];

    class FakeWebSocket {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      readyState = 1;
      url: string;
      private listeners = new Map<string, Array<(ev: unknown) => void>>();

      constructor(url: string) {
        this.url = url;
      }
      addEventListener(type: string, fn: (ev: unknown) => void) {
        const list = this.listeners.get(type) ?? [];
        list.push(fn);
        this.listeners.set(type, list);
      }
      emit(type: string, ev: unknown) {
        for (const fn of this.listeners.get(type) ?? []) fn(ev);
      }
      send(raw: string) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        sentPayloads.push(parsed);
        // Simulate server confirming shop.buy and hunt.select
        if (parsed.t === 'shop.buy') {
          this.emit('message', {
            data: JSON.stringify({
              t: 'estado',
              estado: { gold: 48500, items: { '101': 30 } }
            })
          });
        } else if (parsed.t === 'hunt.select') {
          this.emit('message', {
            data: JSON.stringify({
              t: 'estado',
              estado: { noCentro: false, huntSlug: parsed.slug }
            })
          });
        } else if (parsed.t === 'centro.curar') {
          this.emit('message', {
            data: JSON.stringify({
              t: 'estado',
              estado: { noCentro: true }
            })
          });
        }
      }
    }

    const fakeWindow: Record<string, unknown> = {
      location: { origin: 'https://pokeidle.io', host: 'pokeidle.io', href: 'https://pokeidle.io/app' },
      WebSocket: FakeWebSocket,
      addEventListener: (type: string, fn: (ev: unknown) => void) => {
        if (type === 'message') messageHandlers.push(fn);
      },
      postMessage: (data: Record<string, unknown>) => {
        if (data.__pokeidleBridge === 'from-page') {
          postedToPreload.push(data);
        }
      }
    };

    const runner = new Function('window', buildMainWorldWsBridgeScript());
    runner(fakeWindow);

    // Game opens WebSocket
    const WsCtor = fakeWindow.WebSocket as typeof FakeWebSocket;
    const ws = new WsCtor('wss://pokeidle.io');

    // Server sends welcome
    ws.emit('message', {
      data: JSON.stringify({
        t: 'welcome',
        hunts: [{ slug: 'bulbasaur', nome: 'Bulbasaur', nivel: 10 }],
        catalogoBolas: [{ id: 1, nome: 'Poke Ball', priceGold: 5, compravel: true }],
        itensNossos: [{ id: 101, name: 'Small Potion', category: 'heal', npcPrice: 50 }],
        estado: { cheio: true, level: 12, gold: 50000, noCentro: true, items: { '101': 0 } }
      })
    });

    expect(postedToPreload.some((m) => m.type === 'welcome')).toBe(true);

    const exec = async (action: Record<string, unknown>) => {
      const reqId = `req-${Math.random()}`;
      for (const h of messageHandlers) {
        h({
          source: fakeWindow,
          origin: 'https://pokeidle.io',
          data: { __pokeidleBridge: 'to-page', type: 'exec', requestId: reqId, action }
        });
      }
      await new Promise((r) => setTimeout(r, 20));
      return postedToPreload.find((m) => m.type === 'exec-result' && m.requestId === reqId)
        ?.result as Record<string, unknown>;
    };

    const healRes = await exec({ type: 'HEAL_TEAM' });
    expect(healRes?.ok).toBe(true);

    const buyRes = await exec({ type: 'SHOP_BUY', kind: 'item', id: 101, qty: 30 });
    expect(buyRes?.ok).toBe(true);
    expect(buyRes?.confirmed).toBe(true);
    expect(buyRes?.goldBefore).toBe(50000);
    expect(buyRes?.goldAfter).toBe(48500);
    expect(buyRes?.qtyAfter).toBe(30);

    const huntRes = await exec({ type: 'HUNT_SELECT', slug: 'bulbasaur' });
    expect(huntRes?.ok).toBe(true);
    expect(huntRes?.confirmed).toBe(true);

    expect(sentPayloads).toEqual([
      { t: 'centro.curar' },
      { t: 'shop.buy', kind: 'item', id: 101, qty: 30 },
      { t: 'hunt.select', slug: 'bulbasaur' }
    ]);
  });
});
