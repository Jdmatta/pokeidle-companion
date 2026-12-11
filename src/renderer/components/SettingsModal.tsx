import {
  ArrowDownToLine,
  Bot,
  Bug,
  Check,
  Copy,
  FileText,
  FolderOpen,
  KeyRound,
  Moon,
  RefreshCw,
  Sun,
  X
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_AI_MODELS } from '../../core/coach/agent-engine';
import { AppSettings, CoachAiProvider, ThemeMode, UpdateState } from '../../core/types';
import type { DomSnapshot } from '../../preload/shell-preload';

interface SettingsModalProps {
  settings: AppSettings;
  update: UpdateState;
  activeAccountId: string | null;
  onSave: (patch: Partial<AppSettings>) => void;
  onSetAiApiKey: (plainKey: string) => void;
  onCheckForUpdates: () => void;
  onApplyUpdate: () => void;
  onClose: () => void;
  onRequestDiagnostics: (accountId: string) => Promise<DomSnapshot | null>;
  onLoadLogs: () => Promise<{ path: string; content: string }>;
  onOpenLogsFolder: () => void;
  onCopyLogs: (text: string) => void;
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
      className="relative w-10 h-5 rounded-full transition-colors duration-200 cursor-pointer shrink-0 flex items-center"
      style={{
        backgroundColor: checked ? 'var(--color-cta-bg)' : 'var(--color-faint)'
      }}
    >
      <span
        className={`block w-3.5 h-3.5 rounded-full shadow-xs transition-transform duration-200 ${
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        }`}
        style={{ backgroundColor: checked ? 'var(--color-cta-ink)' : '#ffffff' }}
      />
    </button>
  );
}

export function SettingsModal({
  settings,
  update,
  activeAccountId,
  onSave,
  onSetAiApiKey,
  onCheckForUpdates,
  onApplyUpdate,
  onClose,
  onRequestDiagnostics,
  onLoadLogs,
  onOpenLogsFolder,
  onCopyLogs
}: SettingsModalProps) {
  const [theme, setTheme] = useState<ThemeMode>(settings.theme);
  const [url, setUrl] = useState(settings.pokeidleUrl);
  const [median, setMedian] = useState(settings.novatoMedianLevel);
  const [minimizeToTray, setMinimizeToTray] = useState(settings.minimizeToTray);
  const [alerts, setAlerts] = useState(settings.alertNotifications);
  const [autoUpdate, setAutoUpdate] = useState(settings.autoUpdateEnabled);
  const [autoRestart, setAutoRestart] = useState(settings.autoRestartOnUpdate);
  const [aiProvider, setAiProvider] = useState<CoachAiProvider>(settings.ai.provider);
  const [aiModel, setAiModel] = useState(settings.ai.model);
  const [ollamaUrl, setOllamaUrl] = useState(settings.ai.ollamaUrl);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [diag, setDiag] = useState<DomSnapshot | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);
  const [appLogs, setAppLogs] = useState<{ path: string; content: string } | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [copiedLogs, setCopiedLogs] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleProviderChange = (next: CoachAiProvider) => {
    setAiProvider(next);
    setAiModel(DEFAULT_AI_MODELS[next]);
  };

  const handleSave = () => {
    onSave({
      theme,
      pokeidleUrl: url.trim() || 'https://pokeidle.io',
      novatoMedianLevel: Math.max(1, Number(median) || 1605),
      minimizeToTray,
      alertNotifications: alerts,
      autoUpdateEnabled: autoUpdate,
      autoRestartOnUpdate: autoRestart,
      ai: {
        provider: aiProvider,
        model: aiModel.trim() || DEFAULT_AI_MODELS[aiProvider],
        ollamaUrl: ollamaUrl.trim() || 'http://localhost:11434',
        hasApiKey: settings.ai.hasApiKey
      }
    });
    if (apiKeyDraft.trim()) {
      onSetAiApiKey(apiKeyDraft.trim());
    }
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

  const handleLoadLogs = async () => {
    setLoadingLogs(true);
    try {
      const data = await onLoadLogs();
      setAppLogs(data);
    } finally {
      setLoadingLogs(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      style={{ backgroundColor: 'var(--color-scrim)' }}
      className="fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-[24px] bg-canvas border border-soft shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] overflow-hidden">
        <div className="px-6 py-4 border-b border-rule flex items-center justify-between">
          <h2 id="settings-title" className="text-[15px] font-medium text-ink">
            Configurações
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="w-7 h-7 flex items-center justify-center rounded-full bg-wash hover-chip text-muted hover:text-ink transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs max-h-[72vh] overflow-y-auto">
          {/* Theme Mode Picker */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-ink">Aparência (Modo Claro / Noturno)</div>
              <div className="text-[11px] text-muted mt-0.5">
                Alterna entre a galeria clara e o modo noturno obsidiana quente.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-full bg-wash border border-soft shrink-0">
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => setTheme('light')}
                className={`h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  theme === 'light'
                    ? 'bg-surface text-ink shadow-xs border border-soft'
                    : 'text-muted hover:text-ink border border-transparent'
                }`}
              >
                <Sun className="w-3 h-3" aria-hidden="true" />
                Claro
              </button>
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme('dark')}
                className={`h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  theme === 'dark'
                    ? 'bg-surface text-ink shadow-xs border border-soft'
                    : 'text-muted hover:text-ink border border-transparent'
                }`}
              >
                <Moon className="w-3 h-3" aria-hidden="true" />
                Noturno
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-4 border-t border-rule">
            <div id="lbl-tray">
              <div className="font-medium text-ink">Minimizar para a bandeja ao fechar (X)</div>
              <div className="text-[11px] text-muted mt-0.5">
                Impede fechar o jogo sem querer. Para sair de verdade use a bandeja ou Ctrl+Q.
              </div>
            </div>
            <ToggleSwitch
              checked={minimizeToTray}
              onChange={setMinimizeToTray}
              labelId="lbl-tray"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-4 border-t border-rule">
            <div id="lbl-alerts">
              <div className="font-medium text-ink">Notificações do Windows</div>
              <div className="text-[11px] text-muted mt-0.5">
                Avisa quando alguma conta cair no Centro Pokémon ou perder sessão.
              </div>
            </div>
            <ToggleSwitch checked={alerts} onChange={setAlerts} labelId="lbl-alerts" />
          </div>

          {/* Automatic In-Place Updates */}
          <div className="pt-4 border-t border-rule space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div id="lbl-auto-update">
                <div className="font-medium text-ink">
                  Atualização automática no mesmo arquivo (.exe)
                </div>
                <div className="text-[11px] text-muted mt-0.5">
                  Verifica novas versões no GitHub, valida SHA-256 e substitui o próprio{' '}
                  <span className="font-mono-num">PokeIdle-Companion.exe</span>.
                </div>
              </div>
              <ToggleSwitch
                checked={autoUpdate}
                onChange={setAutoUpdate}
                labelId="lbl-auto-update"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div id="lbl-auto-restart">
                <div className="font-medium text-ink">Reiniciar sozinho ao baixar (aviso de 15s)</div>
                <div className="text-[11px] text-muted mt-0.5">
                  Aplica e reabre automaticamente em 15s (com botão Adiar na barra superior).
                </div>
              </div>
              <ToggleSwitch
                checked={autoRestart}
                onChange={setAutoRestart}
                labelId="lbl-auto-restart"
              />
            </div>

            <div className="rounded-xl bg-wash border border-soft px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono-num text-[11px] font-medium text-ink">
                  Versão atual: v{update.currentVersion}
                </div>
                <div className="text-[11px] text-muted truncate">
                  {update.status === 'checking'
                    ? 'Verificando GitHub Releases...'
                    : update.status === 'downloading'
                      ? `Baixando v${update.latestVersion} (${update.downloadProgress}%)...`
                      : update.status === 'ready'
                        ? `v${update.latestVersion} verificada e pronta para aplicar.`
                        : update.status === 'up-to-date'
                          ? 'Você já está na última versão.'
                          : update.status === 'error'
                            ? update.errorMessage || 'Erro ao verificar atualização.'
                            : 'Checagem automática ativa a cada 30 min.'}
                </div>
              </div>
              {update.status === 'ready' ? (
                <button
                  type="button"
                  onClick={onApplyUpdate}
                  className="h-8 px-3 rounded-full btn-cta text-[11px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Atualizar agora</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onCheckForUpdates}
                  disabled={update.status === 'checking' || update.status === 'downloading'}
                  className="h-8 px-3 rounded-full bg-surface hover-chip border border-soft text-[11px] font-medium text-ink inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${update.status === 'checking' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Verificar agora</span>
                </button>
              )}
            </div>
          </div>

          {/* Coach AI Agent Settings */}
          <div className="pt-4 border-t border-rule space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-medium text-ink inline-flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-subtle" aria-hidden="true" />
                Agente IA do Coach (Chat)
              </div>
              <span className="text-[10.5px] text-muted">
                Wiki oficial (378 seções) sempre incluída
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-wash border border-soft">
              {(
                [
                  ['local', 'Wiki Local'],
                  ['gemini', 'Gemini'],
                  ['openai', 'OpenAI'],
                  ['ollama', 'Ollama']
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleProviderChange(id)}
                  className={`h-7 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                    aiProvider === id
                      ? 'bg-surface text-ink shadow-xs border border-soft'
                      : 'text-muted hover:text-ink border border-transparent'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {aiProvider !== 'local' && (
              <div className="rounded-xl bg-wash border border-soft p-3 space-y-2.5">
                <div className="space-y-1">
                  <label htmlFor="settings-ai-model" className="text-[11px] text-subtle block">
                    Modelo
                  </label>
                  <input
                    id="settings-ai-model"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    className="w-full bg-surface border border-soft rounded-lg px-2.5 py-1.5 text-ink font-mono-num text-xs"
                  />
                </div>

                {aiProvider === 'ollama' ? (
                  <div className="space-y-1">
                    <label htmlFor="settings-ollama-url" className="text-[11px] text-subtle block">
                      URL do Ollama (somente localhost)
                    </label>
                    <input
                      id="settings-ollama-url"
                      value={ollamaUrl}
                      onChange={(e) => setOllamaUrl(e.target.value)}
                      className="w-full bg-surface border border-soft rounded-lg px-2.5 py-1.5 text-ink font-mono-num text-xs"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="settings-ai-key"
                        className="text-[11px] text-subtle inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3 h-3" aria-hidden="true" />
                        API Key ({aiProvider === 'gemini' ? 'Google AI Studio' : 'OpenAI'})
                      </label>
                      {settings.ai.hasApiKey && (
                        <button
                          type="button"
                          onClick={() => onSetAiApiKey('')}
                          className="text-[10px] hover:underline cursor-pointer"
                          style={{ color: 'var(--color-poke)' }}
                        >
                          Remover chave salva
                        </button>
                      )}
                    </div>
                    <input
                      id="settings-ai-key"
                      type="password"
                      value={apiKeyDraft}
                      onChange={(e) => setApiKeyDraft(e.target.value)}
                      placeholder={
                        settings.ai.hasApiKey
                          ? '•••••••••• (criptografada com DPAPI do Windows)'
                          : 'Cole sua API Key aqui (criptografada localmente)'
                      }
                      className="w-full bg-surface border border-soft rounded-lg px-2.5 py-1.5 text-ink font-mono-num text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-rule space-y-1.5">
            <label htmlFor="settings-url" className="font-medium text-ink block">
              URL do PokeIdle
            </label>
            <input
              id="settings-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-wash border border-soft rounded-xl px-3.5 py-2 text-ink font-mono-num text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="settings-median" className="font-medium text-ink block">
              Mediana do Shield do Novato (Wiki atual: 1.605)
            </label>
            <input
              id="settings-median"
              type="number"
              min={1}
              value={median}
              onChange={(e) => setMedian(Number(e.target.value) || 1605)}
              className="w-36 bg-wash border border-soft rounded-xl px-3.5 py-2 text-ink font-mono-num text-xs"
            />
          </div>

          {/* Persistent App & Updater Logs */}
          <div className="pt-4 border-t border-rule space-y-2.5">
            <div className="font-medium text-ink">Logs do App e Atualizador (app.log)</div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadLogs}
                disabled={loadingLogs}
                className="h-8 inline-flex items-center gap-1.5 px-3 rounded-full bg-wash hover-chip text-ink border border-soft transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                <span>{loadingLogs ? 'Carregando...' : 'Ver últimos logs'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenLogsFolder}
                className="h-8 inline-flex items-center gap-1.5 px-3 rounded-full bg-wash hover-chip text-ink border border-soft transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                <span>Abrir pasta de logs</span>
              </button>

              {appLogs && (
                <button
                  type="button"
                  onClick={() => {
                    onCopyLogs(appLogs.content);
                    setCopiedLogs(true);
                    setTimeout(() => setCopiedLogs(false), 1800);
                  }}
                  className="h-8 inline-flex items-center gap-1.5 px-3 rounded-full bg-wash hover-chip text-ink border border-soft transition-colors cursor-pointer"
                >
                  {copiedLogs ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  )}
                  <span>{copiedLogs ? 'Logs copiados' : 'Copiar logs'}</span>
                </button>
              )}
            </div>

            {appLogs && (
              <div className="space-y-1">
                {appLogs.path && (
                  <div className="text-[10px] font-mono-num text-subtle truncate">{appLogs.path}</div>
                )}
                <pre className="p-3 rounded-xl bg-wash border border-rule text-[10px] font-mono-num text-ink max-h-48 overflow-auto whitespace-pre-wrap">
                  {appLogs.content}
                </pre>
              </div>
            )}
          </div>

          {activeAccountId && (
            <div className="pt-4 border-t border-rule space-y-2.5">
              <button
                type="button"
                onClick={handleRunDiag}
                disabled={loadingDiag}
                className="h-8 inline-flex items-center gap-2 px-3.5 rounded-full bg-wash hover-chip text-ink border border-soft transition-colors cursor-pointer disabled:opacity-50"
              >
                <Bug className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                <span>
                  {loadingDiag
                    ? 'Lendo DOM da aba ativa...'
                    : 'Diagnóstico do scanner (aba ativa)'}
                </span>
              </button>

              {diag && (
                <pre className="p-3 rounded-xl bg-wash border border-rule text-[10px] font-mono-num text-ink max-h-40 overflow-auto whitespace-pre-wrap">
                  {JSON.stringify(diag, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-wash border-t border-rule flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-full bg-surface hover-chip border border-soft text-xs font-medium text-ink transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-8 px-4 rounded-full btn-cta text-xs font-medium cursor-pointer"
          >
            Salvar alterações
          </button>
        </div>
      </div>
    </div>
  );
}
