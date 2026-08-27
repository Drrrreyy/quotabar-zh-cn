import { describe, expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import TrayToggles, { type TrayToggleEntry } from '../src/components/TrayToggles';

function entry(
  service: TrayToggleEntry['service'],
  label: string,
  enabled: boolean,
  canDisable: boolean,
  connected: boolean,
  disconnectedHint: string,
): TrayToggleEntry {
  return { service, label, enabled, canDisable, connected, disconnectedHint };
}

describe('TrayToggles', () => {
  test('tray status text is separate from the switch control', () => {
    const html = renderToStaticMarkup(
      <TrayToggles
        entries={[
          entry('claude', 'Claude 菜单栏', true, true, true, '需要登录 Claude Code'),
          entry('codex', 'Codex 菜单栏', true, true, false, '需要登录 Codex App 或 CLI'),
        ]}
        onToggle={() => {}}
      />,
    );

    expect(html).toContain('<div class="dock-toggle tray-toggle">');
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-label="Claude 菜单栏 开关"');
    expect(html).toContain('aria-label="Codex 菜单栏 开关"');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain('<label class="dock-toggle tray-toggle"');
    expect(html).toContain('需要登录 Codex App 或 CLI');
  });

  test('disables the only remaining enabled tray toggle', () => {
    const html = renderToStaticMarkup(
      <TrayToggles
        entries={[
          entry('claude', 'Claude 菜单栏', true, false, true, '需要登录 Claude Code'),
          entry('codex', 'Codex 菜单栏', false, true, false, '需要登录 Codex App 或 CLI'),
        ]}
        onToggle={() => {}}
      />,
    );

    expect(html).toContain('aria-label="Claude 菜单栏 开关"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('disabled=""');
  });
});
