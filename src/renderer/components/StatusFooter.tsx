import { FileText, Radio } from 'lucide-react';
import { AccountRuntimeState, SystemMetrics, UpdateState } from '../../core/types';

interface StatusFooterProps {
  accounts: AccountRuntimeState[];
  metrics: SystemMetrics;
  update: UpdateState;
  onOpenActivity: () => void;
  onOpenSettings: () => void;
}

function formatMem(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1).replace('.', ',')} GB`;
  return `${mb} MB`;
}

export function StatusFooter({
  accounts,
  metrics,
  update,
  onOpenActivity,
  onOpenSettings
}: StatusFooterProps) {
  const wsReadyCount = accounts.filter((a) => a.automationRuntime.wsConnected).length;

  return (
    <footer className="h-[26px] w-full bg-sidebar border-t border-rule px-3 flex items-center justify-between gap-4 text-[10.5px] text-subtle select-none shrink-0">
      <div className="flex items-center gap-3 font-mono-num min-w-0 truncate">
        <span>CPU {metrics.cpuPercent.toFixed(1).replace('.', ',')}%</span>
        <span>·</span>
        <span>RAM {formatMem(metrics.totalMemoryMb)}</span>
        <span>·</span>
        <span>
          {accounts.length} {accounts.length === 1 ? 'conta' : 'contas'}
        </span>
        {wsReadyCount > 0 && (
          <>
            <span>·</span>
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-sage-ink)' }}>
              <Radio className="w-2.5 h-2.5" aria-hidden="true" />
              Script WS ({wsReadyCount})
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenActivity}
          className="inline-flex items-center gap-1 text-subtle hover:text-ink transition-colors cursor-pointer"
        >
          <FileText className="w-3 h-3" aria-hidden="true" />
          <span>Atividade &amp; logs</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="font-mono-num text-subtle hover:text-ink transition-colors cursor-pointer"
        >
          PokeIdle Companion v{update.currentVersion}
        </button>
      </div>
    </footer>
  );
}
