import { ipcRenderer, webFrame } from 'electron';
import {
  buildServerCatalogIndex,
  extractTelemetryFromWsState,
  isInvalidHuntLabel,
  mapServerItemToNpcId,
  RawServerEstado,
  RawWelcomePayload,
  resolveHuntSlug,
  ServerCatalogIndex,
  stripHuntLabelSuffix
} from '../core/automation/protocol-mapper';
import type { RecoveryStep } from '../core/automation/recovery-machine';
import { parsePokemonModalText } from '../core/parser/pokemon-parser';
import { parseCompactNumber, parseGameHudText } from '../core/parser/telemetry-parser';
import type { AccountTelemetry, InventorySnapshot } from '../core/types';
import { buildMainWorldWsBridgeScript } from './ws-bridge-script';

let lastPokemonSignature = '';
let lastTelemetrySignature = '';
let scanTimer: ReturnType<typeof setTimeout> | null = null;
let isExecutingRecovery = false;

let wsConnected = false;
let serverCatalog: ServerCatalogIndex = buildServerCatalogIndex(null);
let latestWsState: RawServerEstado | null = null;

interface BridgeExecResult {
  ok: boolean;
  mode?: string;
  confirmed?: boolean;
  alreadyThere?: boolean;
  timedOut?: boolean;
  goldBefore?: number | null;
  goldAfter?: number | null;
  qtyBefore?: number | null;
  qtyAfter?: number | null;
  slug?: string;
  error?: string;
}

const pendingBridgeCalls = new Map<string, (res: BridgeExecResult) => void>();

const WS_ACTION_DELAY_MS = 1350;
const DOM_ACTION_DELAY_MS = 1500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logAuto(level: 'info' | 'action' | 'warn' | 'error', message: string): void {
  ipcRenderer.send('game:automation-log', { level, message });
}

function injectMainWorldWsBridge(): void {
  try {
    void webFrame.executeJavaScript(buildMainWorldWsBridgeScript());
  } catch {
    // ignore if frame not ready yet
  }
}

// Inject immediately at document_start BEFORE app.js runs `new WebSocket(...)`
injectMainWorldWsBridge();

function sendWsBridgeExec(action: Record<string, unknown>, timeoutMs = 4000): Promise<BridgeExecResult> {
  return new Promise((resolve) => {
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const timer = setTimeout(() => {
      pendingBridgeCalls.delete(requestId);
      resolve({ ok: false, error: 'bridge_timeout' });
    }, timeoutMs);

    pendingBridgeCalls.set(requestId, (result) => {
      clearTimeout(timer);
      resolve(result);
    });

    window.postMessage(
      {
        __pokeidleBridge: 'to-page',
        type: 'exec',
        requestId,
        action
      },
      window.location.origin
    );
  });
}

function emitMergedTelemetry(): void {
  const domData = readExactDomTelemetry();
  const wsData = latestWsState ? extractTelemetryFromWsState(latestWsState, serverCatalog) : {};

  // WS data is authoritative for gold, level, inventory, huntSlug, huntName, inPokemonCenter, seasonalType;
  // DOM fills in XP/h, Gold/h, disconnected overlay, and acts as backup when WS isn't open yet.
  const merged: Partial<AccountTelemetry> = {
    ...domData,
    ...wsData,
    inventory: {
      ...(domData.inventory ?? {}),
      ...(wsData.inventory ?? {})
    },
    disconnected: domData.disconnected ?? wsData.disconnected ?? false,
    updatedAt: Date.now()
  };

  if (Object.keys(merged.inventory ?? {}).length === 0) {
    delete merged.inventory;
  }

  const sig = JSON.stringify({
    lvl: merged.trainerLevel ?? null,
    gold: merged.currentGold ?? null,
    inv: merged.inventory ?? null,
    hunt: merged.huntName ?? null,
    slug: merged.huntSlug ?? null,
    xp: merged.xpPerHour ?? null,
    goldH: merged.goldPerHour ?? null,
    day: merged.seasonalType ?? null,
    center: merged.inPokemonCenter ?? false,
    special: merged.inSpecialArea ?? false,
    activePk: merged.activePokemon
      ? `${merged.activePokemon.species}:${merged.activePokemon.level}:${merged.activePokemon.types.join(',')}`
      : null,
    dc: merged.disconnected ?? false,
    live: merged.liveBonuses
      ? {
          tw: merged.liveBonuses.twitch
            ? [
                merged.liveBonuses.twitch.linked,
                merged.liveBonuses.twitch.login,
                merged.liveBonuses.twitch.bonusExpiresAt,
                merged.liveBonuses.twitch.officials.map((o) => `${o.handle}:${o.isLive ? 1 : 0}:${o.viewers}`)
              ]
            : null,
          kk: merged.liveBonuses.kick
            ? [
                merged.liveBonuses.kick.linked,
                merged.liveBonuses.kick.login,
                merged.liveBonuses.kick.bonusExpiresAt,
                merged.liveBonuses.kick.officials.map((o) => `${o.handle}:${o.isLive ? 1 : 0}:${o.viewers}`)
              ]
            : null
        }
      : null
  });

  if (sig !== lastTelemetrySignature) {
    lastTelemetrySignature = sig;
    ipcRenderer.send('game:telemetry', merged);
  }
}

// Listen to messages from our Main-World WebSocket Bridge
window.addEventListener('message', (ev) => {
  if (ev.source !== window || ev.origin !== window.location.origin) return;
  const msg = ev.data;
  if (!msg || msg.__pokeidleBridge !== 'from-page') return;

  if (msg.type === 'ws-status') {
    const nextConnected = Boolean(msg.connected);
    if (nextConnected !== wsConnected) {
      wsConnected = nextConnected;
      ipcRenderer.send('game:ws-status', { connected: wsConnected });
    }
    return;
  }

  if (msg.type === 'welcome') {
    wsConnected = true;
    ipcRenderer.send('game:ws-status', { connected: true });
    if (msg.catalog) {
      serverCatalog = buildServerCatalogIndex(msg.catalog as RawWelcomePayload);
      if (serverCatalog.hunts.length > 0) {
        ipcRenderer.send('game:hunts-catalog', { hunts: serverCatalog.hunts });
      }
    }
    if (msg.estado) {
      latestWsState = msg.estado as RawServerEstado;
    }
    emitMergedTelemetry();
    return;
  }

  if (msg.type === 'estado' && msg.estado) {
    if (!wsConnected) {
      wsConnected = true;
      ipcRenderer.send('game:ws-status', { connected: true });
    }
    latestWsState = msg.estado as RawServerEstado;
    emitMergedTelemetry();
    return;
  }

  if (msg.type === 'exec-result' && msg.requestId) {
    const resolver = pendingBridgeCalls.get(String(msg.requestId));
    if (resolver) {
      pendingBridgeCalls.delete(String(msg.requestId));
      resolver((msg.result ?? { ok: false, error: 'empty_result' }) as BridgeExecResult);
    }
  }
});

/**
 * Exact DOM reader using real PokeIdle IDs (#tr-level, #tr-gold, #hud-hunt,
 * #eco-onde, #centro-curar, #auto-*-opts .auto-chip) so it NEVER misreads
 * "Voltar à hunt ao morrer/reset".
 */
function readExactDomTelemetry(): Partial<AccountTelemetry> {
  if (!document.body) return {};
  const out: Partial<AccountTelemetry> = {};

  try {
    const rawBody = (document.body.innerText || '').slice(0, 24_000);
    const fallbackParsed = parseGameHudText(rawBody);
    out.disconnected = fallbackParsed.disconnected ?? false;
    if (fallbackParsed.xpPerHour !== undefined) out.xpPerHour = fallbackParsed.xpPerHour;
    if (fallbackParsed.goldPerHour !== undefined) out.goldPerHour = fallbackParsed.goldPerHour;
    if (fallbackParsed.killsPerHour !== undefined) out.killsPerHour = fallbackParsed.killsPerHour;
    if (fallbackParsed.seasonalType !== undefined) {
      out.seasonalType = fallbackParsed.seasonalType;
      out.seasonalDayName = fallbackParsed.seasonalDayName;
    }

    const lvlEl = document.getElementById('tr-level');
    if (lvlEl?.textContent) {
      const lvl = parseCompactNumber(lvlEl.textContent);
      if (lvl !== null && lvl >= 1) out.trainerLevel = lvl;
    } else if (fallbackParsed.trainerLevel !== undefined) {
      out.trainerLevel = fallbackParsed.trainerLevel;
    }

    const goldEl = document.getElementById('tr-gold');
    if (goldEl?.textContent) {
      const gold = parseCompactNumber(goldEl.textContent);
      if (gold !== null && gold >= 0) out.currentGold = gold;
    } else if (fallbackParsed.currentGold !== undefined) {
      out.currentGold = fallbackParsed.currentGold;
    }

    // Center detection from real buttons (#centro-curar / #eco-curar)
    const centroCurar = document.getElementById('centro-curar');
    const ecoCurar = document.getElementById('eco-curar');
    const curarVisible =
      (centroCurar && !centroCurar.classList.contains('hidden')) ||
      (ecoCurar && !ecoCurar.classList.contains('hidden'));

    const hudHuntEl = document.getElementById('hud-hunt') || document.getElementById('eco-onde');
    const sceneLabel = (hudHuntEl?.textContent || '').trim();

    if (curarVisible || /Centro\s*(de\s*Cerulean|Pok[ée]mon)/i.test(sceneLabel)) {
      out.inPokemonCenter = true;
      out.huntName = null;
      out.huntSlug = null;
    } else {
      out.inPokemonCenter = false;
      if (sceneLabel && !isInvalidHuntLabel(sceneLabel)) {
        const cleanName = stripHuntLabelSuffix(sceneLabel);
        if (!isInvalidHuntLabel(cleanName)) {
          out.huntName = cleanName;
          const matched = resolveHuntSlug(cleanName, serverCatalog.hunts);
          if (matched) {
            out.huntSlug = matched.slug;
            out.huntName = matched.nome;
            out.huntLevel = matched.nivel;
          }
        }
      }
    }

    // Read real item/ball counts from #auto-*-opts .auto-chip
    const inv: InventorySnapshot = {};
    let hasInv = false;
    const chipGroups: Array<[string, 'ball' | 'item', 'heal' | 'revive' | undefined]> = [
      ['auto-ball-opts', 'ball', undefined],
      ['auto-potion-opts', 'item', 'heal'],
      ['auto-revive-opts', 'item', 'revive']
    ];
    for (const [hostId, kind, category] of chipGroups) {
      const host = document.getElementById(hostId);
      if (!host) continue;
      const chips = host.querySelectorAll<HTMLElement>('.auto-chip');
      for (const chip of chips) {
        const title = chip.getAttribute('title') || '';
        const namePart = title.split(/[—–-]/)[0].trim();
        const qtyText = chip.querySelector('.q')?.textContent || '';
        const qty = parseCompactNumber(qtyText);
        const npcId = mapServerItemToNpcId({ kind, category, name: namePart });
        if (npcId && qty !== null && qty >= 0) {
          inv[npcId] = qty;
          hasInv = true;
        }
      }
    }
    if (hasInv) {
      out.inventory = inv;
    }
  } catch {
    // ignore transient DOM errors
  }

  return out;
}

function findClickableByText(patterns: RegExp[], scope: ParentNode = document): HTMLElement | null {
  const candidates = scope.querySelectorAll<HTMLElement>(
    'button, [role="button"], a, [class*="btn"], [class*="tab"], [class*="item"], li'
  );
  for (const el of candidates) {
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue;
    if ((el as HTMLButtonElement).disabled) continue;
    const text = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
    if (!text || text.length > 90) continue;
    if (patterns.some((p) => p.test(text))) {
      return el;
    }
  }
  return null;
}

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  if (proto?.set) {
    proto.set.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function runHealStep(): Promise<boolean> {
  if (wsConnected) {
    const res = await sendWsBridgeExec({ type: 'HEAL_TEAM' });
    if (res.ok) {
      logAuto('action', '[Script WS] Equipe curada na Enfermeira Joy.');
      await sleep(WS_ACTION_DELAY_MS);
      return true;
    }
    logAuto('warn', `[Script WS] Falha ao curar (${res.error ?? 'desconhecido'}), tentando botão...`);
  }

  const exactBtn =
    (document.getElementById('centro-curar') as HTMLElement | null) ||
    (document.getElementById('eco-curar') as HTMLElement | null);
  const btn =
    (exactBtn && !exactBtn.classList.contains('hidden') ? exactBtn : null) ||
    findClickableByText([/Curar\s*equipe/i, /Enfermeira\s*Joy/i, /^Curar$/i]);

  if (!btn) {
    logAuto('warn', 'Botão de cura não localizado na tela atual.');
    return false;
  }
  btn.click();
  logAuto('action', '[DOM] Equipe curada na Enfermeira Joy.');
  await sleep(DOM_ACTION_DELAY_MS);
  return true;
}

async function runBuyStep(step: Extract<RecoveryStep, { type: 'BUY_ITEM' }>): Promise<number> {
  const { order } = step;

  // Primary path: direct WebSocket script command { t: 'shop.buy', kind, id, qty }
  const catalogEntry = serverCatalog.byNpcItemId[order.itemId];
  if (wsConnected && catalogEntry) {
    const res = await sendWsBridgeExec({
      type: 'SHOP_BUY',
      kind: catalogEntry.kind,
      id: catalogEntry.serverId,
      qty: order.quantity
    });

    if (res.ok) {
      const actualSpent =
        typeof res.goldBefore === 'number' &&
        typeof res.goldAfter === 'number' &&
        res.goldBefore >= res.goldAfter
          ? res.goldBefore - res.goldAfter
          : order.totalCost;
      const stockSuffix =
        typeof res.qtyBefore === 'number' && typeof res.qtyAfter === 'number'
          ? ` (estoque ${res.qtyBefore} → ${res.qtyAfter})`
          : '';
      logAuto(
        'action',
        `[Script WS] Comprado: ${order.quantity}× ${order.name} (-${actualSpent.toLocaleString('pt-BR')} Coins)${stockSuffix}.`
      );
      await sleep(WS_ACTION_DELAY_MS);
      return actualSpent;
    }

    logAuto(
      'error',
      `[Script WS] Servidor recusou compra de ${order.quantity}× ${order.name}: ${res.error ?? 'erro desconhecido'}.`
    );
    await sleep(WS_ACTION_DELAY_MS);
    return 0;
  }

  // Fallback path: real PokeIdle Market DOM selectors (.mk-cat / .mk-card / .mk-pal-comprar)
  logAuto(
    'info',
    `[DOM fallback] Comprando ${order.quantity}× ${order.name} (WS ${wsConnected ? 'sem catálogo' : 'desconectado'} — recarregue a aba para modo Script WS).`
  );

  const marketBtn = findClickableByText([/^Market$/i, /Mercado\s*NPC/i]);
  if (marketBtn) {
    marketBtn.click();
    await sleep(DOM_ACTION_DELAY_MS);
  }

  const buyTab = findClickableByText([/^Comprar$/i]);
  if (buyTab) {
    buyTab.click();
    await sleep(700);
  }

  const catRegex =
    order.category === 'potion'
      ? /Po[çc][õo]es|Potions/i
      : order.category === 'revive'
        ? /Revives?/i
        : /Pok[ée]?bolas|Pok[ée]?\s*Balls/i;
  const catBtn =
    Array.from(document.querySelectorAll<HTMLElement>('.mk-cat')).find((el) =>
      catRegex.test(el.innerText || '')
    ) ?? findClickableByText([catRegex]);
  if (catBtn) {
    catBtn.click();
    await sleep(800);
  }

  const escapedName = order.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const nameRegex = new RegExp(`\\b${escapedName}\\b`, 'i');
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.mk-card'));
  const targetCard = cards.find((card) => {
    const title = card.querySelector('.mk-nome')?.textContent || card.innerText || '';
    return nameRegex.test(title);
  });

  if (!targetCard) {
    logAuto('warn', `[DOM] Card "${order.name}" não localizado no Market NPC.`);
    return 0;
  }

  const qtyInput = targetCard.querySelector<HTMLInputElement>('input');
  if (qtyInput) {
    setNativeInputValue(qtyInput, String(order.quantity));
    await sleep(400);
  }

  const buyBtn =
    targetCard.querySelector<HTMLButtonElement>('.mk-pal-comprar, .mk-acao') ??
    (findClickableByText([/Comprar/i], targetCard) as HTMLButtonElement | null);
  if (!buyBtn || buyBtn.disabled) {
    logAuto('warn', `[DOM] Botão Comprar indisponível para ${order.name}.`);
    return 0;
  }

  buyBtn.click();
  logAuto(
    'action',
    `[DOM] Compra enviada: ${order.quantity}× ${order.name} (~${order.totalCost.toLocaleString('pt-BR')} Coins).`
  );
  await sleep(DOM_ACTION_DELAY_MS);
  return order.totalCost;
}

async function runReturnToHuntStep(
  step: Extract<RecoveryStep, { type: 'RETURN_TO_HUNT' }>
): Promise<boolean> {
  if (isInvalidHuntLabel(step.huntName) && !step.huntSlug) {
    logAuto('warn', `Hunt inválida ignorada: "${step.huntName}".`);
    return false;
  }

  // Primary path: resolve exact server slug and send { t: 'hunt.select', slug }
  const resolved =
    (step.huntSlug ? serverCatalog.huntsBySlug[step.huntSlug] : null) ??
    resolveHuntSlug(step.huntName, serverCatalog.hunts);
  const targetSlug = step.huntSlug || resolved?.slug || null;
  const displayName = resolved?.nome || step.huntName;

  if (wsConnected && targetSlug) {
    const res = await sendWsBridgeExec({ type: 'HUNT_SELECT', slug: targetSlug });
    if (res.ok) {
      logAuto(
        'action',
        res.alreadyThere
          ? `[Script WS] Já está na hunt ${displayName} (${targetSlug}).`
          : `[Script WS] Retornou para a hunt ${displayName} (${targetSlug}).`
      );
      await sleep(WS_ACTION_DELAY_MS);
      return true;
    }
    logAuto(
      'error',
      `[Script WS] Falha ao entrar na hunt ${displayName} (${targetSlug}): ${res.error ?? 'erro desconhecido'}.`
    );
    return false;
  }

  // Fallback path: DOM Map modal
  const closeBtn = findClickableByText([/^×$/, /^Fechar$/i]);
  if (closeBtn) {
    closeBtn.click();
    await sleep(600);
  }

  const mapBtn = findClickableByText([/^Mapa$/i]);
  if (!mapBtn) {
    logAuto('warn', '[DOM] Botão Mapa não encontrado para retornar à hunt.');
    return false;
  }
  mapBtn.click();
  await sleep(DOM_ACTION_DELAY_MS);

  const listToggle = findClickableByText([/^Lista$/i]);
  if (listToggle) {
    listToggle.click();
    await sleep(800);
  }

  const searchInput = document.querySelector<HTMLInputElement>(
    'input[type="search"], input[placeholder*="Buscar" i], input[placeholder*="Procurar" i], input[placeholder*="área" i]'
  );
  if (searchInput) {
    setNativeInputValue(searchInput, displayName);
    await sleep(900);
  }

  const escaped = displayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const huntTarget = findClickableByText([new RegExp(escaped, 'i')]);
  if (!huntTarget) {
    logAuto('warn', `[DOM] Hunt "${displayName}" não localizada no Mapa.`);
    return false;
  }

  huntTarget.click();
  await sleep(900);

  const confirmHuntBtn = findClickableByText([/Ca[çc]ar\s*aqui/i]);
  if (confirmHuntBtn) {
    confirmHuntBtn.click();
    await sleep(800);
  }

  logAuto('action', `[DOM] Retornando para a hunt "${displayName}".`);
  return true;
}

async function executeRecoverySteps(steps: RecoveryStep[]): Promise<void> {
  if (isExecutingRecovery) return;
  isExecutingRecovery = true;
  let spentGold = 0;

  try {
    for (const step of steps) {
      if (step.type === 'HEAL_TEAM') {
        await runHealStep();
      } else if (step.type === 'BUY_ITEM') {
        spentGold += await runBuyStep(step);
      } else if (step.type === 'RETURN_TO_HUNT') {
        await runReturnToHuntStep(step);
      }
    }
    ipcRenderer.send('game:automation-done', { ok: true, spentGold });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido na automação';
    logAuto('error', msg);
    ipcRenderer.send('game:automation-done', { ok: false, spentGold });
  } finally {
    isExecutingRecovery = false;
  }
}

function collectCandidateModalTexts(): string[] {
  const selectors = [
    '[role="dialog"]',
    '.modal',
    '[class*="modal"]',
    '[class*="dialog"]',
    '[class*="sheet"]',
    '[class*="drawer"]',
    '[class*="popup"]',
    '[class*="card"]'
  ];

  const seen = new Set<Element>();
  const texts: string[] = [];

  try {
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const el of nodes) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (!(el instanceof HTMLElement)) continue;
        if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue;
        if (el.querySelector('input[type="password"]')) continue;
        const txt = (el.innerText || '').trim();
        if (txt.length >= 20 && txt.length <= 12_000) {
          texts.push(txt);
        }
      }
    }
  } catch {
    // ignore DOM query errors during SPA transitions
  }

  if (texts.length === 0 && document.body) {
    try {
      const children = Array.from(document.body.children);
      for (const child of children) {
        if (!(child instanceof HTMLElement)) continue;
        if (child.querySelector('input[type="password"]')) continue;
        const style = getComputedStyle(child);
        const z = Number(style.zIndex);
        if (style.position === 'fixed' && Number.isFinite(z) && z >= 10) {
          const txt = (child.innerText || '').trim();
          if (txt.length >= 20 && txt.length <= 12_000) {
            texts.push(txt);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return texts;
}

function scanForPokemonModal(): void {
  const candidates = collectCandidateModalTexts();
  for (const txt of candidates) {
    const parsed = parsePokemonModalText(txt);
    if (!parsed) continue;

    const sig = `${parsed.species}|${parsed.level}|${parsed.potency}|${parsed.quality}|${parsed.ivTotal}|${parsed.isShiny}|${parsed.note ?? 'x'}|${parsed.zMove?.type ?? ''}:${parsed.zMove?.category ?? ''}`;
    if (sig !== lastPokemonSignature) {
      lastPokemonSignature = sig;
      ipcRenderer.send('game:pokemon-inspected', {
        sheet: parsed,
        rawPreview: txt.slice(0, 600)
      });
    }
    break;
  }
}

function schedulePokemonScan(delayMs = 350): void {
  if (scanTimer) clearTimeout(scanTimer);
  scanTimer = setTimeout(() => {
    scanTimer = null;
    scanForPokemonModal();
  }, delayMs);
}

window.addEventListener('DOMContentLoaded', () => {
  injectMainWorldWsBridge();
  if (!document.body) return;

  const observer = new MutationObserver(() => {
    schedulePokemonScan(500);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: false
  });

  document.addEventListener(
    'click',
    () => {
      schedulePokemonScan(250);
    },
    true
  );

  // Ask main-world bridge for current status in case welcome arrived early
  window.postMessage({ __pokeidleBridge: 'to-page', type: 'ping-state' }, window.location.origin);

  setInterval(emitMergedTelemetry, 2500);
  setTimeout(() => {
    emitMergedTelemetry();
    scanForPokemonModal();
  }, 1500);
});

ipcRenderer.on('game:execute-recovery-plan', (_event, steps: RecoveryStep[]) => {
  if (Array.isArray(steps) && steps.length > 0) {
    void executeRecoverySteps(steps);
  }
});

ipcRenderer.on('game:request-dom-snapshot', () => {
  const bodyText = document.body ? (document.body.innerText || '').slice(0, 1500) : '';
  const modalTexts = collectCandidateModalTexts().slice(0, 3).map((t) => t.slice(0, 500));
  ipcRenderer.send('game:dom-snapshot-reply', {
    url: window.location.href,
    wsConnected,
    catalogItemsMapped: Object.keys(serverCatalog.byNpcItemId).length,
    catalogHuntsCount: serverCatalog.hunts.length,
    wsGold: latestWsState?.gold ?? null,
    wsHuntSlug: latestWsState?.huntSlug ?? null,
    wsNoCentro: latestWsState?.noCentro ?? null,
    bodyPreview: bodyText,
    modalCount: modalTexts.length,
    modalPreviews: modalTexts
  });
});
