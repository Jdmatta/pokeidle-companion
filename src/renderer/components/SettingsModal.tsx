import { Bug, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppSettings } from '../../core/types';
import type { DomSnapshot } from '../../preload/shell-preload';

interface SettingsModalProps {
  settings: AppSettings;
  activeAccountId: string | null;
  onSave: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
  onRequestDiagnostics: (accountId: string) => Promise<DomSnapshot | null>;
}

function ToggleSwitch({
  checked,
  onChange,
  labelId
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  labelId: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full transition-colors duration-200 cursor-pointer shrink-0 flex items-center ${
        checked ? 'bg-violet-600' : 'bg-slate-700'
      }`}
    >
      <span
        className={`block w-3.5 h-3.5 rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

export function SettingsModal({
  settings,
  activeAccountId,
  onSave,
  onClose,
  onRequestDiagnostics
}: SettingsModalProps) {
  const [url, setUrl] = useState(settings.pokeidleUrl);
  const [median, setMedian] = useState(settings.novatoMedianLevel);
  const [minimizeToTray, setMinimizeToTray] = useState(settings.minimizeToTray);
  const [alerts, setAlerts] = useState(settings.alertNotifications);
  const [diag, setDiag] = useState<DomSnapshot | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSave = () => {
    onSave({
      pokeidleUrl: url.trim() || 'https://pokeidle.io',
      novatoMedianLevel: Math.max(1, Number(median) || 1605),
      minimizeToTray,
      alertNotifications: alerts
    });
    onClose();
  };

  const handleRunDiag = async () => {
    if (!activeAccountId) return;
    setLoadingDiag(true);
    try {
      const snap = await onRequestDiagnostics(activeAccountId);
      setDiag(snap);
    } finally {
      setLoadingDiag(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#131326] border border-white/[0.12] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <h2 id="settings-title" className="font-display text-sm font-bold tracking-wide text-white">
            CONFIGURAÇÕES
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs max-h-[72vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-4">
            <div id="lbl-tray">
              <div className="font-semibold text-white">Minimizar para a bandeja ao fechar (X)</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Impede fechar o jogo por acidente. Use a bandeja ou Ctrl+Q para sair de verdade.
              </div>
            </div>
            <ToggleSwitch
              checked={minimizeToTray}
              onChange={setMinimizeToTray}
              labelId="lbl-tray"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/[0.06]">
            <div id="lbl-alerts">
              <div className="font-semibold text-white">Notificações do Windows</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Alerta quando alguma conta cair no Centro Pokémon ou perder sessão.
              </div>
            </div>
            <ToggleSwitch checked={alerts} onChange={setAlerts} labelId="lbl-alerts" />
          </div>

          <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
            <label htmlFor="settings-url" className="font-semibold text-white block">
              URL do PokeIdle
            </label>
            <input
              id="settings-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-[#0b0b18] border border-white/[0.12] rounded-lg px-3 py-2 text-white font-mono-num text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="settings-median" className="font-semibold text-white block">
              Mediana do Shield do Novato (Wiki atual: 1.605)
            </label>
            <input
              id="settings-median"
              type="number"
              min={1}
              value={median}
              onChange={(e) => setMedian(Number(e.target.value) || 1605)}
              className="w-36 bg-[#0b0b18] border border-white/[0.12] rounded-lg px-3 py-2 text-white font-mono-num text-xs"
            />
          </div>

          {activeAccountId && (
            <div className="pt-3 border-t border-white/[0.06] space-y-2">
              <button
                type="button"
                onClick={handleRunDiag}
                disabled={loadingDiag}
                className="h-8 flex items-center gap-2 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.1] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Bug className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>
                  {loadingDiag
                    ? 'Lendo DOM da aba ativa...'
                    : 'Diagnóstico do Scanner (aba ativa)'}
                </span>
              </button>

              {diag && (
                <pre className="p-3 rounded-xl bg-[#080812] border border-white/[0.08] text-[10px] font-mono-num text-slate-300 max-h-40 overflow-auto whitespace-pre-wrap">
                  {JSON.stringify(diag, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#0e0e1e] border-t border-white/[0.08] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-8 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Salvar alterações
          </button>
        </div>
      </div>
    </div>
  );
}
