// MinecraftJS extra "Log Errors to Chat": console errors / warnings and uncaught errors are copied into the local
// chat (never sent to the server). Messages from before the world loads wait until it has; a burst of the same line
// folds into one, and at most 10 lines a second are shown so an error thrown every frame cannot bury the chat.
const MAX_PER_SECOND = 10, MAX_PENDING = 20, MAX_LENGTH = 300;

const describe = (a) => {
  if (a instanceof Error) return a.message ? `${a.name}: ${a.message}` : String(a);
  if (a && typeof a === 'object') { try { return JSON.stringify(a); } catch { return String(a); } }
  return String(a);
};

export function installConsoleChat(game) {
  if (game._consoleChat) return game._consoleChat;
  const state = { pending: [], last: '', repeats: 0, second: 0, shown: 0, dropped: 0, busy: false };
  const show = (level, text) => {
    const now = Date.now(), sec = Math.floor(now / 1000);
    if (sec !== state.second) {
      if (state.dropped) game.hud.addChat(`§7[MinecraftJS] ${state.dropped} more console lines not shown`, null, true);
      state.second = sec; state.shown = 0; state.dropped = 0;
    }
    if (text === state.last) { state.repeats++; return; }
    if (state.repeats) game.hud.addChat(`§7(repeated ${state.repeats} more time${state.repeats === 1 ? '' : 's'})`, null, true);
    state.last = text; state.repeats = 0;
    if (state.shown++ >= MAX_PER_SECOND) { state.dropped++; return; }
    game.hud.addChat(`${level === 'error' ? '§c[Error]' : '§e[Warning]'} §r${text}`, null, true);
  };
  const ready = () => !!(game.inWorld && game.hud?.addChat);
  const post = (level, args) => {
    if (!game.settings?.logToChat || state.busy) return;
    let text = args.map(describe).join(' ').replace(/§/g, '').trim();
    if (!text) return;
    if (text.length > MAX_LENGTH) text = text.slice(0, MAX_LENGTH) + '…';
    if (!ready()) { if (state.pending.length < MAX_PENDING) state.pending.push([level, text]); return; }
    state.busy = true;
    try { show(level, text); } catch { /* the chat itself failed; the console still has it */ } finally { state.busy = false; }
  };
  for (const level of ['error', 'warn']) {
    const original = console[level].bind(console);
    console[level] = (...args) => { original(...args); post(level, args); };
  }
  globalThis.addEventListener?.('error', (e) => post('error', [e.error || e.message]));
  globalThis.addEventListener?.('unhandledrejection', (e) => post('error', [e.reason]));
  state.flush = () => {
    if (!state.pending.length || !ready()) return;
    if (!game.settings?.logToChat) { state.pending.length = 0; return; }
    const queued = state.pending.splice(0);
    state.busy = true;
    try { for (const [level, text] of queued) show(level, text); } catch { /* ignore */ } finally { state.busy = false; }
  };
  game._consoleChat = state;
  return state;
}
