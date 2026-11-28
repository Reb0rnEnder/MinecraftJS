// Parsing for saved auto-login commands. The original command is kept so a /register form
// still works on servers that require it, while /login is the default next-join command.
export function parseLoginCommand(text, maxLength = 100) {
  const command = String(text || '').trim().slice(0, maxLength);
  const match = command.match(/^\/(login|register)\s+(\S+)/i);
  if (!match) return null;
  return {
    command,
    mode: match[1].toLowerCase(),
    login: '/login ' + match[2],
  };
}

export function normalizeCommand(text, maxLength = 100) {
  const parsed = parseLoginCommand(text, maxLength);
  return parsed ? parsed.login : '';
}

export function entryCommand(entry) {
  if (!entry) return '';
  return entry.mode === 'register' && entry.login ? entry.login : entry.command || entry.login || '';
}

export function fallbackCommand(entry) {
  if (!entry) return '';
  return entry.mode === 'register' ? entry.command || entry.login || '' : entry.login || '';
}

export function maskedCommand(command) {
  const match = String(command || '').match(/^(\S+)\s+/);
  return match ? match[1] + ' ******' : String(command || '');
}
