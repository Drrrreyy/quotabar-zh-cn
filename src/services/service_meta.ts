import type { TrayServiceName } from './tray_visibility';

export interface ServiceMeta {
  id: TrayServiceName;
  label: string;
  shortLabel: string;
  initials: string;
  trayLabel: string;
  accent: string;
  connectedHint?: string;
  disconnectedHint: string;
}

export const SERVICES: TrayServiceName[] = ['claude', 'codex', 'cursor', 'antigravity'];

export const SERVICE_META: Record<TrayServiceName, ServiceMeta> = {
  claude: {
    id: 'claude',
    label: 'Claude',
    shortLabel: 'Claude',
    initials: 'C',
    trayLabel: 'Claude 菜单栏',
    accent: '#d97757',
    disconnectedHint: '需要登录 Claude Code',
  },
  codex: {
    id: 'codex',
    label: 'Codex',
    shortLabel: 'Codex',
    initials: 'Co',
    trayLabel: 'Codex 菜单栏',
    accent: '#10A37F',
    disconnectedHint: '需要登录 Codex App 或 CLI',
  },
  cursor: {
    id: 'cursor',
    label: 'Cursor',
    shortLabel: 'Cursor',
    initials: 'Cu',
    trayLabel: 'Cursor 菜单栏',
    accent: '#5B5BD6',
    disconnectedHint: '需要登录 Cursor 或设置 CURSOR_SESSION_TOKEN',
  },
  antigravity: {
    id: 'antigravity',
    label: 'Antigravity',
    shortLabel: 'Anti',
    initials: 'Ag',
    trayLabel: 'Antigravity 菜单栏',
    accent: '#0A84FF',
    connectedHint: '预览',
    disconnectedHint: '配额跟踪尚未支持，请查看面板',
  },
};
