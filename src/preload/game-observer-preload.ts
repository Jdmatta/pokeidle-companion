import { ipcRenderer } from 'electron';
import type { RecoveryStep } from '../core/automation/recovery-machine';
import { parsePokemonModalText } from '../core/parser/pokemon-parser';
import { parseGameHudText } from '../core/parser/telemetry-parser';

let lastPokemonSignature = '';
let lastTelemetrySignature = '';
let scanTimer: ReturnType<typeof setTimeout> | null = null;
let isExecutingRecovery = false;

const ACTION_DELAY_MS = 1600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logAuto(level: 'info' | 'action' | 'warn' | 'error', message: string): void {
  ipcRenderer.send('game:automation-log', { level, message });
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
  const btn = findClickableByText([/Curar\s*equipe/i, /Enfermeira\s*Joy/i, /^Curar$/i]);
  if (!btn) {
    logAuto('warn', 'Botão de cura não localizado na tela atual do Centro Pokémon.');
    return false;
  }
  btn.click();
  logAuto('action', 'Equipe curada na Enfermeira Joy.');
  await sleep(ACTION_DELAY_MS);
  return true;
}

async function runBuyStep(step: Extract<RecoveryStep, { type: 'BUY_ITEM' }>): Promise<number> {
  const { order } = step;

  // Open Market if not open
  const marketBtn = findClickableByText([/^Market$/i, /Mercado\s*NPC/i]);
  if (marketBtn) {
    marketBtn.click();
    await sleep(ACTION_DELAY_MS);
  }

  // Ensure "Comprar" tab
  const buyTab = findClickableByText([/^Comprar$/i]);
  if (buyTab) {
    buyTab.click();
    await sleep(900);
  }

  // Click category tab (Poções / Revives / Pokebolas)
  const catRegex =
    order.category === 'potion'
      ? /Po[çc][õo]es/i
      : order.category === 'revive'
        ? /Revives?/i
        : /Pok[ée]?bolas/i;
  const catBtn = findClickableByText([catRegex]);
  if (catBtn) {
    catBtn.click();
    await sleep(900);
  }

  // Locate item card containing exact item name
  const nameRegex = new RegExp(`^${order.name.replace(/\s+/g, '\\s+')}$|\\b${order.name.replace(/\s+/g, '\\s+')}\\b`, 'i');
  const allBlocks = Array.from(document.querySelectorAll<HTMLElement>('div, section, article, li'));
  let targetCard: HTMLElement | null = null;
  for (const el of allBlocks) {
    if (el.offsetParent === null) continue;
    const txt = (el.innerText || '').trim();
    if (txt.length > 400) continue;
    if (nameRegex.test(txt) && el.querySelector('button')) {
      targetCard = el;
      break;
    }
  }

  if (!targetCard) {
    logAuto('warn', `Item "${order.name}" não localizado no Market NPC.`);
    return 0;
  }

  const qtyInput = targetCard.querySelector<HTMLInputElement>('input[type="number"], input[type="text"]');
  if (qtyInput) {
    setNativeInputValue(qtyInput, String(order.quantity));
    await sleep(500);
  }

  const buyBtn = findClickableByText([/^Comprar/i], targetCard);
  if (!buyBtn) {
    logAuto('warn', `Botão Comprar não encontrado no card de ${order.name}.`);
    return 0;
  }

  buyBtn.click();
  logAuto(
    'action',
    `Compra disparada: ${order.quantity}× ${order.name} (~${order.totalCost.toLocaleString('pt-BR')} Coins).`
  );
  await sleep(ACTION_DELAY_MS);
  return order.totalCost;
}

async function runReturnToHuntStep(huntName: string): Promise<boolean> {
  // Close any open modal before opening Map
  const closeBtn = findClickableByText([/^×$/, /^Fechar$/i]);
  if (closeBtn) {
    closeBtn.click();
    await sleep(700);
  }

  const mapBtn = findClickableByText([/^Mapa$/i]);
  if (!mapBtn) {
    logAuto('warn', 'Botão Mapa não encontrado para retornar à hunt.');
    return false;
  }
  mapBtn.click();
  await sleep(ACTION_DELAY_MS);

  // Prefer Lista mode if available for exact hunt text selection
  const listToggle = findClickableByText([/^Lista$/i]);
  if (listToggle) {
    listToggle.click();
    await sleep(800);
  }

  const searchInput = document.querySelector<HTMLInputElement>(
    'input[type="search"], input[placeholder*="Buscar" i], input[placeholder*="Procurar" i], input[placeholder*="área" i]'
  );
  if (searchInput) {
    setNativeInputValue(searchInput, huntName);
    await sleep(900);
  }

  const escaped = huntName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const huntTarget = findClickableByText([new RegExp(escaped, 'i')]);
  if (!huntTarget) {
    logAuto('warn', `Hunt "${huntName}" não localizada no Mapa.`);
    return false;
  }

  huntTarget.click();
  await sleep(900);

  // Mobile/list view confirmation button if present
  const confirmHuntBtn = findClickableByText([/Ca[çc]ar\s*aqui/i]);
  if (confirmHuntBtn) {
    confirmHuntBtn.click();
    await sleep(900);
  }

  logAuto('action', `Retornando para a hunt "${huntName}".`);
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
        await runReturnToHuntStep(step.huntName);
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

function scanTelemetry(): void {
  if (!document.body) return;
  try {
    const raw = (document.body.innerText || '').slice(0, 24_000);
    if (!raw) return;
    const telemetry = parseGameHudText(raw);
    const sig = JSON.stringify({
      lvl: telemetry.trainerLevel,
      gold: telemetry.currentGold,
      inv: telemetry.inventory,
      hunt: telemetry.huntName,
      xp: telemetry.xpPerHour,
      goldH: telemetry.goldPerHour,
      day: telemetry.seasonalType,
      center: telemetry.inPokemonCenter,
      dc: telemetry.disconnected
    });
    if (sig !== lastTelemetrySignature) {
      lastTelemetrySignature = sig;
      ipcRenderer.send('game:telemetry', telemetry);
    }
  } catch {
    // ignore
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

  setInterval(scanTelemetry, 2500);
  setTimeout(() => {
    scanTelemetry();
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
    bodyPreview: bodyText,
    modalCount: modalTexts.length,
    modalPreviews: modalTexts
  });
});
