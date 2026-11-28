// Microsoft account -> Minecraft Java login (OAuth device code flow) and the Mojang session handshake
// used to join online-mode servers.
//
//   Microsoft (login.live.com device code) -> Xbox Live user token -> XSTS token
//   -> api.minecraftservices.com login_with_xbox -> Minecraft access token + profile
//
// The OAuth client id defaults to the public Minecraft (Nintendo Switch) title id that open source
// launchers use for device-code sign in; set MSA_CLIENT_ID to use your own registered application.
const crypto = require('crypto');

const CLIENT_ID = process.env.MSA_CLIENT_ID || '00000000441cc96b';
const SCOPE = 'service::user.auth.xboxlive.com::MBI_SSL';

async function postForm(url, params) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
  const text = await r.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { error: 'bad_response', error_description: text.slice(0, 200) }; }
  return { status: r.status, json };
}

async function postJson(url, body, headers = {}) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', ...headers }, body: JSON.stringify(body) });
  const text = await r.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch (e) { json = {}; }
  return { status: r.status, json, headers: r.headers };
}

class AuthError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

// Step 1: ask Microsoft for a device code the user enters at verification_uri
async function startDeviceCode() {
  const { json } = await postForm('https://login.live.com/oauth20_connect.srf', { client_id: CLIENT_ID, scope: SCOPE, response_type: 'device_code' });
  if (!json.device_code) throw new AuthError(json.error_description || 'Could not start Microsoft sign in', json.error);
  return { userCode: json.user_code, deviceCode: json.device_code, verificationUri: json.verification_uri, interval: json.interval || 5, expiresIn: json.expires_in || 900 };
}

// Step 2: poll until the user has signed in. Returns null while pending.
async function pollDeviceCode(deviceCode) {
  const { json } = await postForm('https://login.live.com/oauth20_token.srf', {
    client_id: CLIENT_ID, device_code: deviceCode, grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
  });
  if (json.error === 'authorization_pending' || json.error === 'slow_down') return null;
  if (json.error === 'expired_token') throw new AuthError('The sign in code expired. Please try again.', json.error);
  if (json.error === 'authorization_declined') throw new AuthError('Sign in was cancelled.', json.error);
  if (!json.access_token) throw new AuthError(json.error_description || 'Microsoft sign in failed', json.error);
  return minecraftLogin(json.access_token, json.refresh_token);
}

// Exchange a stored Microsoft refresh token for fresh tokens
async function refresh(refreshToken) {
  const { json } = await postForm('https://login.live.com/oauth20_token.srf', {
    client_id: CLIENT_ID, refresh_token: refreshToken, grant_type: 'refresh_token', scope: SCOPE,
  });
  if (!json.access_token) throw new AuthError('Your Microsoft session expired. Please sign in again.', json.error || 'refresh_failed');
  return minecraftLogin(json.access_token, json.refresh_token || refreshToken);
}

const XSTS_ERRORS = {
  2148916233: 'This Microsoft account has no Xbox profile. Sign in once at minecraft.net to create one.',
  2148916235: 'Xbox Live is not available in your country.',
  2148916236: 'This account needs adult verification on the Xbox website.',
  2148916237: 'This account needs adult verification on the Xbox website.',
  2148916238: 'This is a child account; it must be added to a Microsoft family by an adult.',
};

async function minecraftLogin(msaToken, refreshToken) {
  const xbl = await postJson('https://user.auth.xboxlive.com/user/authenticate', {
    Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 't=' + msaToken },
    RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT',
  }, { 'x-xbl-contract-version': '1' });
  if (!xbl.json.Token) throw new AuthError('Xbox Live sign in failed (HTTP ' + xbl.status + ')', 'xbl');

  const xsts = await postJson('https://xsts.auth.xboxlive.com/xsts/authorize', {
    Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.json.Token] },
    RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT',
  }, { 'x-xbl-contract-version': '1' });
  if (!xsts.json.Token) {
    const msg = XSTS_ERRORS[xsts.json.XErr] || 'Xbox Live authorization failed (HTTP ' + xsts.status + (xsts.json.XErr ? ', ' + xsts.json.XErr : '') + ')';
    throw new AuthError(msg, 'xsts');
  }
  const uhs = xsts.json.DisplayClaims.xui[0].uhs;

  const mc = await postJson('https://api.minecraftservices.com/authentication/login_with_xbox', { identityToken: `XBL3.0 x=${uhs};${xsts.json.Token}` });
  if (!mc.json.access_token) throw new AuthError('Minecraft services rejected the Xbox token (HTTP ' + mc.status + ')', 'mc_login');

  const pr = await fetch('https://api.minecraftservices.com/minecraft/profile', { headers: { authorization: 'Bearer ' + mc.json.access_token } });
  if (pr.status === 404) throw new AuthError("This Microsoft account doesn't own Minecraft: Java Edition.", 'no_profile');
  const profile = await pr.json();
  if (!profile.id) throw new AuthError('Could not load the Minecraft profile (HTTP ' + pr.status + ')', 'profile');
  const skin = (profile.skins || []).find((k) => k.state === 'ACTIVE') || (profile.skins || [])[0];
  return {
    type: 'microsoft',
    name: profile.name,
    skinUrl: skin ? skin.url : null,
    slim: !!(skin && skin.variant === 'SLIM'),
    uuid: profile.id,
    accessToken: mc.json.access_token,
    expiresAt: Date.now() + (mc.json.expires_in || 86400) * 1000,
    refreshToken,
  };
}

async function socialPrivileges(accessToken) {
  if(typeof accessToken!=='string'||!accessToken.trim())throw new AuthError('Missing Minecraft session','session');
  const response=await fetch('https://api.minecraftservices.com/privileges',{signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer '+accessToken,accept:'application/json'}});
  if(!response.ok)throw new AuthError('Could not load account privileges (HTTP '+response.status+')','privileges');
  const data=await response.json();if(!data.privileges||typeof data.privileges!=='object')throw new AuthError('Invalid account privileges response','privileges');
  return Object.fromEntries(['onlineChat','multiplayerServer','multiplayerRealms','telemetry'].map(name=>[name,data.privileges[name]?.enabled===true]));
}

// Target-native SocialInteractionsService route. Minecraft access token only;
// it remains in the Authorization header and is never included in a URL.
async function blockedProfiles(accessToken) {
  if(typeof accessToken!=='string'||!accessToken.trim())throw new AuthError('Missing Minecraft session', 'session');
  const response=await fetch('https://api.minecraftservices.com/privacy/blocklist',{signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer '+accessToken,accept:'application/json'}});
  if(!response.ok)throw new AuthError('Could not load the account block list (HTTP '+response.status+')','blocklist');
  const data=await response.json();
  if(!Array.isArray(data.blockedProfiles)||data.blockedProfiles.some(uuid=>typeof uuid!=='string'||!(/^[0-9a-f]{32}$/i.test(uuid)||/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uuid))))throw new AuthError('Invalid account block list response','blocklist');
  return data.blockedProfiles;
}

// player/report: forwards the client's AbuseReportRequest JSON; HTTP errors keep the service's error text and status
async function reportAbuse(accessToken,body) {
  if(typeof accessToken!=='string'||!accessToken.trim())throw new AuthError('Missing Minecraft session', 'session');
  if(typeof body!=='string'||body.length>200000)throw new AuthError('Invalid report','report');
  const response=await fetch('https://api.minecraftservices.com/player/report',{method:'POST',signal:AbortSignal.timeout(20000),headers:{authorization:'Bearer '+accessToken,'content-type':'application/json',accept:'application/json'},body});
  if(response.ok)return;
  let data=null;try{data=await response.json();}catch{}
  const e=new AuthError(data?.errorMessage||data?.error||'Status: '+response.status,'report');e.status=response.status;throw e;
}

// player/certificates: the account's chat signing key pair, signed by Mojang (keyPair PEMs, publicKeySignatureV2,
// expiresAt, refreshedAfter)
async function certificates(accessToken) {
  if(typeof accessToken!=='string'||!accessToken.trim())throw new AuthError('Missing Minecraft session', 'session');
  const response=await fetch('https://api.minecraftservices.com/player/certificates',{method:'POST',signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer '+accessToken,accept:'application/json'}});
  if(!response.ok)throw new AuthError('Could not load the chat signing key (HTTP '+response.status+')','certificates');
  const data=await response.json();
  if(typeof data?.keyPair?.privateKey!=='string'||typeof data?.keyPair?.publicKey!=='string'||typeof data.publicKeySignatureV2!=='string')throw new AuthError('Invalid chat signing key response','certificates');
  return {keyPair:{privateKey:data.keyPair.privateKey,publicKey:data.keyPair.publicKey},publicKeySignatureV2:data.publicKeySignatureV2,expiresAt:data.expiresAt,refreshedAfter:data.refreshedAfter};
}

// ------------------------------------------------------------------ profile, skins and capes

function sessionHeaders(accessToken) {
  if (typeof accessToken !== 'string' || !accessToken.trim()) throw new AuthError('Missing Minecraft session', 'session');
  return { authorization: 'Bearer ' + accessToken, accept: 'application/json' };
}

async function readProfileResponse(response, what) {
  // Mojang's equip/reset endpoints answer 204 No Content after applying the change.
  if (response.status === 204) return null;
  let data = {};
  try { data = await response.json(); } catch (e) { data = {}; }
  if (response.status === 401 || response.status === 403) throw new AuthError('Your Microsoft session expired. Sign in again.', 'session');
  if (!response.ok) throw new AuthError('Could not ' + what + ' (HTTP ' + response.status + ')' + (data.errorMessage ? ': ' + data.errorMessage : ''), 'profile');
  if (!data.id) throw new AuthError('Invalid Minecraft profile response', 'profile');
  return data;
}

async function profile(accessToken) {
  const r = await fetch('https://api.minecraftservices.com/minecraft/profile', {
    headers: sessionHeaders(accessToken), signal: AbortSignal.timeout(15000),
  });
  return readProfileResponse(r, 'load the Minecraft profile');
}

function validSkinPng(png) {
  if (!Buffer.isBuffer(png) || png.length < 24 || png.length > 24576) throw new AuthError('Skin PNG must be 64x32 or 64x64 and at most 24 KB', 'skin');
  if (png[0] !== 0x89 || png.toString('latin1', 1, 4) !== 'PNG') throw new AuthError('Skin must be a PNG image', 'skin');
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  if (width !== 64 || (height !== 32 && height !== 64)) throw new AuthError('Skin PNG must be 64x32 or 64x64', 'skin');
}

async function setSkin(accessToken, variant, png) {
  validSkinPng(png);
  const form = new FormData();
  form.append('variant', variant === 'slim' ? 'slim' : 'classic');
  form.append('file', new Blob([png], { type: 'image/png' }), 'skin.png');
  const r = await fetch('https://api.minecraftservices.com/minecraft/profile/skins', {
    method: 'POST', headers: sessionHeaders(accessToken), body: form, signal: AbortSignal.timeout(30000),
  });
  return readProfileResponse(r, 'change the skin');
}

async function resetSkin(accessToken) {
  const r = await fetch('https://api.minecraftservices.com/minecraft/profile/skins/active', {
    method: 'DELETE', headers: sessionHeaders(accessToken), signal: AbortSignal.timeout(15000),
  });
  if (r.status === 204) return null;
  return readProfileResponse(r, 'reset the skin');
}

async function setCape(accessToken, capeId) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(String(capeId || ''))) throw new AuthError('Invalid cape id', 'cape');
  const r = await fetch('https://api.minecraftservices.com/minecraft/profile/capes/active', {
    method: 'PUT', headers: { ...sessionHeaders(accessToken), 'content-type': 'application/json' },
    body: JSON.stringify({ capeId: String(capeId) }), signal: AbortSignal.timeout(15000),
  });
  return readProfileResponse(r, 'change the cape');
}

async function hideCape(accessToken) {
  const r = await fetch('https://api.minecraftservices.com/minecraft/profile/capes/active', {
    method: 'DELETE', headers: sessionHeaders(accessToken), signal: AbortSignal.timeout(15000),
  });
  if (r.status === 204) return null;
  return readProfileResponse(r, 'hide the cape');}

// ------------------------------------------------------------------ session (online-mode join)

// Minecraft's "server hash": SHA-1 as a signed (two's complement) hex number
function serverHash(serverId, secret, publicKey) {
  const d = crypto.createHash('sha1').update(Buffer.from(serverId, 'latin1')).update(secret).update(publicKey).digest();
  const negative = (d[0] & 0x80) !== 0;
  if (negative) {
    let carry = 1;
    for (let i = d.length - 1; i >= 0; i--) { const v = (~d[i] & 0xff) + carry; d[i] = v & 0xff; carry = v >> 8; }
  }
  const hex = d.toString('hex').replace(/^0+/, '');
  return (negative ? '-' : '') + (hex || '0');
}

async function joinServer(accessToken, uuid, hash) {
  const r = await fetch('https://sessionserver.mojang.com/session/minecraft/join', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accessToken, selectedProfile: uuid.replace(/-/g, ''), serverId: hash }),
  });
  if (r.status === 204 || r.status === 200) return;
  let msg = '';
  try { const j = await r.json(); msg = j.errorMessage || j.error || ''; } catch (e) { /* empty body */ }
  if (r.status === 403) throw new AuthError('Invalid session (try signing in again). ' + msg, 'session');
  throw new AuthError('Could not join the server session (HTTP ' + r.status + ') ' + msg, 'session');
}

module.exports = { startDeviceCode, pollDeviceCode, refresh, serverHash, joinServer, blockedProfiles, socialPrivileges, certificates, reportAbuse, AuthError, profile, setSkin, resetSkin, setCape, hideCape };