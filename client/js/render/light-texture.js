// Native LightTexture.updateLightTexture (1.16+; written against 1.20.6, 1.16-1.18 use clampBeforeNightVision). data: Uint8Array(16*16*4), index = (sky * 16 + block) * 4.
// opts: skyDarken (ClientLevel.getSkyDarken), flash (sky flash active), ambient (DimensionType.ambientLight),
// forceBright (DimensionSpecialEffects.forceBrightLightmap, the End), flicker (blockLightRedFlicker), gamma
// (brightness option), darknessGamma / darknessPulse (already scaled by the darkness effect option),
// nightVision (GameRenderer.getNightVisionScale, or the water vision under Conduit Power), darkenWorld.
// clampBeforeNightVision: the 1.16-1.18 order (one clamp before night vision, no Darkness effect).
const f = Math.fround;
const brightness = (ambient, level) => { const v = f(level / 15), b = f(v / f(4 - 3 * v)); return f(ambient + (1 - ambient) * b); };
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const notGamma = (v) => { const g = 1 - v; return f(1 - g * g * g * g); };

export function updateLightmap766(data, opts) {
  const { skyDarken, flash = false, ambient = 0, forceBright = false, flicker = 0, gamma = 0.5, darknessGamma = 0, darknessPulse = 0, nightVision = 0, darkenWorld = 0, clampBeforeNightVision = false } = opts;
  const skyScale = flash ? 1 : f(skyDarken * 0.95 + 0.05);
  // new Vector3f(skyDarken, skyDarken, 1).lerp(1, 0.35)
  const skyR = f(skyDarken + (1 - skyDarken) * 0.35), skyB = 1;
  const blockScale = f(flicker + 1.5);
  for (let sky = 0; sky < 16; sky++) for (let block = 0; block < 16; block++) {
    const s = f(brightness(ambient, sky) * skyScale), b = f(brightness(ambient, block) * blockScale);
    let r = b, g = f(b * ((b * 0.6 + 0.4) * 0.6 + 0.4)), bl = f(b * (b * b * 0.6 + 0.4));
    if (forceBright) {
      r += (0.99 - r) * 0.25; g += (1.12 - g) * 0.25; bl += (1 - bl) * 0.25;
      if (!clampBeforeNightVision) { r = clamp01(r); g = clamp01(g); bl = clamp01(bl); }
    } else {
      r += skyR * s; g += skyR * s; bl += skyB * s;
      r += (0.75 - r) * 0.04; g += (0.75 - g) * 0.04; bl += (0.75 - bl) * 0.04;
      if (darkenWorld > 0) { r += (r * 0.7 - r) * darkenWorld; g += (g * 0.6 - g) * darkenWorld; bl += (bl * 0.6 - bl) * darkenWorld; }
    }
    if (clampBeforeNightVision) { r = clamp01(r); g = clamp01(g); bl = clamp01(bl); }
    // night vision lifts each cell so its brightest channel reaches 1; cells already at 1 are left alone
    const max = Math.max(r, g, bl);
    if (nightVision > 0 && max < 1) { const k = 1 / max; r += (r * k - r) * nightVision; g += (g * k - g) * nightVision; bl += (bl * k - bl) * nightVision; }
    if (!forceBright && !clampBeforeNightVision) {
      if (darknessPulse > 0) { r -= darknessPulse; g -= darknessPulse; bl -= darknessPulse; }
      r = clamp01(r); g = clamp01(g); bl = clamp01(bl);
    }
    const t = Math.max(0, gamma - darknessGamma);
    r += (notGamma(r) - r) * t; g += (notGamma(g) - g) * t; bl += (notGamma(bl) - bl) * t;
    r += (0.75 - r) * 0.04; g += (0.75 - g) * 0.04; bl += (0.75 - bl) * 0.04;
    r = clamp01(r); g = clamp01(g); bl = clamp01(bl);
    const i = (sky * 16 + block) * 4;
    data[i] = (r * 255) | 0; data[i + 1] = (g * 255) | 0; data[i + 2] = (bl * 255) | 0; data[i + 3] = 255;
  }
}

// GameRenderer.getNightVisionScale: full strength unless the effect ends within 200 ticks, then it flickers
export function nightVisionScale766(effect, partial) {
  if (!effect) return 0;
  const d = effect.duration;
  if (d === -1 || !(d <= 200)) return 1;
  return 0.7 + Math.sin((d - partial) * Math.PI * 0.2) * 0.3;
}
