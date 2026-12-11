import fs from 'node:fs';
import path from 'node:path';
import { isInvalidHuntLabel } from '../core/automation/protocol-mapper';
import { createDefaultAutomationConfig, NPC_CATALOG_MAP } from '../core/automation/restock-planner';
import {
  DEFAULT_AI_MODELS,
  DEFAULT_OLLAMA_URL,
  isAllowedOllamaUrl
} from '../core/coach/agent-engine';
import {
  AccountAutomationConfig,
  AccountConfig,
  AppSettings,
  CoachAiConfig,
  CoachAiProvider,
  LiveChannelPreference,
  LiveViewerSettings,
  MAX_ACCOUNTS,
  PersistedConfig,
  RestockItemRule
} from '../core/types';
import { NOVATO_SHIELD_DEFAULT_MEDIAN } from '../core/wiki/types';

export { MAX_ACCOUNTS };

const VALID_AI_PROVIDERS = new Set<CoachAiProvider>(['local', 'gemini', 'openai', 'ollama']);

function sanitizeLiveViewer(raw: unknown): LiveViewerSettings {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<LiveViewerSettings>;
  return {
    compactMode: typeof obj.compactMode === 'boolean' ? obj.compactMode : true,
    muted: typeof obj.muted === 'boolean' ? obj.muted : true
  };
}

function sanitizeLiveChannelPrefs(raw: unknown): Record<string, LiveChannelPreference> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, LiveChannelPreference> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>).slice(0, 120)) {
    if (!/^(twitch|kick):[a-zA-Z0-9_-]{1,64}$/.test(key) || !val || typeof val !== 'object') continue;
    const v = val as Partial<LiveChannelPreference>;
    const pts =
      typeof v.points === 'number' && Number.isFinite(v.points) && v.points >= 0
        ? Math.min(100_000_000, Math.floor(v.points))
        : 0;
    out[key] = {
      favorite: Boolean(v.favorite),
      points: pts
    };
  }
  return out;
}

function sanitizeAiConfig(raw: unknown, hasSecret: boolean): CoachAiConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<CoachAiConfig>;
  const provider: CoachAiProvider =
    typeof obj.provider === 'string' && VALID_AI_PROVIDERS.has(obj.provider as CoachAiProvider)
      ? (obj.provider as CoachAiProvider)
      : 'local';
  const model =
    typeof obj.model === 'string' && obj.model.trim()
      ? obj.model.trim().slice(0, 80)
      : DEFAULT_AI_MODELS[provider];
  const ollamaUrl =
    typeof obj.ollamaUrl === 'string' && isAllowedOllamaUrl(obj.ollamaUrl)
      ? obj.ollamaUrl.trim()
      : DEFAULT_OLLAMA_URL;

  return {
    provider,
    model,
    ollamaUrl,
    hasApiKey: hasSecret,
    webResearchEnabled: typeof obj.webResearchEnabled === 'boolean' ? obj.webResearchEnabled : true
  };
}

function sanitizeAutomation(raw: unknown): AccountAutomationConfig {
  const def = createDefaultAutomationConfig();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<AccountAutomationConfig>;

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const byId = new Map<string, RestockItemRule>();
  for (const r of rawItems) {
    if (r && typeof r.itemId === 'string' && r.itemId in NPC_CATALOG_MAP) {
      const minStock =
        typeof r.minStock === 'number' && Number.isFinite(r.minStock) && r.minStock >= 0
          ? Math.min(9999, Math.floor(r.minStock))
          : 0;
      const targetStock =
        typeof r.targetStock === 'number' && Number.isFinite(r.targetStock) && r.targetStock >= minStock
          ? Math.min(9999, Math.floor(r.targetStock))
          : minStock;
      byId.set(r.itemId, {
        itemId: r.itemId,
        enabled: Boolean(r.enabled),
        minStock,
        targetStock
      });
    }
  }

  const mergedItems = def.items.map((fallbackItem) => byId.get(fallbackItem.itemId) ?? fallbackItem);

  return {
    autoRecoverEnabled: Boolean(obj.autoRecoverEnabled),
    autoBuyEnabled: Boolean(obj.autoBuyEnabled),
    pinnedHuntName:
      typeof obj.pinnedHuntName === 'string' && !isInvalidHuntLabel(obj.pinnedHuntName)
        ? obj.pinnedHuntName.trim().slice(0, 80)
        : '',
    maxGoldToSpend:
      typeof obj.maxGoldToSpend === 'number' && Number.isFinite(obj.maxGoldToSpend) && obj.maxGoldToSpend >= 0
        ? Math.floor(obj.maxGoldToSpend)
        : def.maxGoldToSpend,
    minGoldToKeep:
      typeof obj.minGoldToKeep === 'number' && Number.isFinite(obj.minGoldToKeep) && obj.minGoldToKeep >= 0
        ? Math.floor(obj.minGoldToKeep)
        : def.minGoldToKeep,
    maxDeathsIn5Min:
      typeof obj.maxDeathsIn5Min === 'number' && Number.isFinite(obj.maxDeathsIn5Min) && obj.maxDeathsIn5Min >= 1
        ? Math.min(20, Math.floor(obj.maxDeathsIn5Min))
        : def.maxDeathsIn5Min,
    items: mergedItems
  };
}

export function createDefaultConfig(): PersistedConfig {
  return {
    accounts: [
      {
        id: 'acc-1',
        name: 'Conta 1 (Main)',
        manualLevel: 10,
        hasVip: true,
        activePokemonTypes: ['FIRE'],
        automation: createDefaultAutomationConfig()
      }
    ],
    settings: {
      pokeidleUrl: process.env.POKEIDLE_URL || 'https://pokeidle.io',
      theme: 'dark',
      minimizeToTray: true,
      alertNotifications: true,
      autoUpdateEnabled: true,
      autoRestartOnUpdate: true,
      novatoMedianLevel: NOVATO_SHIELD_DEFAULT_MEDIAN,
      ai: {
        provider: 'local',
        model: DEFAULT_AI_MODELS.local,
        ollamaUrl: DEFAULT_OLLAMA_URL,
        hasApiKey: false,
        webResearchEnabled: true
      },
      liveViewer: {
        compactMode: true,
        muted: true
      }
    }
  };
}

function sanitizeConfig(raw: unknown): PersistedConfig {
  const fallback = createDefaultConfig();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<PersistedConfig>;

  const rawAccounts = Array.isArray(obj.accounts) ? obj.accounts : [];
  const validAccounts: AccountConfig[] = rawAccounts
    .filter((a): a is AccountConfig => Boolean(a && typeof a.id === 'string' && typeof a.name === 'string'))
    .slice(0, MAX_ACCOUNTS)
    .map((a, idx) => ({
      id: a.id || `acc-${idx + 1}`,
      name: a.name.trim() || `Conta ${idx + 1}`,
      manualLevel:
        typeof a.manualLevel === 'number' && Number.isFinite(a.manualLevel) && a.manualLevel >= 1
          ? Math.floor(a.manualLevel)
          : 10,
      hasVip: Boolean(a.hasVip),
      activePokemonTypes: Array.isArray(a.activePokemonTypes) ? a.activePokemonTypes.slice(0, 2) : ['NORMAL'],
      automation: sanitizeAutomation((a as Partial<AccountConfig>).automation),
      liveChannelPrefs: sanitizeLiveChannelPrefs((a as Partial<AccountConfig>).liveChannelPrefs)
    }));

  const accounts = validAccounts.length > 0 ? validAccounts : fallback.accounts;
  const s = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Partial<AppSettings>;
  const aiSecretEnc =
    typeof obj.aiSecretEnc === 'string' && obj.aiSecretEnc.trim() ? obj.aiSecretEnc.trim() : undefined;

  return {
    accounts,
    settings: {
      pokeidleUrl:
        typeof s.pokeidleUrl === 'string' && s.pokeidleUrl.startsWith('http')
          ? s.pokeidleUrl
          : fallback.settings.pokeidleUrl,
      theme: s.theme === 'light' ? 'light' : 'dark',
      minimizeToTray: typeof s.minimizeToTray === 'boolean' ? s.minimizeToTray : fallback.settings.minimizeToTray,
      alertNotifications:
        typeof s.alertNotifications === 'boolean' ? s.alertNotifications : fallback.settings.alertNotifications,
      autoUpdateEnabled:
        typeof s.autoUpdateEnabled === 'boolean' ? s.autoUpdateEnabled : fallback.settings.autoUpdateEnabled,
      autoRestartOnUpdate:
        typeof s.autoRestartOnUpdate === 'boolean' ? s.autoRestartOnUpdate : fallback.settings.autoRestartOnUpdate,
      novatoMedianLevel:
        typeof s.novatoMedianLevel === 'number' && Number.isFinite(s.novatoMedianLevel) && s.novatoMedianLevel > 0
          ? Math.floor(s.novatoMedianLevel)
          : fallback.settings.novatoMedianLevel,
      ai: sanitizeAiConfig(s.ai, Boolean(aiSecretEnc)),
      liveViewer: sanitizeLiveViewer(s.liveViewer)
    },
    ...(aiSecretEnc ? { aiSecretEnc } : {})
  };
}

export function createStore(filePath: string) {
  let current: PersistedConfig = createDefaultConfig();

  function save(config: PersistedConfig): void {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(config, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
    current = config;
  }

  function load(): PersistedConfig {
    if (!fs.existsSync(filePath)) {
      const def = createDefaultConfig();
      save(def);
      return def;
    }

    try {
      const rawText = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(rawText);
      const sanitized = sanitizeConfig(parsed);
      current = sanitized;
      return sanitized;
    } catch {
      try {
        fs.copyFileSync(filePath, `${filePath}.corrupt.bak`);
      } catch {
        // ignore backup error
      }
      const def = createDefaultConfig();
      save(def);
      return def;
    }
  }

  function getConfig(): PersistedConfig {
    return current;
  }

  function addAccount(name?: string): AccountConfig {
    if (current.accounts.length >= MAX_ACCOUNTS) {
      throw new Error(
        `Limite máximo de ${MAX_ACCOUNTS} contas atingido (regra de grupo de vínculo da Wiki do PokeIdle).`
      );
    }

    const usedIds = new Set(current.accounts.map((a) => a.id));
    let n = current.accounts.length + 1;
    while (usedIds.has(`acc-${n}`)) n += 1;

    const account: AccountConfig = {
      id: `acc-${n}`,
      name: (name && name.trim()) || `Conta ${n}`,
      manualLevel: 1,
      hasVip: false,
      activePokemonTypes: ['NORMAL'],
      automation: createDefaultAutomationConfig()
    };

    save({
      ...current,
      accounts: [...current.accounts, account]
    });
    return account;
  }

  function removeAccount(id: string): PersistedConfig {
    if (current.accounts.length <= 1) {
      throw new Error('Não é possível remover a última conta.');
    }
    const next = current.accounts.filter((a) => a.id !== id);
    if (next.length === current.accounts.length) {
      return current;
    }
    save({
      ...current,
      accounts: next
    });
    return current;
  }

  function updateAccount(id: string, patch: Partial<AccountConfig>): AccountConfig {
    let updated: AccountConfig | null = null;
    const nextAccounts = current.accounts.map((acc) => {
      if (acc.id !== id) return acc;
      updated = {
        ...acc,
        ...patch,
        id: acc.id,
        automation: patch.automation ? sanitizeAutomation(patch.automation) : acc.automation,
        liveChannelPrefs: patch.liveChannelPrefs
          ? sanitizeLiveChannelPrefs({ ...(acc.liveChannelPrefs ?? {}), ...patch.liveChannelPrefs })
          : acc.liveChannelPrefs
      };
      return updated;
    });

    if (!updated) {
      throw new Error(`Conta não encontrada: ${id}`);
    }

    save({
      ...current,
      accounts: nextAccounts
    });
    return updated;
  }

  function updateSettings(patch: Partial<AppSettings>): AppSettings {
    const merged: AppSettings = {
      ...current.settings,
      ...patch
    };
    const nextSettings: AppSettings = {
      pokeidleUrl:
        typeof merged.pokeidleUrl === 'string' &&
        /^https?:\/\//i.test(merged.pokeidleUrl.trim())
          ? merged.pokeidleUrl.trim()
          : current.settings.pokeidleUrl,
      theme: merged.theme === 'dark' ? 'dark' : 'light',
      minimizeToTray: Boolean(merged.minimizeToTray),
      alertNotifications: Boolean(merged.alertNotifications),
      autoUpdateEnabled: Boolean(merged.autoUpdateEnabled),
      autoRestartOnUpdate: Boolean(merged.autoRestartOnUpdate),
      novatoMedianLevel:
        typeof merged.novatoMedianLevel === 'number' &&
        Number.isFinite(merged.novatoMedianLevel) &&
        merged.novatoMedianLevel >= 1
          ? Math.floor(merged.novatoMedianLevel)
          : current.settings.novatoMedianLevel,
      ai: sanitizeAiConfig(
        patch.ai ? { ...current.settings.ai, ...patch.ai } : current.settings.ai,
        Boolean(current.aiSecretEnc)
      ),
      liveViewer: sanitizeLiveViewer(
        patch.liveViewer ? { ...current.settings.liveViewer, ...patch.liveViewer } : current.settings.liveViewer
      )
    };
    save({
      ...current,
      settings: nextSettings
    });
    return nextSettings;
  }

  function setAiSecretEncrypted(encBase64: string | null): void {
    const clean = encBase64 && encBase64.trim() ? encBase64.trim() : undefined;
    const nextConfig: PersistedConfig = {
      ...current,
      settings: {
        ...current.settings,
        ai: {
          ...current.settings.ai,
          hasApiKey: Boolean(clean)
        }
      }
    };
    if (clean) {
      nextConfig.aiSecretEnc = clean;
    } else {
      delete nextConfig.aiSecretEnc;
    }
    save(nextConfig);
  }

  function getAiSecretEncrypted(): string | null {
    return current.aiSecretEnc ?? null;
  }

  return {
    load,
    save,
    getConfig,
    addAccount,
    removeAccount,
    updateAccount,
    updateSettings,
    setAiSecretEncrypted,
    getAiSecretEncrypted
  };
}

export type AppStore = ReturnType<typeof createStore>;
