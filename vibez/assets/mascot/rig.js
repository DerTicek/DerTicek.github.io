// VIBEZ mascot · the rig: the film's man (film/runs/man.py) as three.js bones, posed the way the film poses him.
// Model space (the GLB, Y up): he faces +Z, his left is +X, his feet would be at y 0 (his legs are cut at the hem).
// Spine, neck and head bones: +X bows / nods forward, +Y turns the face to his left, +Z tips the top to his right
// (film/runs/man_life.py measured the same on the Blender rig). Arms: two-bone IK from a wrist target and an elbow
// pole, swing only (no roll from rest), the hand turned in world space from where its fingers point and which way the
// palm faces, and the forearm's twist bone taking the hand's roll (man_hands.forearm_twist). Fingers: man_hands.relaxed.
import * as THREE from '../vendor/three.module.min.js';

const D2R = Math.PI / 180;
const V = () => new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _a = V(), _b = V(), _c = V(), _d = V(), _x = V(), _y = V(), _z = V();
const Y = new THREE.Vector3(0, 1, 0);

export const SIDES = { L: { name: 'Left', sg: 1 }, R: { name: 'Right', sg: -1 } };
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];

export class Rig {
  constructor(root, mesh) {
    this.root = root;
    this.mesh = mesh;
    this.b = {};
    for (const bone of mesh.skeleton.bones) {
      const n = bone.name.replace(/^mixamorig/, '');
      this.b[n] = bone;
      bone.userData.rest = bone.quaternion.clone();
      bone.userData.restPos = bone.position.clone();
    }
    root.updateMatrixWorld(true);
    // arm lengths and rest joints (model space)
    this.arm = {};
    for (const s of ['L', 'R']) {
      const n = SIDES[s].name;
      const S = this.b[`${n}Arm`].getWorldPosition(V()), E = this.b[`${n}ForeArm`].getWorldPosition(V()), W = this.b[`${n}Hand`].getWorldPosition(V());
      this.arm[s] = { L1: S.distanceTo(E), L2: E.distanceTo(W), S0: S.clone(), W0: W.clone() };
    }
    this.headRest = this.b.Head.getWorldPosition(V());
    this.morph = mesh.morphTargetDictionary?.blink ?? 0;
  }

  // every bone back to rest (the frame starts here; layers add on top)
  reset() {
    for (const bone of Object.values(this.b)) {
      bone.quaternion.copy(bone.userData.rest);
      bone.position.copy(bone.userData.restPos);
    }
  }

  // a bone's rotation on top of rest, euler degrees in the bone's own axes (Blender's XYZ: X first)
  rot(n, x = 0, y = 0, z = 0) {
    const bone = this.b[n];
    _e.set(x * D2R, y * D2R, z * D2R, 'ZYX');
    bone.quaternion.multiply(_q.setFromEuler(_e));
  }

  // world quaternion of a bone's parent, then set a bone's world rotation
  setWorldQuat(bone, qw) {
    bone.parent.getWorldQuaternion(_q2);
    bone.quaternion.copy(_q2.invert().multiply(qw));
  }

  // turn a bone (from where it is now) so its Y axis points along dir (world): the shortest swing
  aim(bone, dir) {
    bone.updateWorldMatrix(true, false);
    bone.getWorldQuaternion(_q3);
    _y.copy(Y).applyQuaternion(_q3);
    _q.setFromUnitVectors(_y, _d.copy(dir).normalize());
    this.setWorldQuat(bone, _q.multiply(_q3));
    bone.updateWorldMatrix(false, true);
  }

  // model space -> world (the armature's root may move and lean)
  toWorld(v, out = V()) { return out.copy(v).applyMatrix4(this.root.matrixWorld); }
  dirToWorld(v, out = V()) { return out.copy(v).transformDirection(this.root.matrixWorld); }

  // two-bone IK: the wrist to `target` (model space), the elbow toward `pole` (model space point). Returns the elbow.
  ik(s, target, pole) {
    const n = SIDES[s].name, A = this.arm[s];
    const up = this.b[`${n}Arm`], fo = this.b[`${n}ForeArm`];
    this.root.updateMatrixWorld(true);
    const S = up.getWorldPosition(_a);
    const T = this.toWorld(target, _b);
    const P = this.toWorld(pole, _c);
    const k = this.root.matrixWorld.getMaxScaleOnAxis();
    const L1 = A.L1 * k, L2 = A.L2 * k;
    const d = _x.subVectors(T, S);
    let dist = d.length();
    dist = Math.min(Math.max(dist, Math.abs(L1 - L2) + 1e-4), (L1 + L2) * 0.9995);
    d.normalize();
    const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pv = _z.subVectors(P, S);
    pv.addScaledVector(d, -pv.dot(d));
    if (pv.lengthSq() < 1e-10) pv.set(0, -1, 0);
    pv.normalize();
    const E = V().copy(S).addScaledVector(d, a).addScaledVector(pv, h);
    const W = V().copy(S).addScaledVector(d, dist);
    this.aim(up, V().subVectors(E, S));
    this.aim(fo, V().subVectors(W, E));
    return E;
  }

  // the same from world-space points (the gesturing arm builds its elbow and wrist from the shoulder as it is now)
  ikWorld(s, T, P) {
    _m.copy(this.root.matrixWorld).invert();
    return this.ik(s, _d.copy(T).applyMatrix4(_m), V().copy(P).applyMatrix4(_m));
  }

  // a hand orientation in model space from where its fingers point and which way its palm faces
  handQ(s, fingers, palm, out = new THREE.Quaternion()) {
    const sg = SIDES[s].sg;
    const y = _y.copy(fingers).normalize();
    const x = _x.copy(palm).multiplyScalar(sg);
    x.addScaledVector(y, -x.dot(y)).normalize();
    const z = _z.crossVectors(x, y);
    _m.makeBasis(x, y, z);
    return out.setFromRotationMatrix(_m);
  }

  // the hand turned to a model-space orientation q
  handTo(s, q) {
    const bone = this.b[`${SIDES[s].name}Hand`];
    this.root.getWorldQuaternion(_q3);
    this.setWorldQuat(bone, _q3.multiply(q));
    bone.updateWorldMatrix(false, true);
  }

  // the forearm's twist bone takes `share` of the hand's roll about the forearm (man_hands.forearm_twist)
  twist(s, share = 0.85) {
    const n = SIDES[s].name;
    const hand = this.b[`${n}Hand`], tw = this.b[`${n}ForeArmTwist`];
    if (!tw) return;
    // the hand's rotation relative to its rest place on the forearm, in the forearm's frame
    _q.copy(hand.userData.rest).invert();
    _q2.copy(hand.quaternion).multiply(_q);            // forearm-space delta (rest -> now), as seen from the forearm
    // twist about the forearm's own Y
    const ang = 2 * Math.atan2(_q2.y, _q2.w);
    const a = ((ang + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    tw.quaternion.copy(tw.userData.rest).multiply(_q.setFromAxisAngle(Y, a * share));
  }

  // fingers: a loose curl c (0 straight .. 1 well curled), spread sp (degrees, fanned out)
  fingers(s, c = 0.5, sp = 0, thumb = null) {
    const n = SIDES[s].name, sg = SIDES[s].sg;
    FINGERS.forEach((f, i) => {
      const k = 1 + 0.18 * i;
      const fan = sp * (i - 1.2) * 0.55;          // (the bones are mirrored: the same turn fans either hand out)
      this.rot(`${n}Hand${f}1`, c * 22 * k, 0, fan);
      this.rot(`${n}Hand${f}2`, c * 42 * k);
      this.rot(`${n}Hand${f}3`, c * 24 * k);
    });
    const t = thumb ?? c;
    this.rot(`${n}HandThumb1`, t * 8);
    this.rot(`${n}HandThumb2`, t * 14);
    this.rot(`${n}HandThumb3`, t * 16);
  }

  blink(v) {
    if (this.mesh.morphTargetInfluences) this.mesh.morphTargetInfluences[this.morph] = v;
  }

  // where a bone is, in model space
  pos(n, out = V()) {
    this.root.updateMatrixWorld(true);
    return this.b[n].getWorldPosition(out).applyMatrix4(_m.copy(this.root.matrixWorld).invert());
  }
}
