import { encodeUtf8 } from '../util/utf8.js';

// Clientbound 0x07 profile frame: byte 0x07, 8-bit channel length + UTF-8 name,
// 16-bit big-endian payload length, then the skin_v1/cape_v1 payload.
export function profileFrame(channel, payload) {
  const name = encodeUtf8(channel);
  const out = new Uint8Array(1 + 1 + name.length + 2 + payload.length);
  out[0] = 0x07;
  out[1] = name.length;
  out.set(name, 2);
  const at = 2 + name.length;
  out[at] = (payload.length >>> 8) & 255;
  out[at + 1] = payload.length & 255;
  out.set(payload, at + 2);
  return out;
}

// A skin frame is always sent (preset 0 is the default Steve); a cape frame is only sent
// when the player actually has one, so a server/Mojang cape is not explicitly cleared.
export function eaglerProfileFrames(profile, defaultSkin) {
  const skin = profile && profile.skin ? profile.skin : defaultSkin;
  const frames = [profileFrame('skin_v1', skin)];
  if (profile && profile.cape) frames.push(profileFrame('cape_v1', profile.cape));
  return frames;
}
