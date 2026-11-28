// Auto Login for offline-mode ("cracked") servers.
// A /login or /register command typed in chat is remembered per server + account name.
// The original command is kept so a registration form still works, while /login is sent on
// the next join. Storage is opt-in and only ever lives in this browser's settings store.
import { platform } from '../platform/platform.js';
import { C } from '../net/packets.js';
import { tr } from '../gui/i18n.js';
import { entryCommand, fallbackCommand, maskedCommand, normalizeCommand, parseLoginCommand } from './auto-login-command.js';

const KEY = 'minecraftjs.autologin';
const ENABLED_KEY = 'minecraftjs.autologin.enabled';
const DELAY_KEY = 'minecraftjs.autologin.delay';
export const MAX_COMMAND = 256;
const DEFAULT_DELAY = 1500;
const MAX_ATTEMPTS = 2;

let timer = null;
let promptTimer = null;
let generation = 0;
let session = null;
let attempts = 0;
let lastPromptAt = 0;

export { maskedCommand, normalizeCommand };

function readStore() {
  try {
    const data = JSON.parse(platform().loadSetting(KEY) || '{}');
    if (!Array.isArray(data.entries)) return { version: 2, entries: [] };
    const entries = data.entries.filter((e) => e && e.server && e.account && (e.command || e.login)).map((e) => {
      const parsed = parseLoginCommand(e.command, MAX_COMMAND);
      return {
        ...e,
        mode: e.mode || (parsed ? parsed.mode : 'login'),
        login: e.login || (parsed ? parsed.login : e.command),
      };
    });
    return { version: 2, entries };
  } catch (e) {
    return { version: 2, entries: [] };
  }
}

function writeStore(store) {
  platform().saveSetting(KEY, JSON.stringify(store));
}

function pairKey(server, account) {
  return String(server || '').trim().toLowerCase() + '\u0000' + String(account || '').trim().toLowerCase();
}

export function entryKey(entry) {
  return pairKey(entry.server, entry.account);
}

function serverName(addr) {
  if (!addr) return '';
  const host = String(addr.host || '').trim();
  if (!host) return '';
  return addr.port ? host + ':' + addr.port : host;
}

// Storage is opt-in: no command is captured or sent until the user turns it on.
export function autoLoginEnabled() {
  return platform().loadSetting(ENABLED_KEY) === 'true';
}

export function setAutoLoginEnabled(on) {
  platform().saveSetting(ENABLED_KEY, on ? 'true' : 'false');
  if (!on) cancelAutoLogin();
}

export function autoLoginDelay() {
  const n = Number(platform().loadSetting(DELAY_KEY));
  return Number.isFinite(n) && n > 0 ? Math.min(15000, Math.max(500, n)) : DEFAULT_DELAY;
}

export function setAutoLoginDelay(ms) {
  platform().saveSetting(DELAY_KEY, String(Math.min(15000, Math.max(500, Number(ms) || DEFAULT_DELAY))));
}

// The server and account a command typed or shown now belongs to. The account record is the
// stable name (an in-game display name can differ for Microsoft accounts), with the join name
// as a fallback for offline accounts that have no record yet.
export function currentPair(game) {
  const server = serverName(game.serverAddress || null);
  const account = String(game.accounts?.active()?.name || game.username || '').trim();
  return { key: pairKey(server, account), server, account };
}

export function listAutoLogins() {
  return readStore().entries
    .slice()
    .sort((a, b) => (a.server + '\u0000' + a.account).localeCompare(b.server + '\u0000' + b.account));
}

export function findAutoLogin(server, account) {
  const key = pairKey(server, account);
  return readStore().entries.find((e) => entryKey(e) === key) || null;
}

export function currentAutoLogin(game) {
  const pair = currentPair(game);
  if (!pair.server) return null;
  return findAutoLogin(pair.server, pair.account)
    || (game.username ? findAutoLogin(pair.server, game.username) : null)
    || null;
}

// Kept for callers that only need the /login form.
export function normalizeCommandText(text) {
  return normalizeCommand(text, MAX_COMMAND);
}

export function saveAutoLogin(server, account, text) {
  server = String(server || '').trim();
  account = String(account || '').trim();
  const parsed = parseLoginCommand(text, MAX_COMMAND);
  if (!server || !account || !parsed) return null;
  const store = readStore();
  const key = pairKey(server, account);
  let entry = store.entries.find((e) => entryKey(e) === key);
  if (entry) {
    Object.assign(entry, { command: parsed.command, login: parsed.login, mode: parsed.mode, updatedAt: Date.now() });
  } else {
    entry = { server, account, command: parsed.command, login: parsed.login, mode: parsed.mode, updatedAt: Date.now() };
    store.entries.push(entry);
  }
  writeStore(store);
  return entry;
}

export function removeAutoLogin(server, account) {
  const store = readStore();
  const key = pairKey(server, account);
  const before = store.entries.length;
  store.entries = store.entries.filter((e) => entryKey(e) !== key);
  if (store.entries.length === before) return false;
  writeStore(store);
  return true;
}

export function captureAutoLogin(game, text) {
  if (!autoLoginEnabled()) return null;
  const parsed = parseLoginCommand(text, MAX_COMMAND);
  if (!parsed) return null;
  const pair = currentPair(game);
  return pair.server && pair.account ? saveAutoLogin(pair.server, pair.account, text) : null;
}

export function cancelAutoLogin() {
  generation++;
  session = null;
  attempts = 0;
  if (timer !== null) { clearTimeout(timer); timer = null; }
  if (promptTimer !== null) { clearTimeout(promptTimer); promptTimer = null; }
}

function send(game, command) {
  if (!command) return false;
  game.send(C.chat(command));
  return true;
}

export function scheduleAutoLogin(game) {
  cancelAutoLogin();
  if (!autoLoginEnabled()) return;
  const entry = currentAutoLogin(game);
  if (!entry || !game.inWorld) return;
  const conn = game.conn;
  const gen = generation;
  session = { conn, entry };
  attempts = 0;
  timer = setTimeout(() => {
    timer = null;
    if (gen !== generation || game.conn !== conn || !game.inWorld) return;
    send(game, entryCommand(entry));
    attempts = 1;
    timer = setTimeout(() => {
      timer = null;
      if (gen !== generation || game.conn !== conn || !game.inWorld || attempts >= MAX_ATTEMPTS) return;
      send(game, entryCommand(entry));
      attempts++;
    }, autoLoginDelay() * 2);
    if (game.hud) game.hud.addChat('\u00a7a' + tr('minecraftjs.autologin.sent'), null, true);
  }, autoLoginDelay());
}

// Server chat tells us whether the login succeeded or the server wants another command. This
// also covers a server that logs the player out mid-session (no new join packet is sent).
export function observeServerChat(game, text) {
  if (!session || session.conn !== game.conn || !autoLoginEnabled()) return;
  const line = String(text || '');
  if (!line) return;
  if (/logged in|login successful|successfully logged|you are now logged|authenticated|already logged/i.test(line)) {
    if (timer !== null) { clearTimeout(timer); timer = null; }
    return;
  }
  if (!/\/login|please log ?in|use \/login|type \/login|not logged in|need to log ?in|\/register|please register|use \/register|type \/register/i.test(line)) return;
  const now = Date.now();
  if (now - lastPromptAt < 1000) return;
  lastPromptAt = now;
  if (timer !== null) { clearTimeout(timer); timer = null; }
  if (promptTimer !== null) clearTimeout(promptTimer);
  const registerPrompt = /\/register|please register|use \/register|type \/register/i.test(line);
  const command = registerPrompt ? fallbackCommand(session.entry) : entryCommand(session.entry);
  const conn = session.conn;
  promptTimer = setTimeout(() => {
    promptTimer = null;
    if (!autoLoginEnabled() || game.conn !== conn || !game.inWorld) return;
    send(game, command);
  }, 400);
}
