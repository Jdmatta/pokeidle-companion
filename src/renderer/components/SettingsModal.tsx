import { Bug, X } from 'lucide-react';
import { useState } from 'react';
import { AppSettings } from '../../core/types';
import type { DomSnapshot } from '../../preload/shell-preload';

interface SettingsModalProps {
  settings: AppSettings;
  activeAccountId: string | null;
  onSave: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
  onRequestDiagnostics: (accountId: string) => Promise<DomSnapshot | null>;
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
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#131a26] border border-[#233047] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Configurações do PokeIdle Companion</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-semibold text-white">Minimizar para a bandeja ao fechar (X)</div>
              <div className="text-[11px] text-slate-400">
                Evita fechar o jogo sem querer. Para sair de verdade use a bandeja ou Ctrl+Q.
              </div>
            </div>
            <input
              type="checkbox"
              checked={minimizeToTray}
              onChange={(e) => setMinimizeToTray(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-semibold text-white">Notificações do Windows</div>
              <div className="text-[11px] text-slate-400">
                Avisa quando alguma conta cair no Centro Pokémon ou desconectar.
              </div>
            </div>
            <input
              type="checkbox"
              checked={alerts}
              onChange={(e) => setAlerts(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
          </label>

          <div>
            <label className="font-semibold text-white block mb-1">URL do PokeIdle</label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-[#0b0f17] border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
            />
          </div>

          <div>
            <label className="font-semibold text-white block mb-1">
              Nível da Mediana do Shield do Novato (Wiki: 1.605)
            </label>
            <input
              type="number"
              min={1}
              value={median}
              onChange={(e) => setMedian(Number(e.target.value) || 1605)}
              className="w-36 bg-[#0b0f17] border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
            />
          </div>

          {activeAccountId && (
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <button
                onClick={handleRunDiag}
                disabled={loadingDiag}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
              >
                <Bug className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {loadingDiag
                    ? 'Lendo DOM da aba ativa...'
                    : 'Diagnóstico do Observador (aba ativa)'}
                </span>
              </button>

              {diag && (
                <pre className="p-2 rounded-lg bg-[#0b0f17] border border-slate-800 text-[10px] text-slate-300 max-h-40 overflow-auto whitespace-pre-wrap">
                  {JSON.stringify(diag, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-800 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
