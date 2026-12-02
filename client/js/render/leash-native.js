// MobRenderer.renderLeash (1.19.4): the lead between a mob and its holder, lit per segment by the block and sky
// light at both ends' eye positions (interpolated along the rope and looked up in the lightmap, as uv2 does).
const DEG = Math.PI / 180, f32 = Math.fround;
const lerp = (t, a, b) => a + t * (b - a);
const pos = (e, t) => [lerp(t, e.prevX ?? e.x, e.x), lerp(t, e.prevY ?? e.y, e.y), lerp(t, e.prevZ ?? e.z, e.z)];
// Vec3.xRot / yRot / zRot
const xRot = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x, y * c + z * s, z * c - y * s]; };
const yRot = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, y, z * c - x * s]; };
const zRot = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + y * s, y * c - x * s, z]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const OLD_HOLD = false, STRIP = true, YAW_FORWARD = true, CAMEL = true;
let GAME = null;
const CAMEL_BASE = (v, scale) => (v.pose === 10 ? 2.375 - 1.43 : 2.375) * scale - (v.child ? 0.35 : 0.6); // getPassengersRidingOffset
const LEASH_OFFSETS = {"bee": [0.5, 0.2], "fox": [0.55, 0.4], "llama": [0.75, 0.5], "trader_llama": [0.75, 0.5], "iron_golem": [0.875, 0.4], "ocelot": [0.5, 0.4], "parrot": [0.5, 0.4], "pig": [0.6, 0.4], "rabbit": [0.6, 0.4], "snow_golem": [0.75, 0.4], "wolf": [0.6, 0.4], "strider": [0.6, 0.4], "allay": [0.6, 0.1]};

// Mob.getLeashOffset: (0, eye height x k, width x w) per type
function leashOffset(mob, partial) {
  if (mob.entityName === 'camel' && CAMEL) return [0, camelAnchor(mob, partial) - f32(0.2 * (mob.child ? 0.45 : 1)), f32(mob.width * 0.56)];
  const [k, w] = LEASH_OFFSETS[mob.entityName] || [1, 0.4];
  return [0, k === 1 ? mob.eyeHeight || 0 : f32(k * (mob.eyeHeight || 0)), f32(mob.width * w)];
}

// Camel.getBodyAnchorAnimationYOffset(true, partial)
function camelAnchor(v, partial) {
  const scale = v.child ? 0.45 : 1, last = Number(v.lastPoseChangeTick ?? 0), sitting = last < 0;
  const poseTime = (GAME?.world?.worldAge ?? 0) - Math.abs(last);
  const a = scale * 1.43, b = a - scale * 0.2, c = a - b, total = sitting ? 40 : 52, transition = poseTime < total;
  let y = CAMEL_BASE(v, scale);
  if (transition) {
    const split = sitting ? 28 : 24, k = sitting ? 0.5 : 0.6, t = Math.min(total, Math.max(0, poseTime + partial)), early = t < split;
    const f = early ? t / split : (t - split) / (total - split), m = a - k * b;
    y += sitting ? lerp(f, early ? a : m, early ? m : c) : lerp(f, early ? c - a : c - m, early ? c - m : 0);
  }
  if (sitting && !transition) y += c;
  return y;
}

// Entity / Player / LocalPlayer / AbstractVillager / LeashFenceKnotEntity.getRopeHoldPosition
export function ropeHoldPosition(game, holder, partial) {
  const p = pos(holder, partial), self = holder.id === game.entityId || holder === game.player;
  if (holder.kind === 'leash') return add(p, [0, 0.2, 0]);
  if (self || holder.kind === 'player') {
    const right = self ? (game.settings?.mainHand ?? 1) !== 0 : holder.mainHand !== 0;
    const pitch = lerp(partial * 0.5, holder.pitch || 0, holder.prevPitch ?? holder.pitch ?? 0) * DEG;
    if (self && game.thirdPerson === 0) {
      const yaw = lerp(partial * 0.5, holder.yaw || 0, holder.prevYaw ?? holder.yaw ?? 0) * DEG;
      return add(yRot(xRot([0.39 * (right ? -1 : 1), -0.6, 0.3], -pitch), -yaw), [p[0], p[1] + (holder.eyeHeightNow ?? 1.62), p[2]]);
    }
    const side = 0.22 * (right ? -1 : 1), body = lerp(partial, holder.prevBodyYaw ?? holder.bodyYaw ?? holder.yaw ?? 0, holder.bodyYaw ?? holder.yaw ?? 0) * DEG;
    if (holder.elytraFlying || holder.riptide) {
      const yaw = (holder.yaw || 0) * DEG, view = [-Math.sin(yaw) * Math.cos(pitch), 0, Math.cos(yaw) * Math.cos(pitch)];
      const mv = [holder.x - (holder.prevX ?? holder.x), 0, holder.z - (holder.prevZ ?? holder.z)];
      const a = mv[0] * mv[0] + mv[2] * mv[2], b = view[0] * view[0] + view[2] * view[2];
      const roll = a > 0 && b > 0 ? f32(Math.sign(mv[0] * view[2] - mv[2] * view[0]) * Math.acos((mv[0] * view[0] + mv[2] * view[2]) / Math.sqrt(a * b))) : 0;
      return add(p, yRot(xRot(zRot([side, -0.11, 0.85], -roll), -pitch), -body));
    }
    if (holder.visuallySwimming || holder.swimming) return add(p, yRot(xRot([side, 0.2, -0.15], -pitch), -body));
    return add(p, yRot([side, (holder.height || 1.8) - 1, holder.sneaking || holder.crouching ? -0.2 : 0.07], -body));
  }
  if (holder.entityName === 'villager' || holder.entityName === 'wandering_trader') {
    const body = lerp(partial, holder.prevBodyYaw ?? holder.bodyYaw ?? 0, holder.bodyYaw ?? 0) * DEG;
    return add(p, yRot([0, (holder.height || 0) - 1, 0.2], -body));
  }
  return add(p, [0, (holder.eyeHeight || 0) * 0.7, 0]);
}

// EntityRenderer.getBlockLightLevel (15 while burning or for the always-bright renderers) and the sky light, at a point
function lightAt(game, e, point, fullBright) {
  const x = Math.floor(point[0]), y = Math.floor(point[1]), z = Math.floor(point[2]), w = game.world || {};
  return [e?.onFire || fullBright?.(e) ? 15 : w.getBlockLight?.(x, y, z) ?? 15, w.getSkyLight?.(x, y, z) ?? 15];
}

// Vertices for the rope (FORMAT.color quads): x y z u v r g b a, colours multiplied by the lightmap
export function leashGeometry(game, mob, holder, partial, fullBright) {
  GAME = game;
  const lm = game.renderer?.lightmapData, out = [];
  const light = (block, sky) => { if (!lm) return [1, 1, 1]; const i = ((Math.max(0, Math.min(15, sky)) << 4) + Math.max(0, Math.min(15, block))) * 4; return [lm[i] / 255, lm[i + 1] / 255, lm[i + 2] / 255]; };
  let start, d, translateY = 0;
  if (OLD_HOLD) {
    // 1.15: the holder end from its yaw / pitch and 0.7 x eye height; the mob end 0.4 x width beside its body
    const yaw = lerp(partial * 0.5, holder.yaw || 0, holder.prevYaw ?? holder.yaw ?? 0) * DEG, pitch = lerp(partial * 0.5, holder.pitch || 0, holder.prevPitch ?? holder.pitch ?? 0) * DEG;
    let c = Math.cos(yaw), s = Math.sin(yaw), sp = Math.sin(pitch);
    if (holder.kind === 'leash') { c = 0; s = 0; sp = -1; }
    const cp = Math.cos(pitch), hp = pos(holder, partial), eye = holder.id === game.entityId || holder === game.player ? (holder.eyeHeightNow ?? 1.62) : holder.eyeHeight || 0;
    const h = [hp[0] - c * 0.7 - s * 0.5 * cp, hp[1] + eye * 0.7 - sp * 0.5 - 0.25, hp[2] - s * 0.7 + c * 0.5 * cp];
    const by = lerp(partial, mob.bodyYaw ?? 0, mob.prevBodyYaw ?? mob.bodyYaw ?? 0) * DEG + Math.PI / 2;
    const mp = pos(mob, partial);
    start = [mp[0] + Math.cos(by) * mob.width * 0.4, mp[1], mp[2] + Math.sin(by) * mob.width * 0.4];
    d = [f32(h[0] - start[0]), f32(h[1] - start[1]), f32(h[2] - start[2])];
    translateY = -(1.6 - mob.height) * 0.5;
  } else {
    const hold = ropeHoldPosition(game, holder, partial), off = leashOffset(mob, partial);
    const by0 = mob.prevBodyYaw ?? mob.bodyYaw ?? 0, by1 = mob.bodyYaw ?? 0;
    const by = (YAW_FORWARD ? lerp(partial, by0, by1) : lerp(partial, by1, by0)) * DEG + Math.PI / 2;
    const ex = Math.cos(by) * off[2] + Math.sin(by) * off[0], ez = Math.sin(by) * off[2] - Math.cos(by) * off[0];
    const mp = pos(mob, partial);
    start = [mp[0] + ex, mp[1] + off[1], mp[2] + ez];
    d = [f32(hold[0] - start[0]), f32(hold[1] - start[1]), f32(hold[2] - start[2])];
  }
  const [dx, dy, dz] = d, n = f32(f32(1 / Math.sqrt(f32(dx * dx + dz * dz))) * 0.025 / 2), o = f32(dz * n), p = f32(dx * n);
  const mobEye = pos(mob, partial); mobEye[1] += mob.eyeHeight || 0;
  const holderEye = pos(holder, partial); holderEye[1] += holder.id === game.entityId || holder === game.player ? (holder.eyeHeightNow ?? 1.62) : holder.eyeHeight || 0;
  const [b0, s0] = lightAt(game, mob, mobEye, fullBright), [b1, s1] = lightAt(game, holder, holderEye, fullBright);
  const vtx = (x, y, z, shade, lit) => out.push(start[0] + x, start[1] + translateY + y, start[2] + z, 0, 0, 0.5 * shade * lit[0], 0.4 * shade * lit[1], 0.3 * shade * lit[2], 1);
  if (STRIP) {
    // 1.17+: one triangle strip, 25 pairs out and 25 back (thickness 0.025 then 0), joined at the holder end
    const pairs = [];
    const pair = (u, thick, lift, back) => {
      const r = u / 24, lit = light(Math.trunc(lerp(r, b0, b1)), Math.trunc(lerp(r, s0, s1))), shade = u % 2 === (back ? 1 : 0) ? 0.7 : 1;
      const z = f32(dx * r), y = dy > 0 ? f32(dy * r * r) : f32(dy - dy * (1 - r) * (1 - r)), w = f32(dz * r);
      pairs.push([[z - o, y + lift, w + p, shade, lit], [z + o, y + thick - lift, w - p, shade, lit]]);
    };
    for (let u = 0; u <= 24; u++) pair(u, 0.025, 0.025, false);
    for (let u = 24; u >= 0; u--) pair(u, 0.025, 0, true);
    for (let i = 0; i + 1 < pairs.length; i++) { const [a, b] = pairs[i], [c, e] = pairs[i + 1]; for (const q of [a, b, e, c]) vtx(...q); }
  } else {
    // 1.15 / 1.16 renderSide: 24 quads per side, light stepped by i / 23
    const side = (thick, lift) => {
      for (let i = 0; i < 24; i++) {
        const lit = light(Math.trunc(lerp(i / 23, b0, b1)), Math.trunc(lerp(i / 23, s0, s1)));
        const point = (k, back) => {
          const t = k / 24, shade = k % 2 === 0 ? 0.7 : 1, x = f32(dx * t), z = f32(dz * t);
          const y = OLD_HOLD ? f32(dy * (t * t + t) * 0.5 + (24 - k) / (24 * 0.75) + 0.125) : dy > 0 ? f32(dy * t * t) : f32(dy - dy * (1 - t) * (1 - t));
          const plus = [x + o, y + thick - lift, z - p, shade, lit], minus = [x - o, y + lift, z + p, shade, lit];
          return back ? [minus, plus] : [plus, minus];
        };
        const [a, b] = point(i, false), [c, e] = point(i + 1, true);
        for (const q of [a, b, c, e]) vtx(...q);
      }
    };
    side(0.025, 0.025); side(0.025, 0);
  }
  return new Float32Array(out);
}

export function leashBounds(game, mob, holder, partial) { return [pos(mob, partial), ropeHoldPosition(game, holder, partial)]; }
