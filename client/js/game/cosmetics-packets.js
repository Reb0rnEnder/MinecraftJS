// Eaglercraft profile payloads (skin_v1 / cape_v1). Byte layouts follow the 1.8 client's
// SkinPackets and SkinConverter: a preset is type 0x01 + big-endian id, a custom skin is
// type 0x02 + slim flag + 64x64 A,R,G,B pixels, and a custom cape is type 0x02 + the
// 23x17 RGB area from SkinConverter.convertCape32x32RGBAto23x17RGB.

export const DEFAULT_SKIN_PACKET = new Uint8Array([0x01, 0, 0, 0, 0]);

export function presetPacket(id) {
  const n = Number(id) | 0;
  return new Uint8Array([0x01, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
}

// 0x02, slim, 64*64 A,R,G,B. Larger (HD) skins sample down to the 64x64 grid the protocol uses.
export function skinPacketFromImage(img, slim = false) {
  if (!img || !img.width || !img.height || !img.data) return null;
  const out = new Uint8Array(2 + 64 * 64 * 4);
  out[0] = 0x02;
  out[1] = slim ? 1 : 0;
  for (let y = 0; y < 64; y++) {
    const sy = Math.min(img.height - 1, Math.floor(y * img.height / 64));
    for (let x = 0; x < 64; x++) {
      const sx = Math.min(img.width - 1, Math.floor(x * img.width / 64));
      const i = (sy * img.width + sx) * 4, o = 2 + (y * 64 + x) * 4;
      out[o] = img.data[i + 3];     // A
      out[o + 1] = img.data[i];     // R
      out[o + 2] = img.data[i + 1]; // G
      out[o + 3] = img.data[i + 2]; // B
    }
  }
  return out;
}

// 0x02 + 1173 RGB bytes (23x17). Transparent source pixels are written as black, as the
// Java converter zeroes them instead of copying hidden colour data.
export function capePacketFromImage(img) {
  if (!img || !img.width || !img.height || !img.data) return null;
  const out = new Uint8Array(1 + 23 * 17 * 3);
  out[0] = 0x02;
  const write = (x, y, o) => {
    if (x >= img.width || y >= img.height) return;
    const i = (y * img.width + x) * 4;
    if (!img.data[i + 3]) return;
    out[o] = img.data[i];
    out[o + 1] = img.data[i + 1];
    out[o + 2] = img.data[i + 2];
  };
  for (let y = 0; y < 17; y++) for (let x = 0; x < 22; x++) write(x, y, 1 + (y * 23 + x) * 3);
  for (let y = 0; y < 11; y++) write(22, y + 11, 1 + ((y + 6) * 23 + 22) * 3);
  return out;
}
