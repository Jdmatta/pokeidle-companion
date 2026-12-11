import {
  ArrowDownToLine,
  Bot,
  Bug,
  Check,
  FileText,
  FolderOpen,
  KeyRound,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Tv,
  Volume2,
  VolumeX
} from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_AI_MODELS } from '../../core/coach/agent-engine';
import { AppSettings, CoachAiProvider, ThemeMode, UpdateState } from '../../core/types';
import type { DomSnapshot } from '../../preload/shell-preload';

interface SettingsPageProps {
  settings: AppSettings;
  update: UpdateState;
  selectedAccountId: string | null;
  selectedAccountName: string;
  onSave: (patch: Partial<AppSettings>) => void;
  onSetAiApiKey: (plainKey: string) => void;
  onCheckForUpdates: () => void;
  onApplyUpdate: () => void;
  onRequestDiagnostics: (accountId: string) => Promise<DomSnapshot | null>;
  onOpenActivityLogs: () => void;
  onOpenLogsFolder: () => void;
}

function Toggle({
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
      className="relative w-9 h-5 rounded-full transition-colors duration-150 cursor-pointer shrink-0 flex items-center"
      style={{
        backgroundColor: checked ? 'var(--color-cta-bg)' : 'var(--color-faint)'
      }}
    >
      <span
        className={`block w-3.5 h-3.5 rounded-full transition-transform duration-150 ${
          checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
        }`}
        style={{ backgroundColor: checked ? 'var(--color-cta-ink)' : '#ffffff' }}
      />
    </button>
  );
}

export function SettingsPage({
  settings,
  update,
  selectedAccountId,
  selectedAccountName,
  onSave,
  onSetAiApiKey,
  onCheckForUpdates,
  onApplyUpdate,
  onRequestDiagnostics,
  onOpenActivityLogs,
  onOpenLogsFolder
}: SettingsPageProps) {
  const [url, setUrl] = useState(settings.pokeidleUrl);
  const [median, setMedian] = useState(settings.novatoMedianLevel);
  const [aiProvider, setAiProvider] = useState<CoachAiProvider>(settings.ai.provider);
  const [aiModel, setAiModel] = useState(settings.ai.model);
  const [ollamaUrl, setOllamaUrl] = useState(settings.ai.ollamaUrl);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [diag, setDiag] = useState<DomSnapshot | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);

  const flashSaved = (msg: string) => {
    setSavedFeedback(msg);
    setTimeout(() => setSavedFeedback(null), 2000);
  };

  const handleTheme = (theme: ThemeMode) => {
    onSave({ theme });
  };

  const handleProviderChange = (next: CoachAiProvider) => {
    setAiProvider(next);
    const defaultModel = DEFAULT_AI_MODELS[next];
    setAiModel(defaultModel);
    onSave({
      ai: {
        provider: next,
        model: defaultModel,
        ollamaUrl: ollamaUrl.trim() || 'http://localhost:11434',
        hasApiKey: settings.ai.hasApiKey
      }
    });
  };

  const handleSaveAiConfig = () => {
    onSave({
      ai: {
        provider: aiProvider,
        model: aiModel.trim() || DEFAULT_AI_MODELS[aiProvider],
        ollamaUrl: ollamaUrl.trim() || 'http://localhost:11434',
        hasApiKey: settings.ai.hasApiKey
      }
    });
    if (apiKeyDraft.trim()) {
      onSetAiApiKey(apiKeyDraft.trim());
      setApiKeyDraft('');
    }
    flashSaved('Configuração de IA salva');
  };

  const handleSaveGamePrefs = () => {
    onSave({
      pokeidleUrl: url.trim() || 'https://pokeidle.io',
      novatoMedianLevel: Math.max(1, Number(median) || 1605)
    });
    flashSaved('Preferências do jogo salvas');
  };

  const handleRunDiag = async () => {
    if (!selectedAccountId) return;
    setLoadingDiag(true);
    try {
      const snap = await onRequestDiagnostics(selectedAccountId);
      setDiag(snap);
    } finally {
      setLoadingDiag(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-canvas px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <section className="pb-4 border-b border-rule flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                color: 'var(--color-accent-ink)'
              }}
            >
              <Settings className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-[15px] font-semibold text-ink leading-tight">Configurações</h1>
              <p className="text-[11.5px] text-muted mt-0.5">
                Aparência, bandeja, player de lives, atualizador in-place e agente IA.
              </p>
            </div>
          </div>

          {savedFeedback && (
            <span
              className="h-7 px-3 rounded-lg inline-flex items-center gap-1.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--color-sage-soft)',
                color: 'var(--color-sage-ink)'
              }}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {savedFeedback}
            </span>
          )}
        </section>

        {/* 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start text-xs">
          {/* Left Column: Appearance, Tray, Live Player, Game & Diagnostics */}
          <div className="space-y-4">
            {/* Appearance & General */}
            <section className="mat-card p-4 space-y-3">
              <h2 className="text-[12.5px] font-semibold text-ink">Aparência &amp; Sistema</h2>

              <div className="inner-sheet rounded-xl px-3.5 divide-y divide-[var(--color-rule)]">
                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-ink">Tema da interface</div>
                    <div className="text-[11px] text-muted">
                      Dark Charcoal padrão ou Light Mode limpo.
                    </div>
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft shrink-0">
                    <button
                      type="button"
                      aria-pressed={settings.theme === 'dark'}
                      onClick={() => handleTheme('dark')}
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        settings.theme === 'dark' ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                      }`}
                    >
                      <Moon className="w-3 h-3" aria-hidden="true" />
                      Escuro
                    </button>
                    <button
                      type="button"
                      aria-pressed={settings.theme === 'light'}
                      onClick={() => handleTheme('light')}
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        settings.theme === 'light'
                          ? 'bg-chip text-ink'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      <Sun className="w-3 h-3" aria-hidden="true" />
                      Claro
                    </button>
                  </div>
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div id="set-tray">
                    <div className="font-medium text-ink">Minimizar para a bandeja ao fechar (X)</div>
                    <div className="text-[11px] text-muted">
                      Evita fechar o farm sem querer. Use a bandeja ou Ctrl+Q para sair.
                    </div>
                  </div>
                  <Toggle
                    checked={settings.minimizeToTray}
                    onChange={(v) => onSave({ minimizeToTray: v })}
                    labelId="set-tray"
                  />
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div id="set-alerts">
                    <div className="font-medium text-ink">Notificações do Windows</div>
                    <div className="text-[11px] text-muted">
                      Avisa morte no Centro Pokémon, desconexão e bônus de live acabando (15m).
                    </div>
                  </div>
                  <Toggle
                    checked={settings.alertNotifications}
                    onChange={(v) => onSave({ alertNotifications: v })}
                    labelId="set-alerts"
                  />
                </div>
              </div>
            </section>

            {/* Live Player Defaults */}
            <section className="mat-card p-4 space-y-3">
              <h2 className="text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5">
                <Tv className="w-4 h-4 text-subtle" aria-hidden="true" />
                Janela de Lives (Twitch &amp; Kick)
              </h2>

              <div className="inner-sheet rounded-xl px-3.5 divide-y divide-[var(--color-rule)]">
                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-ink">Tamanho ao abrir</div>
                    <div className="text-[11px] text-muted">
                      Compacta (680×430) ocupa menos tela; Normal abre 1040×680.
                    </div>
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSave({ liveViewer: { ...settings.liveViewer, compactMode: true } })
                      }
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium cursor-pointer ${
                        settings.liveViewer.compactMode
                          ? 'bg-chip text-ink'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      Compacta
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSave({ liveViewer: { ...settings.liveViewer, compactMode: false } })
                      }
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium cursor-pointer ${
                        !settings.liveViewer.compactMode
                          ? 'bg-chip text-ink'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      Normal
                    </button>
                  </div>
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-ink">Áudio inicial da janela</div>
                    <div className="text-[11px] text-muted">
                      Sincroniza instantaneamente com qualquer janela de live já aberta.
                    </div>
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-wash border border-soft shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSave({ liveViewer: { ...settings.liveViewer, muted: true } })
                      }
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                        settings.liveViewer.muted ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                      }`}
                    >
                      <VolumeX className="w-3 h-3" aria-hidden="true" />
                      Mudo
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSave({ liveViewer: { ...settings.liveViewer, muted: false } })
                      }
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                        !settings.liveViewer.muted
                          ? 'bg-chip text-ink'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      <Volume2 className="w-3 h-3" aria-hidden="true" />
                      Com som
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Game URL + Median + Diagnostics */}
            <section className="mat-card p-4 space-y-3">
              <h2 className="text-[12.5px] font-semibold text-ink">Jogo &amp; Diagnóstico</h2>

              <div className="inner-sheet rounded-xl p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2.5">
                  <div className="space-y-1">
                    <label htmlFor="set-url" className="text-[11px] text-subtle block">
                      URL do PokeIdle
                    </label>
                    <input
                      id="set-url"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      className="w-full h-8 bg-wash border border-soft rounded-lg px-2.5 text-ink font-mono-num text-[11.5px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="set-median" className="text-[11px] text-subtle block">
                      Mediana Novato
                    </label>
                    <input
                      id="set-median"
                      type="number"
                      min={1}
                      value={median}
                      onChange={(e) => setMedian(Number(e.target.value) || 1605)}
                      className="w-full h-8 bg-wash border border-soft rounded-lg px-2.5 text-ink font-mono-num text-[11.5px]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRunDiag}
                    disabled={loadingDiag || !selectedAccountId}
                    className="h-7 px-3 rounded-lg bg-wash hover-chip border border-soft text-[11px] text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Bug className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                    <span>
                      {loadingDiag
                        ? 'Lendo DOM/WS...'
                        : `Diagnóstico (${selectedAccountName})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveGamePrefs}
                    className="h-7 px-3 rounded-lg btn-cta text-[11px] font-medium cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>

                {diag && (
                  <pre className="p-2.5 rounded-lg bg-wash border border-rule text-[10px] font-mono-num text-muted max-h-44 overflow-auto whitespace-pre-wrap">
                    {JSON.stringify(diag, null, 2)}
                  </pre>
                )}
              </div>
            </section>
          </div>

          {/* Right Column: Auto-Updater, AI Coach Provider, Logs Shortcuts */}
          <div className="space-y-4">
            {/* Automatic In-Place Updates */}
            <section className="mat-card p-4 space-y-3">
              <h2 className="text-[12.5px] font-semibold text-ink">
                Atualização Automática (mesmo .exe)
              </h2>

              <div className="inner-sheet rounded-xl px-3.5 divide-y divide-[var(--color-rule)]">
                <div className="py-3 flex items-center justify-between gap-4">
                  <div id="set-auto-upd">
                    <div className="font-medium text-ink">Verificar atualizações no GitHub</div>
                    <div className="text-[11px] text-muted">
                      Valida SHA-256 e substitui o próprio PokeIdle-Companion.exe.
                    </div>
                  </div>
                  <Toggle
                    checked={settings.autoUpdateEnabled}
                    onChange={(v) => onSave({ autoUpdateEnabled: v })}
                    labelId="set-auto-upd"
                  />
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div id="set-auto-restart">
                    <div className="font-medium text-ink">Reiniciar sozinho ao baixar (15s)</div>
                    <div className="text-[11px] text-muted">
                      Com aviso e botão Adiar na barra superior antes de reabrir.
                    </div>
                  </div>
                  <Toggle
                    checked={settings.autoRestartOnUpdate}
                    onChange={(v) => onSave({ autoRestartOnUpdate: v })}
                    labelId="set-auto-restart"
                  />
                </div>

                <div className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono-num text-[11.5px] font-medium text-ink">
                      Versão instalada: v{update.currentVersion}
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
                      className="h-7 px-3 rounded-lg btn-cta text-[11px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Atualizar</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onCheckForUpdates}
                      disabled={update.status === 'checking' || update.status === 'downloading'}
                      className="h-7 px-3 rounded-lg bg-wash hover-chip border border-soft text-[11px] font-medium text-ink inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${update.status === 'checking' ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Verificar</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Coach AI Provider */}
            <section className="mat-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-subtle" aria-hidden="true" />
                  Agente Especialista do Coach
                </h2>
                <span className="text-[10.5px] text-subtle">Wiki (378) + Meta sempre ativos</span>
              </div>

              <div className="inner-sheet rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div id="set-web-research">
                  <div className="font-medium text-ink">
                    Pesquisa Web da Comunidade (YouTube / Reddit / Blogs)
                  </div>
                  <div className="text-[11px] text-muted">
                    Enriquece respostas do Agente com guias recentes de pokeidle.io (cache de 15m).
                  </div>
                </div>
                <Toggle
                  checked={settings.ai.webResearchEnabled !== false}
                  onChange={(v) =>
                    onSave({
                      ai: {
                        ...settings.ai,
                        webResearchEnabled: v
                      }
                    })
                  }
                  labelId="set-web-research"
                />
              </div>

              <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-surface border border-soft">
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
                    className={`h-7 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      aiProvider === id ? 'bg-chip text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {aiProvider === 'local' ? (
                <div className="inner-sheet rounded-xl p-3 text-[11.5px] text-muted leading-relaxed">
                  Modo <strong className="text-ink font-medium">Wiki Local</strong> funciona 100%
                  grátis e offline usando busca BM25 nas 378 seções oficiais + dados ao vivo da sua
                  conta. Selecione Gemini, OpenAI ou Ollama acima se quiser respostas conversacionais
                  com LLM.
                </div>
              ) : (
                <div className="inner-sheet rounded-xl p-3.5 space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="set-ai-model" className="text-[11px] text-subtle block">
                      Modelo
                    </label>
                    <input
                      id="set-ai-model"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      className="w-full h-8 bg-wash border border-soft rounded-lg px-2.5 text-ink font-mono-num text-[11.5px]"
                    />
                  </div>

                  {aiProvider === 'ollama' ? (
                    <div className="space-y-1">
                      <label htmlFor="set-ollama" className="text-[11px] text-subtle block">
                        URL do Ollama (somente localhost)
                      </label>
                      <input
                        id="set-ollama"
                        value={ollamaUrl}
                        onChange={(e) => setOllamaUrl(e.target.value)}
                        className="w-full h-8 bg-wash border border-soft rounded-lg px-2.5 text-ink font-mono-num text-[11.5px]"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="set-ai-key"
                          className="text-[11px] text-subtle inline-flex items-center gap-1"
                        >
                          <KeyRound className="w-3 h-3" aria-hidden="true" />
                          API Key ({aiProvider === 'gemini' ? 'Google AI Studio' : 'OpenAI'})
                        </label>
                        {settings.ai.hasApiKey && (
                          <button
                            type="button"
                            onClick={() => {
                              onSetAiApiKey('');
                              flashSaved('Chave removida');
                            }}
                            className="text-[10.5px] hover:underline cursor-pointer"
                            style={{ color: 'var(--color-poke)' }}
                          >
                            Remover chave salva
                          </button>
                        )}
                      </div>
                      <input
                        id="set-ai-key"
                        type="password"
                        value={apiKeyDraft}
                        onChange={(e) => setApiKeyDraft(e.target.value)}
                        placeholder={
                          settings.ai.hasApiKey
                            ? '•••••••••• (criptografada com DPAPI do Windows)'
                            : 'Cole sua API Key aqui (armazenada com DPAPI)'
                        }
                        className="w-full h-8 bg-wash border border-soft rounded-lg px-2.5 text-ink font-mono-num text-[11.5px]"
                      />
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveAiConfig}
                      className="h-7 px-3 rounded-lg btn-cta text-[11px] font-medium cursor-pointer"
                    >
                      Salvar IA
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Logs Shortcut */}
            <section className="mat-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[12.5px] font-semibold text-ink">Logs do App &amp; Atualizador</div>
                <div className="text-[11px] text-muted">
                  Acompanhe o histórico rotativo de erros e atualizações em app.log.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenActivityLogs}
                  className="h-7 px-3 rounded-lg bg-surface hover-chip border border-soft text-[11px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  <span>Abrir logs</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLogsFolder}
                  className="h-7 px-2.5 rounded-lg bg-surface hover-chip border border-soft text-[11px] font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  <span>Pasta</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
