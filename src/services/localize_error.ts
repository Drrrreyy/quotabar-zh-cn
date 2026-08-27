const EXACT_MESSAGES: Record<string, string> = {
  "Codex not configured. Please run 'codex' to login.": "Codex 尚未配置，请在终端运行 'codex' 登录。",
  "Token expired. Please run 'codex' to re-login.": "Codex 登录已过期，请在终端运行 'codex' 重新登录。",
  'Could not find the Codex home directory': '找不到 Codex 配置目录。',
  'Could not find home directory': '找不到用户目录。',
  'No id_token found in auth.json': 'auth.json 中没有 id_token。',
  'No access_token found in auth.json': 'auth.json 中没有 access_token。',
  'Failed to decode JWT token': '无法解析 JWT 登录令牌。',
  'Could not resolve Cursor storage path': '找不到 Cursor 的本地配置目录。',
  'Cursor not configured. Open Cursor and sign in, or set CURSOR_SESSION_TOKEN.':
    'Cursor 尚未配置，请打开 Cursor 登录，或设置 CURSOR_SESSION_TOKEN。',
  'WorkosCursorSessionToken not found in state.vscdb. Re-login to Cursor or set CURSOR_SESSION_TOKEN.':
    'Cursor 的本地会话信息不存在，请重新登录 Cursor，或设置 CURSOR_SESSION_TOKEN。',
  'Cursor session token has unexpected format. Re-login to Cursor.':
    'Cursor 会话信息格式异常，请重新登录 Cursor。',
  'Cursor session expired. Re-open Cursor and sign in.': 'Cursor 会话已过期，请重新打开 Cursor 并登录。',
  'Cursor API returned no usage fields.': 'Cursor API 没有返回用量字段。',
  'OAuth token not found. Please login to Claude Code or set CLAUDE_CODE_OAUTH_TOKEN.':
    '找不到 Claude OAuth 登录信息，请登录 Claude Code，或设置 CLAUDE_CODE_OAUTH_TOKEN。',
  'OAuth token not configured for this OS. Set CLAUDE_CODE_OAUTH_TOKEN.':
    '当前系统尚未配置 Claude OAuth 登录信息，请设置 CLAUDE_CODE_OAUTH_TOKEN。',
  'Claude OAuth token expired or invalid. Please re-login to Claude Code, then click Refresh.':
    'Claude OAuth 登录已过期或无效，请重新登录 Claude Code 后点击刷新。',
  'Quota tracking arrives when Google ships a stable usage API.':
    'Google 提供稳定的用量 API 后才能跟踪配额。',
};

const PREFIXES: Array<[string, string]> = [
  ['Network error: ', '网络错误：'],
  ['API error: ', 'API 错误：'],
  ['Failed to read auth.json: ', '无法读取 auth.json：'],
  ['Failed to parse auth.json: ', '无法解析 auth.json：'],
  ['Failed to inspect auth.json: ', '无法检查 auth.json：'],
  ['Failed to read state.vscdb: ', '无法读取 Cursor 本地状态文件：'],
  ['Failed to parse response: ', '无法解析响应：'],
  ['Failed to read response body: ', '无法读取响应内容：'],
  ['Cursor API error: ', 'Cursor API 错误：'],
  ['Failed to parse Cursor response: ', '无法解析 Cursor 响应：'],
  ['Codex weekly quota task failed: ', 'Codex 每周额度任务失败：'],
];

export function localizeErrorMessage(message: string): string {
  const trimmed = message.trim();
  if (!trimmed) return '未知错误。';
  const exact = EXACT_MESSAGES[trimmed];
  if (exact) return exact;
  for (const [prefix, localizedPrefix] of PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      return `${localizedPrefix}${trimmed.slice(prefix.length)}`;
    }
  }
  return `服务返回错误：${trimmed}`;
}
