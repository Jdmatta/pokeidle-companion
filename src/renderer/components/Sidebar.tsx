import {
  Activity,
  Bot,
  Home,
  Lock,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radio,
  Settings,
  Tv
} from 'lucide-react';
import { AccountRuntimeState, MAX_ACCOUNTS, ShellLayout } from '../../core/types';
import { PokeOrb } from './PokeOrb';

interface SidebarProps {
  accounts: AccountRuntimeState[];
  layout: ShellLayout;
  onSelectTab: (tab: string) => void;
  onAddAccount: () => void;
  onToggleCollapse: () => void;
}

function accountStatusDot(status: AccountRuntimeState['status']): string {
  switch (status) {
    case 'hunting':
      return 'bg-emerald-500';
    case 'center':
      return 'bg-amber-500';
    case 'disconnected':
      return 'bg-red-500 animate-pulse';
    default:
      return 'bg-[var(--color-faint)]';
  }
}

function accountSubLabel(acc: AccountRuntimeState): string {
  const lvl = acc.telemetry.trainerLevel ?? acc.config.manualLevel;
  const stateTxt =
    acc.status === 'hunting'
      ? 'Rodando'
      : acc.status === 'center'
        ? 'Centro'
        : acc.status === 'disconnected'
          ? 'Offline'
          : 'Pronta';
  const mem = acc.memoryMb ? ` · ${acc.memoryMb} MB` : '';
  return `${stateTxt} · Nv ${lvl}${mem}`;
}

export function Sidebar({
  accounts,
  layout,
  onSelectTab,
  onAddAccount,
  onToggleCollapse
}: SidebarProps) {
  const collapsed = layout.sidebarCollapsed;
  const canAdd = accounts.length < MAX_ACCOUNTS;

  const selectedAccount =
    accounts.find((a) => a.config.id === layout.selectedAccountId) ?? accounts[0];
  const twitchLiveCount =
    selectedAccount?.telemetry.liveBonuses.twitch?.officials.filter(
      (o) => o.isLive && o.pointsActive
    ).length ?? 0;
  const kickLiveCount =
    selectedAccount?.telemetry.liveBonuses.kick?.officials.filter(
      (o) => o.isLive && o.pointsActive
    ).length ?? 0;

  const navItems: Array<{ id: string; label: string; icon: typeof Home }> = [
    { id: 'dashboard', label: 'Início', icon: Home },
    { id: 'activity', label: 'Atividade', icon: Activity },
    { id: 'auto', label: 'Automação', icon: Bot },
    { id: 'coach', label: 'Coach IA', icon: MessageSquareText }
  ];

  return (
    <aside
      aria-label="Navegação principal"
      className={`h-full bg-sidebar border-r border-rule flex flex-col justify-between shrink-0 select-none transition-[width] duration-150 ${
        collapsed ? 'w-[56px]' : 'w-[216px]'
      }`}
    >
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-2.5 px-2 space-y-4">
        {/* Brand + Collapse */}
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center' : 'justify-between px-1.5'
          }`}
        >
          {!collapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <PokeOrb size="sm" tone="live" />
              <span className="text-[13px] font-semibold text-ink truncate">
                PokeIdle
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            title={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-ink hover-chip transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Main Workspace Nav */}
        <nav aria-label="Workspace" className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = layout.activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={item.label}
                aria-current={active ? 'page' : undefined}
                className={`w-full h-8 rounded-lg flex items-center gap-2.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                  collapsed ? 'justify-center px-0' : 'px-2.5'
                } ${
                  active
                    ? 'bg-chip text-ink'
                    : 'text-muted hover:text-ink hover:bg-wash'
                }`}
              >
                <Icon
                  className="w-4 h-4 shrink-0"
                  strokeWidth={1.75}
                  style={active ? { color: 'var(--color-accent-ink)' } : undefined}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Accounts Section */}
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 flex items-center justify-between text-[11px] text-subtle">
              <span>Minhas contas</span>
              <span className="font-mono-num">
                {accounts.length}/{MAX_ACCOUNTS}
              </span>
            </div>
          )}

          <div className="space-y-0.5">
            {accounts.map((acc) => {
              const active = layout.activeTab === acc.config.id;
              return (
                <button
                  key={acc.config.id}
                  type="button"
                  onClick={() => onSelectTab(acc.config.id)}
                  title={`${acc.config.name} — ${accountSubLabel(acc)}`}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer ${
                    collapsed ? 'h-9 justify-center px-0' : 'px-2.5 py-1.5 text-left'
                  } ${
                    active
                      ? 'bg-chip text-ink'
                      : 'text-muted hover:text-ink hover:bg-wash'
                  }`}
                >
                  <span className="relative shrink-0">
                    <PokeOrb
                      size="sm"
                      tone={
                        acc.status === 'disconnected'
                          ? 'critical'
                          : acc.status === 'center'
                            ? 'warn'
                            : acc.status === 'hunting'
                              ? 'live'
                              : 'neutral'
                      }
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-[var(--color-sidebar)] ${accountStatusDot(
                        acc.status
                      )}`}
                      aria-hidden="true"
                    />
                  </span>
                  {!collapsed && (
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-ink truncate leading-tight">
                        {acc.config.name}
                      </div>
                      <div className="text-[10.5px] font-mono-num text-subtle truncate leading-tight mt-0.5">
                        {accountSubLabel(acc)}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onAddAccount}
              disabled={!canAdd}
              title={
                canAdd
                  ? 'Adicionar conta isolada (máx. 4)'
                  : 'Limite de 4 contas atingido (regra da Wiki)'
              }
              className={`w-full h-8 rounded-lg flex items-center gap-2 text-[12px] transition-colors ${
                collapsed ? 'justify-center px-0' : 'px-2.5'
              } ${
                canAdd
                  ? 'text-subtle hover:text-ink hover:bg-wash cursor-pointer'
                  : 'text-subtle opacity-40 cursor-not-allowed'
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Nova conta</span>}
            </button>
          </div>
        </div>

        {/* Lives Section */}
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 text-[11px] text-subtle">Lives oficiais</div>
          )}

          <div className="space-y-0.5">
            {(
              [
                {
                  id: 'twitch',
                  label: 'Twitch',
                  icon: Tv,
                  liveCount: twitchLiveCount,
                  dotColor: 'bg-[#a855f7]'
                },
                {
                  id: 'kick',
                  label: 'Kick',
                  icon: Radio,
                  liveCount: kickLiveCount,
                  dotColor: 'bg-emerald-500'
                }
              ] as const
            ).map((p) => {
              const Icon = p.icon;
              const active = layout.activeTab === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectTab(p.id)}
                  title={`${p.label}${p.liveCount > 0 ? ` (${p.liveCount} ao vivo)` : ''}`}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full h-8 rounded-lg flex items-center justify-between text-[12.5px] font-medium transition-colors cursor-pointer ${
                    collapsed ? 'justify-center px-0' : 'px-2.5'
                  } ${
                    active
                      ? 'bg-chip text-ink'
                      : 'text-muted hover:text-ink hover:bg-wash'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className="w-4 h-4 shrink-0"
                      strokeWidth={1.75}
                      style={active ? { color: 'var(--color-accent-ink)' } : undefined}
                      aria-hidden="true"
                    />
                    {!collapsed && <span className="truncate">{p.label}</span>}
                  </span>
                  {!collapsed && p.liveCount > 0 && (
                    <span className="flex items-center gap-1 font-mono-num text-[10px] text-subtle">
                      <span>{p.liveCount}</span>
                      <span className={`w-1.5 h-1.5 rounded-full ${p.dotColor}`} aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Settings & Local Session */}
      <div className="p-2 border-t border-rule space-y-1">
        <button
          type="button"
          onClick={() => onSelectTab('settings')}
          title="Configurações"
          aria-current={layout.activeTab === 'settings' ? 'page' : undefined}
          className={`w-full h-8 rounded-lg flex items-center gap-2.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
            collapsed ? 'justify-center px-0' : 'px-2.5'
          } ${
            layout.activeTab === 'settings'
              ? 'bg-chip text-ink'
              : 'text-muted hover:text-ink hover:bg-wash'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          {!collapsed && <span>Configurações</span>}
        </button>

        {!collapsed && (
          <div className="px-2.5 py-1.5 rounded-lg bg-wash/60 flex items-center gap-2 text-[10.5px] text-subtle">
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <div className="min-w-0 leading-tight">
              <div className="text-muted font-medium truncate">Sessão local</div>
              <div className="truncate">Dados só neste PC</div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
