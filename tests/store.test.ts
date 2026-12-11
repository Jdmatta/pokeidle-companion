import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createStore, MAX_ACCOUNTS } from '../src/main/store';

const tempDirs: string[] = [];

function makeTempConfigPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pokeidle-store-'));
  tempDirs.push(dir);
  return path.join(dir, 'config.json');
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Atomic Local Store', () => {
  it('creates default config with 1 account when missing', () => {
    const filePath = makeTempConfigPath();
    const store = createStore(filePath);
    const cfg = store.load();

    expect(cfg.accounts).toHaveLength(1);
    expect(cfg.accounts[0].name).toBe('Conta 1 (Main)');
    expect(cfg.settings.pokeidleUrl).toBe('https://pokeidle.io');
    expect(cfg.settings.minimizeToTray).toBe(true);
    expect(fs.existsSync(filePath)).toBe(true);
  });

  it('enforces the Wiki 4-account link-group cap and prevents deleting the last account', () => {
    const filePath = makeTempConfigPath();
    const store = createStore(filePath);
    store.load();

    store.addAccount('Alt 2');
    store.addAccount('Alt 3');
    store.addAccount('Alt 4');
    expect(store.getConfig().accounts).toHaveLength(MAX_ACCOUNTS);

    expect(() => store.addAccount('Alt 5')).toThrow(/4 contas/i);

    const accs = store.getConfig().accounts;
    store.removeAccount(accs[1].id);
    store.removeAccount(accs[2].id);
    store.removeAccount(accs[3].id);
    expect(store.getConfig().accounts).toHaveLength(1);

    expect(() => store.removeAccount(accs[0].id)).toThrow(/última conta/i);
  });

  it('persists updates across reload and recovers safely from corrupted JSON', () => {
    const filePath = makeTempConfigPath();
    const store = createStore(filePath);
    const cfg = store.load();
    store.updateAccount(cfg.accounts[0].id, { manualLevel: 42, hasVip: true });
    store.updateSettings({ novatoMedianLevel: 1700 });

    const reloaded = createStore(filePath).load();
    expect(reloaded.accounts[0].manualLevel).toBe(42);
    expect(reloaded.accounts[0].hasVip).toBe(true);
    expect(reloaded.settings.novatoMedianLevel).toBe(1700);

    // Corrupt JSON
    fs.writeFileSync(filePath, '{ invalid json !!!', 'utf8');
    const recovered = createStore(filePath).load();
    expect(recovered.accounts).toHaveLength(1);
    expect(fs.existsSync(`${filePath}.corrupt.bak`)).toBe(true);
  });
});
