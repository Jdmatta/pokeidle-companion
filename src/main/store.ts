import fs from 'node:fs';
import path from 'node:path';
import { AccountConfig, AppSettings, MAX_ACCOUNTS, PersistedConfig } from '../core/types';
import { NOVATO_SHIELD_DEFAULT_MEDIAN } from '../core/wiki/types';

export { MAX_ACCOUNTS };

export function createDefaultConfig(): PersistedConfig {
  return {
    accounts: [
      {
        id: 'acc-1',
        name: 'Conta 1 (Main)',
        manualLevel: 10,
        hasVip: true,
        activePokemonTypes: ['FIRE']
      }
    ],
    settings: {
      pokeidleUrl: process.env.POKEIDLE_URL || 'https://pokeidle.io',
      minimizeToTray: true,
      alertNotifications: true,
      novatoMedianLevel: NOVATO_SHIELD_DEFAULT_MEDIAN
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
      activePokemonTypes: Array.isArray(a.activePokemonTypes) ? a.activePokemonTypes.slice(0, 2) : ['NORMAL']
    }));

  const accounts = validAccounts.length > 0 ? validAccounts : fallback.accounts;
  const s = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Partial<AppSettings>;

  return {
    accounts,
    settings: {
      pokeidleUrl:
        typeof s.pokeidleUrl === 'string' && s.pokeidleUrl.startsWith('http')
          ? s.pokeidleUrl
          : fallback.settings.pokeidleUrl,
      minimizeToTray: typeof s.minimizeToTray === 'boolean' ? s.minimizeToTray : fallback.settings.minimizeToTray,
      alertNotifications:
        typeof s.alertNotifications === 'boolean' ? s.alertNotifications : fallback.settings.alertNotifications,
      novatoMedianLevel:
        typeof s.novatoMedianLevel === 'number' && Number.isFinite(s.novatoMedianLevel) && s.novatoMedianLevel > 0
          ? Math.floor(s.novatoMedianLevel)
          : fallback.settings.novatoMedianLevel
    }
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
      activePokemonTypes: ['NORMAL']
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
        id: acc.id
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
    const nextSettings: AppSettings = {
      ...current.settings,
      ...patch
    };
    save({
      ...current,
      settings: nextSettings
    });
    return nextSettings;
  }

  return {
    load,
    save,
    getConfig,
    addAccount,
    removeAccount,
    updateAccount,
    updateSettings
  };
}

export type AppStore = ReturnType<typeof createStore>;
