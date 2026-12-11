import { ipcRenderer } from 'electron';
import { parsePokemonModalText } from '../core/parser/pokemon-parser';
import { parseGameHudText } from '../core/parser/telemetry-parser';

let lastPokemonSignature = '';
let lastTelemetrySignature = '';
let scanTimer: ReturnType<typeof setTimeout> | null = null;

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
        // Skip password inputs or sensitive elements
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

  // Fallback: inspect visible fixed overlays with high z-index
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
    const raw = (document.body.innerText || '').slice(0, 20_000);
    if (!raw) return;
    const telemetry = parseGameHudText(raw);
    const sig = JSON.stringify({
      lvl: telemetry.trainerLevel,
      hunt: telemetry.huntName,
      xp: telemetry.xpPerHour,
      gold: telemetry.goldPerHour,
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
