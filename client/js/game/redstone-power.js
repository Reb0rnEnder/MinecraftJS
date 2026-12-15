// Level.hasNeighborSignal on the client (dragon-head jaw animation), from the native block states the client has.
// Level.getSignal(pos + d, d): its own signal, and for a conductor the max with its strongest direct signal from the six neighbours.
// Ported from Level, RedStoneWireBlock, LeverBlock/ButtonBlock (FaceAttachedHorizontalDirectionalBlock), pressure
// plates, RedstoneTorchBlock/RedstoneWallTorchBlock, DiodeBlock/RepeaterBlock/ComparatorBlock, PoweredBlock,
// ObserverBlock, DaylightDetectorBlock, TripWireHookBlock, DetectorRailBlock, TrappedChestBlock, LecternBlock, TargetBlock, LightningRodBlock, SculkSensorBlock.
// The comparator's output lives in its block entity, which the server never syncs, so on a native client a comparator
// powers nothing; the same here. isRedstoneConductor per state is executed from the native jar (redstone-conductors.js).
import { getStateInfo, blockFaceSupports } from '../world/blocks.js';
import { CONDUCTOR_BITS } from './redstone-conductors.js';

const MAX_FORM = true; // 1.16+: a conductor gives max(its own signal, its strongest direct signal)
const WIRE_CONNECTION_STATE = true; // 1.16+: wire sides from getConnectionState instead of isPowerSourceAt
const DOWN = 0, UP = 1, NORTH = 2, SOUTH = 3, WEST = 4, EAST = 5;
const OFF = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
const DIR = { down: DOWN, up: UP, north: NORTH, south: SOUTH, west: WEST, east: EAST };
const CW = [DOWN, UP, EAST, WEST, NORTH, SOUTH], CCW = [DOWN, UP, WEST, EAST, SOUTH, NORTH];
const OPP = [UP, DOWN, SOUTH, NORTH, EAST, WEST];
const bits = typeof atob === 'function' ? Uint8Array.from(atob(CONDUCTOR_BITS), (c) => c.charCodeAt(0)) : Uint8Array.from(Buffer.from(CONDUCTOR_BITS, 'base64'));
export const isConductor = (s) => !!(bits[s >> 3] >> (s & 7) & 1);
const SOURCES = new Set(['redstone_wire', 'lever', 'redstone_torch', 'redstone_wall_torch', 'repeater', 'comparator', 'observer', 'redstone_block',
  'daylight_detector', 'tripwire_hook', 'detector_rail', 'trapped_chest', 'stone_pressure_plate', 'light_weighted_pressure_plate', 'heavy_weighted_pressure_plate',
  'lectern', 'target', 'lightning_rod', 'sculk_sensor', 'calibrated_sculk_sensor']);
const isSource = (n) => SOURCES.has(n) || n.endsWith('_button') || n.endsWith('_pressure_plate');
const T = (p) => p === 'true';
// FaceAttachedHorizontalDirectionalBlock.getConnectedDirection
const attached = (p) => p.face === 'ceiling' ? DOWN : p.face === 'floor' ? UP : DIR[p.facing];

// RedStoneWireBlock.shouldConnectTo (d null for the block above/below)
function connects(s, d) {
  const { name, properties: p } = getStateInfo(s);
  if (name === 'redstone_wire') return true;
  if (name === 'repeater') { const f = DIR[p.facing]; return d !== null && (f === d || OPP[f] === d); }
  if (name === 'observer') return d === DIR[p.facing];
  return isSource(name) && d !== null;
}

function wireSides(w, x, y, z, state) {
  let set = 0;
  if (!WIRE_CONNECTION_STATE) { // isPowerSourceAt
    const upCond = isConductor(w.getState(x, y + 1, z));
    for (const d of [NORTH, SOUTH, WEST, EAST]) {
      const nx = x + OFF[d][0], nz = z + OFF[d][2], s2 = w.getState(nx, y, nz), c = isConductor(s2);
      const i = getStateInfo(s2);
      if ((!upCond && c && connects(w.getState(nx, y + 1, nz), null)) || connects(s2, d)
        || (i.name === 'repeater' && T(i.properties.powered) && DIR[i.properties.facing] === d) || (!c && connects(w.getState(nx, y - 1, nz), null))) set |= 1 << d;
    }
    return set;
  }
  // getConnectionState: the missing connections from a fresh wire, then a lone line extends to both ends
  const p = getStateInfo(state).properties, wasDot = ['north', 'south', 'east', 'west'].every((k) => p[k] === 'none');
  const canUp = !isConductor(w.getState(x, y + 1, z));
  for (const d of [NORTH, SOUTH, WEST, EAST]) {
    const nx = x + OFF[d][0], nz = z + OFF[d][2], s2 = w.getState(nx, y, nz);
    const survives = blockFaceSupports(s2, UP) || getStateInfo(s2).name === 'hopper';
    if ((canUp && survives && connects(w.getState(nx, y + 1, nz), null)) || connects(s2, d) || (!isConductor(s2) && connects(w.getState(nx, y - 1, nz), null))) set |= 1 << d;
  }
  if (wasDot && !set) return 0;
  const n = set >> NORTH & 1, s = set >> SOUTH & 1, e = set >> EAST & 1, wst = set >> WEST & 1;
  if (!n && !s) { if (!wst) set |= 1 << WEST; if (!e) set |= 1 << EAST; }
  if (!e && !wst) { if (!n) set |= 1 << NORTH; if (!s) set |= 1 << SOUTH; }
  return set;
}

// BlockState.getSignal(level, pos, side)
function signal(w, tiles, x, y, z, s, side) {
  const { name, properties: p } = getStateInfo(s);
  switch (name) {
    case 'redstone_wire': {
      const power = +p.power;
      if (!power) return 0;
      if (WIRE_CONNECTION_STATE) {
        if (side === DOWN) return 0;
        return side === UP || wireSides(w, x, y, z, s) >> OPP[side] & 1 ? power : 0;
      }
      if (side === UP) return power;
      const set = wireSides(w, x, y, z, s);
      if (side !== DOWN && !set) return power;
      return set >> side & 1 && !(set >> CCW[side] & 1) && !(set >> CW[side] & 1) ? power : 0;
    }
    case 'lever': case 'tripwire_hook': case 'detector_rail': case 'lectern': case 'lightning_rod': return T(p.powered) ? 15 : 0;
    case 'redstone_torch': return T(p.lit) && side !== UP ? 15 : 0;
    case 'redstone_wall_torch': return T(p.lit) && DIR[p.facing] !== side ? 15 : 0;
    case 'repeater': return T(p.powered) && DIR[p.facing] === side ? 15 : 0;
    case 'observer': return T(p.powered) && DIR[p.facing] === side ? 15 : 0;
    case 'redstone_block': return 15;
    case 'daylight_detector': case 'light_weighted_pressure_plate': case 'heavy_weighted_pressure_plate': case 'sculk_sensor': return +p.power;
    case 'target': return +p.power;
    case 'trapped_chest': { const t = tiles?.(x, y, z); return Math.max(0, Math.min(15, t?.open | 0)); }
    case 'calibrated_sculk_sensor': return 0;
  }
  if (name.endsWith('_button')) return T(p.powered) ? 15 : 0;
  if (name.endsWith('_pressure_plate')) return T(p.powered) ? 15 : 0;
  return 0; // comparators (unsynced output) and everything else
}

// BlockState.getDirectSignal(level, pos, side)
function direct(w, tiles, x, y, z, s, side) {
  const { name, properties: p } = getStateInfo(s);
  switch (name) {
    case 'redstone_wire': case 'repeater': case 'observer': return signal(w, tiles, x, y, z, s, side);
    case 'lever': return T(p.powered) && attached(p) === side ? 15 : 0;
    case 'tripwire_hook': return T(p.powered) && DIR[p.facing] === side ? 15 : 0;
    case 'lightning_rod': return T(p.powered) && DIR[p.facing] === side ? 15 : 0;
    case 'detector_rail': case 'lectern': return T(p.powered) && side === UP ? 15 : 0;
    case 'redstone_torch': case 'redstone_wall_torch': return side === DOWN ? signal(w, tiles, x, y, z, s, side) : 0;
    case 'trapped_chest': case 'light_weighted_pressure_plate': case 'heavy_weighted_pressure_plate': return side === UP ? signal(w, tiles, x, y, z, s, side) : 0;
    case 'sculk_sensor': case 'calibrated_sculk_sensor': return 0;
  }
  if (name.endsWith('_button')) return T(p.powered) && attached(p) === side ? 15 : 0;
  if (name.endsWith('_pressure_plate')) return side === UP ? signal(w, tiles, x, y, z, s, side) : 0;
  return 0;
}

// Level.getDirectSignalTo(pos)
function directTo(w, tiles, x, y, z) {
  let n = 0;
  for (let d = 0; d < 6; d++) { const o = OFF[d], ax = x + o[0], ay = y + o[1], az = z + o[2]; n = Math.max(n, direct(w, tiles, ax, ay, az, w.getState(ax, ay, az), d)); if (n >= 15) return n; }
  return n;
}

// Level.getSignal(pos, d)
export function levelSignal(w, tiles, x, y, z, d) {
  const s = w.getState(x, y, z), c = isConductor(s);
  if (MAX_FORM) { const v = signal(w, tiles, x, y, z, s, d); return c ? Math.max(v, directTo(w, tiles, x, y, z)) : v; }
  return c ? directTo(w, tiles, x, y, z) : signal(w, tiles, x, y, z, s, d);
}

// Level.hasNeighborSignal(pos); tiles(x, y, z) gives the client block entity (trapped chest viewer count)
export function hasNeighborSignal(w, x, y, z, tiles) {
  for (let d = 0; d < 6; d++) { const o = OFF[d]; if (levelSignal(w, tiles, x + o[0], y + o[1], z + o[2], d) > 0) return true; }
  return false;
}
