// Native ModelOcelot (1.8-1.13) / OcelotModel + CatModel (1.14+) poses. prepareMobModel assigns the pivots every
// frame from a state (0 sneaking, 1 walking, 2 sprinting, 3 sitting), so standing up never accumulates offsets.
// a: sneak, sprinting, sitting, and for 1.14+ cats lieDown / lieDownTail / relax (Cat.getLieDownAmount etc.).
const MODERN = false; // 1.14+: front legs pivot at 14.1, cats are their own model and sit through CatModel
const PI = Math.PI;
const clamp = (v) => Math.max(0, Math.min(1, Number(v) || 0));
// ModelUtils.rotlerpRad
function rotlerp(from, to, t) { let d = to - from; while (d < -PI) d += PI * 2; while (d >= PI) d -= PI * 2; return from + t * d; }
const SIT = (p, frontY) => {
  p.body.rx = .7853982; p.body.py += -4; p.body.pz += 5; p.head.py += -3.3; p.head.pz += 1;
  p.tail.py += 8; p.tail.pz += -2; p.tail2.py += 2; p.tail2.pz += -.8; p.tail.rx = 1.7278761; p.tail2.rx = 2.670354;
  for (const k of ['frontLeft', 'frontRight']) { p[k].rx = -.15707964; p[k].py = frontY + 2; p[k].pz = -7; }
  for (const k of ['backLeft', 'backRight']) { p[k].rx = -1.5707964; p[k].py = 21; p[k].pz = 1; }
};
export function animateOcelot(m, a = {}) {
  const p = m.parts, cat = MODERN && m.jarModel === 'cat', frontY = MODERN ? 14.1 : 13.8;
  const lie = cat ? clamp(a.lieDown) : 0, lieTail = cat ? clamp(a.lieDownTail) : 0, relax = cat ? clamp(a.relax) : 0;
  if (cat && lie <= 0) { // CatModel.prepareMobModel clears the lying pose
    p.head.rz = 0; p.frontLeft.rz = 0; p.frontRight.rz = 0; p.frontRight.px = -1.2; p.backRight.rz = 0; p.backRight.px = -1.1;
  }
  for (const [name, y, z] of [['body', 12, -10], ['head', 15, -9], ['tail', 15, 8], ['tail2', 20, 14], ['frontLeft', frontY, -5], ['frontRight', frontY, -5], ['backLeft', 18, 5], ['backRight', 18, 5]]) { p[name].py = y; p[name].pz = z; }
  p.tail.rx = .9;
  let state = 1;
  if (a.sneak) {
    p.body.py += 1; p.head.py += 2; p.tail.py += 1; p.tail2.py += -4; p.tail2.pz += 2; p.tail.rx = PI / 2; p.tail2.rx = PI / 2; state = 0;
  } else if (a.sprinting) {
    p.tail2.py = p.tail.py; p.tail2.pz += 2; p.tail.rx = PI / 2; p.tail2.rx = PI / 2; state = 2;
  } else if (!MODERN && a.sitting) { SIT(p, frontY); state = 3; }
  if (cat && a.sitting) { SIT(p, frontY); state = 3; } // CatModel: isInSittingPose after the ocelot states
  p.head.rx = (a.pitch || 0) * PI / 180; p.head.ry = (a.yaw || 0) * PI / 180;
  if (state !== 3) {
    p.body.rx = PI / 2;
    const ph = (a.ls || 0) * .6662, amp = a.lsa || 0, c = Math.cos(a.ls || 0) * amp;
    if (state === 2) {
      p.backLeft.rx = Math.cos(ph) * amp; p.backRight.rx = Math.cos(ph + .3) * amp;
      p.frontLeft.rx = Math.cos(ph + PI + .3) * amp; p.frontRight.rx = Math.cos(ph + PI) * amp;
      p.tail2.rx = 1.7278761 + .31415927 * c;
    } else {
      p.backLeft.rx = Math.cos(ph) * amp; p.backRight.rx = Math.cos(ph + PI) * amp;
      p.frontLeft.rx = Math.cos(ph + PI) * amp; p.frontRight.rx = Math.cos(ph) * amp;
      p.tail2.rx = 1.7278761 + (state === 1 ? .7853982 : .47123894) * c;
    }
  }
  if (lie > 0) { // CatModel.setupAnim: lying beside its owner
    p.head.rz = rotlerp(p.head.rz, -1.2707963, lie); p.head.ry = rotlerp(p.head.ry, 1.2707963, lie);
    p.frontLeft.rx = -1.2707963; p.frontRight.rx = -.47079635; p.frontRight.rz = -.2; p.frontRight.px = -.2;
    p.backLeft.rx = -.4; p.backRight.rx = .5; p.backRight.rz = -.5; p.backRight.px = -.3; p.backRight.py = 20;
    p.tail.rx = rotlerp(p.tail.rx, .8, lieTail); p.tail2.rx = rotlerp(p.tail2.rx, -.4, lieTail);
  }
  if (relax > 0) p.head.rx = rotlerp(p.head.rx, -.58177644, relax);
}
