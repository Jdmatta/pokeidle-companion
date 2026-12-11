import fs from 'node:fs';
import path from 'node:path';

export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export interface AppLogger {
  info: (scope: string, message: string, meta?: Record<string, unknown>) => void;
  warn: (scope: string, message: string, meta?: Record<string, unknown>) => void;
  error: (scope: string, message: string, meta?: Record<string, unknown>) => void;
  readRecent: (maxLines?: number) => string;
  getLogPath: () => string;
}

const DEFAULT_MAX_BYTES = 1_000_000;

function safeSerializeMeta(meta?: Record<string, unknown>): string {
  if (!meta) return '';
  try {
    return ` ${JSON.stringify(meta)}`;
  } catch {
    return '';
  }
}

export function createFileLogger(
  logFilePath: string,
  maxBytes: number = DEFAULT_MAX_BYTES
): AppLogger {
  function ensureDir(): void {
    try {
      fs.mkdirSync(path.dirname(logFilePath), { recursive: true });
    } catch {
      // ignore fs error
    }
  }

  function rotateIfNeeded(): void {
    try {
      if (!fs.existsSync(logFilePath)) return;
      const stat = fs.statSync(logFilePath);
      if (stat.size >= maxBytes) {
        const backupPath = `${logFilePath}.1`;
        if (fs.existsSync(backupPath)) fs.unlinkSync(backupPath);
        fs.renameSync(logFilePath, backupPath);
      }
    } catch {
      // ignore rotation error
    }
  }

  function write(level: LogLevel, scope: string, message: string, meta?: Record<string, unknown>): void {
    try {
      ensureDir();
      rotateIfNeeded();
      const ts = new Date().toISOString();
      const line = `[${ts}] [${level}] [${scope}] ${message}${safeSerializeMeta(meta)}\n`;
      fs.appendFileSync(logFilePath, line, 'utf8');
    } catch {
      // never crash app on log write failure
    }
  }

  function readRecent(maxLines = 120): string {
    try {
      if (!fs.existsSync(logFilePath)) {
        return 'Nenhum log registrado ainda.';
      }
      const raw = fs.readFileSync(logFilePath, 'utf8');
      const lines = raw.split(/\r?\n/).filter((l) => l.length > 0);
      return lines.slice(-Math.max(1, maxLines)).join('\n');
    } catch (err) {
      return `Erro ao ler log: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  return {
    info: (scope, message, meta) => write('INFO', scope, message, meta),
    warn: (scope, message, meta) => write('WARN', scope, message, meta),
    error: (scope, message, meta) => write('ERROR', scope, message, meta),
    readRecent,
    getLogPath: () => logFilePath
  };
}
