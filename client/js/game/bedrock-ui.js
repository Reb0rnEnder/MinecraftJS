// Decodes the Bedrock HUD textures (bedrock-icons.js) once and uploads them as GPU textures for the
// touch overlay. Nothing here touches the Java asset tree: the 1.8.9 textures stay untouched.
import { decodePng } from '../util/png.js';
import { BEDROCK_ICONS } from './bedrock-icons.js';

let cache = null;

function decodeBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bedrockTextures(device) {
  if (cache || !device) return cache || {};
  cache = {};
  const make = (img, filter = 'linear') => device.createTexture({ width: img.width, height: img.height, data: img.data, filter, wrap: 'clamp' });
  for (const [name, b64] of Object.entries(BEDROCK_ICONS)) {
    try {
      const img = decodePng(decodeBase64(b64));
      // Bedrock's HUD buttons are 80% opaque. Some wiki exports bake the plate at full alpha while
      // others already carry 204, so clamp the alpha in the pixels themselves: every button then
      // blends into the world identically, with no per-draw tint maths.
      if (!name.startsWith('joystick')) {
        for (let i = 3; i < img.data.length; i += 4) if (img.data[i] > 204) img.data[i] = 204;
      }
      // The Bedrock icons are anti-aliased art, so they sample linearly
      cache[name] = make(img);
    } catch (e) { console.warn('Bad Bedrock texture', name, e.message); }
  }
  return cache;
}
