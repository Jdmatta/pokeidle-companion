export const MAX_ACCOUNTS = 4;

export type ThemeMode = 'light' | 'dark';

export type PokemonType =
  | 'NORMAL'
  | 'FIRE'
  | 'WATER'
  | 'GRASS'
  | 'ELECTRIC'
  | 'ICE'
  | 'FIGHTING'
  | 'POISON'
  | 'GROUND'
  | 'FLYING'
  | 'PSYCHIC'
  | 'BUG'
  | 'ROCK'
  | 'GHOST'
  | 'DRAGON'
  | 'DARK'
  | 'STEEL'
  | 'FAIRY';

export type PotencyTier = 1 | 2 | 3 | 4 | 5;

export type StatKey = 'hp' | 'atk' | 'def' | 'spAtk' | 'spDef' | 'speed';

export interface StatBlock {
  hp?: number;
  atk?: number;
  def?: number;
  spAtk?: number;
  spDef?: number;
  speed?: number;
}

export interface ParsedPokemonSheet {
  species: string;
  nickname?: string;
  level: number;
  types: PokemonType[];
  potency: PotencyTier;
  quality: number;
  ivTotal: number;
  ivs?: StatBlock;
  baseStats?: StatBlock;
  refino?: StatBlock;
  refinoTotal?: number;
  note?: number | null;
  noteLabel?: string;
  isShiny: boolean;
  isLegendary: boolean;
  isOutland?: boolean;
  isMega?: boolean;
  isStarter?: boolean;
  zMove?: {
    type: PokemonType;
    category: 'F' | 'E';
    isStarterHalf?: boolean;
  } | null;
  hasAoE?: boolean;
  hasAo2?: boolean;
  powerPvE?: number;
  powerPvP?: number;
  combatHp?: number;
  source?: 'dom' | 'manual';
  detectedAt: number;
}

export type PokemonVerdict =
  | 'GUARDAR_TREINAR'
  | 'VENDER_MERCADO'
  | 'SACRIFICIO'
  | 'OFERENDA'
  | 'NPC';

export interface PokemonSpeedInfo {
  skillDiscountPct: number;
  move600CooldownSec: number;
  investidaSec: number;
  attackIntervalSec: number;
}

export interface PokemonAnalysis {
  verdict: PokemonVerdict;
  verdictLabel: string;
  verdictColor: 'emerald' | 'sky' | 'amber' | 'violet' | 'slate';
  reasons: string[];
  warnings: string[];
  multiplier: number;
  qualityLabel: string;
  ivTotal: number;
  ivPct: number;
  marketEligible: boolean;
  marketCurrencyRule: 'GEMAS_ONLY' | 'COINS_OR_GEMAS' | 'NOT_ELIGIBLE';
  canUseInBattle: boolean;
  sacrificePoints: number | null;
  speedInfo: PokemonSpeedInfo | null;
}

export type NpcItemId =
  | 'small_potion'
  | 'great_potion'
  | 'ultra_potion'
  | 'hyper_potion'
  | 'ultimate_potion'
  | 'golden_potion'
  | 'revive'
  | 'max_revive'
  | 'poke_ball'
  | 'great_ball'
  | 'super_ball'
  | 'ultra_ball';

export type NpcItemCategory = 'potion' | 'revive' | 'ball';

export interface RestockItemRule {
  itemId: NpcItemId;
  enabled: boolean;
  minStock: number;
  targetStock: number;
}

export interface AccountAutomationConfig {
  autoRecoverEnabled: boolean;
  autoBuyEnabled: boolean;
  pinnedHuntName: string;
  maxGoldToSpend: number;
  minGoldToKeep: number;
  maxDeathsIn5Min: number;
  items: RestockItemRule[];
}

export interface AutomationLogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'action' | 'warn' | 'error';
  message: string;
}

export interface HuntCatalogEntry {
  slug: string;
  nome: string;
  nivel: number;
}

export interface AccountAutomationRuntime {
  phase: 'idle' | 'healing' | 'buying' | 'returning' | 'paused_loop';
  wsConnected: boolean;
  lastKnownHunt: string | null;
  lastKnownHuntSlug: string | null;
  availableHunts: HuntCatalogEntry[];
  goldSpentSession: number;
  recoveriesCount: number;
  recentDeathTimestamps: number[];
  lastRunAt: number;
  logs: AutomationLogEntry[];
}

export type InventorySnapshot = Partial<Record<NpcItemId, number>>;

export type LivePlatform = 'twitch' | 'kick';
export type LiveBonusKind = 'xp' | 'captura' | 'shiny';

export interface LiveOfficialChannel {
  platform: LivePlatform;
  handle: string;
  name: string;
  isLive: boolean;
  pointsActive: boolean;
  viewers: number;
  url: string;
}

export interface LivePlatformSnapshot {
  platform: LivePlatform;
  linked: boolean;
  login: string | null;
  bonusPct: number;
  bonusExpiresAt: Record<LiveBonusKind, number>;
  rewardCosts: Record<LiveBonusKind, number>;
  officials: LiveOfficialChannel[];
}

export interface LiveBonusSnapshot {
  twitch: LivePlatformSnapshot | null;
  kick: LivePlatformSnapshot | null;
}

export interface AccountTelemetry {
  trainerLevel: number | null;
  currentGold: number | null;
  inventory: InventorySnapshot;
  liveBonuses: LiveBonusSnapshot;
  huntName: string | null;
  huntSlug: string | null;
  huntLevel: number | null;
  xpPerHour: number | null;
  goldPerHour: number | null;
  killsPerHour: number | null;
  seasonalDayName: string | null;
  seasonalType: PokemonType | null;
  inPokemonCenter: boolean;
  disconnected: boolean;
  shiniesSeenSession: number | null;
  shiniesCaughtSession: number | null;
  updatedAt: number;
}

export interface LiveChannelPreference {
  favorite?: boolean;
  points?: number;
}

export interface LiveViewerSettings {
  compactMode: boolean;
  muted: boolean;
}

export interface SystemMetrics {
  cpuPercent: number;
  totalMemoryMb: number;
  openAccountsCount: number;
}

export interface AccountConfig {
  id: string;
  name: string;
  manualLevel: number;
  hasVip: boolean;
  activePokemonTypes: PokemonType[];
  automation: AccountAutomationConfig;
  liveChannelPrefs?: Record<string, LiveChannelPreference>;
}

export interface AccountRuntimeState {
  config: AccountConfig;
  telemetry: AccountTelemetry;
  automationRuntime: AccountAutomationRuntime;
  lastPokemon: ParsedPokemonSheet | null;
  pokemonHistory: ParsedPokemonSheet[];
  status: 'hunting' | 'center' | 'disconnected' | 'idle';
  isLoaded: boolean;
  memoryMb: number | null;
}

export interface CoachTip {
  id: string;
  title: string;
  detail: string;
  severity: 'info' | 'action' | 'warn' | 'critical';
}

export interface ResetTimerInfo {
  id: string;
  label: string;
  scheduleLabel: string;
  remainingMs: number;
  isUrgent: boolean;
  statusNote?: string;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'error';

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  latestVersion: string | null;
  downloadProgress: number;
  releaseUrl: string | null;
  canSelfReplace: boolean;
  stagedExePath: string | null;
  autoInstallCountdownSec: number | null;
  errorMessage: string | null;
  lastCheckedAt: number | null;
}

export type CoachAiProvider = 'local' | 'gemini' | 'openai' | 'ollama';

export interface CoachAiConfig {
  provider: CoachAiProvider;
  model: string;
  ollamaUrl: string;
  hasApiKey: boolean;
}

export interface CoachChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: string[];
  engineLabel?: string;
  timestamp: number;
}

export interface AppSettings {
  pokeidleUrl: string;
  theme: ThemeMode;
  minimizeToTray: boolean;
  alertNotifications: boolean;
  autoUpdateEnabled: boolean;
  autoRestartOnUpdate: boolean;
  novatoMedianLevel: number;
  ai: CoachAiConfig;
  liveViewer: LiveViewerSettings;
}

export interface PersistedConfig {
  accounts: AccountConfig[];
  settings: AppSettings;
  aiSecretEnc?: string;
}

export type DrawerTab = 'coach' | 'pokemon' | 'auto' | 'lives' | 'types' | 'timers';

export type WorkspaceSection =
  | 'dashboard'
  | 'activity'
  | 'auto'
  | 'coach'
  | 'twitch'
  | 'kick'
  | 'settings';

export interface ShellLayout {
  activeTab: WorkspaceSection | string;
  selectedAccountId: string;
  sidebarCollapsed: boolean;
  drawerOpen: boolean;
  drawerTab: DrawerTab;
}

export interface AppState {
  accounts: AccountRuntimeState[];
  settings: AppSettings;
  layout: ShellLayout;
  update: UpdateState;
  systemMetrics: SystemMetrics;
}
