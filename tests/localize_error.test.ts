import { describe, expect, test } from 'vitest';
import { localizeErrorMessage } from '../src/services/localize_error';

describe('localizeErrorMessage', () => {
  test.each([
    [
      'Cursor not configured. Open Cursor and sign in, or set CURSOR_SESSION_TOKEN.',
      'Cursor 尚未配置，请打开 Cursor 登录，或设置 CURSOR_SESSION_TOKEN。',
    ],
    [
      'Could not find the Codex home directory',
      '找不到 Codex 配置目录。',
    ],
    [
      'OAuth token not configured for this OS. Set CLAUDE_CODE_OAUTH_TOKEN.',
      '当前系统尚未配置 Claude OAuth 登录信息，请设置 CLAUDE_CODE_OAUTH_TOKEN。',
    ],
  ])('translates known backend errors', (source, expected) => {
    expect(localizeErrorMessage(source)).toBe(expected);
  });

  test('translates known prefixes while retaining diagnostic details', () => {
    expect(localizeErrorMessage('Codex weekly quota task failed: worker cancelled')).toBe(
      'Codex 每周额度任务失败：worker cancelled',
    );
  });

  test('adds Chinese context to unknown backend errors', () => {
    expect(localizeErrorMessage('unexpected provider response')).toBe(
      '服务返回错误：unexpected provider response',
    );
  });

  test('handles whitespace-only messages', () => {
    expect(localizeErrorMessage('   ')).toBe('未知错误。');
  });
});
