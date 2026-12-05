// VIBEZ mascot · the rig: the film's man (film/runs/man.py) as three.js bones, posed the way the film poses him.
// Model space (the GLB, Y up): he faces +Z, his left is +X, his feet would be at y 0 (his legs are cut at the hem).
// Spine, neck and head bones: +X bows / nods forward, +Y turns the face to his left, +Z tips the top to his right
// (film/runs/man_life.py measured the same on the Blender rig). Arms: the upper arm and the forearm are aimed at an
// elbow and a wrist (swing only, no roll from rest: the sleeve never wrings), the hand is turned in world space from
// where its fingers point and which way the palm faces, and the forearm's twist bone takes the hand's roll
// (man_hands.forearm_twist). Fingers: each joint curls about its own knuckle line toward the palm and fans about the
// palm's normal (both found from the rest pose, so either hand takes the same numbers).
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
    // arm lengths
    this.arm = {};
    for (const s of ['L', 'R']) {
      const n = SIDES[s].name;
      const S = this.b[`${n}Arm`].getWorldPosition(V()), E = this.b[`${n}ForeArm`].getWorldPosition(V()), W = this.b[`${n}Hand`].getWorldPosition(V());
      this.arm[s] = { L1: S.distanceTo(E), L2: E.distanceTo(W) };
    }
    this.headRest = this.b.Head.getWorldPosition(V());
    this.morph = mesh.morphTargetDictionary?.blink ?? 0;
    // the hands: per finger joint, the axis it curls about (the knuckle line: + = toward the palm) and the axis it
    // fans about (the palm's normal: + = toward the thumb), in the bone's own frame
    this.hand = {};
    for (const s of ['L', 'R']) {
      const n = SIDES[s].name, sg = SIDES[s].sg;
      const at = (name) => this.b[`${n}Hand${name}`].getWorldPosition(V());
      const W = this.b[`${n}Hand`].getWorldPosition(V());
      const across = at('Index1').sub(at('Pinky1')), along = at('Middle1').sub(W);
      const normal = V().crossVectors(across, along).normalize().multiplyScalar(-sg);     // out of the palm
      const joints = {};
      for (const f of [...FINGERS, 'Thumb']) {
        for (let j = 1; j <= 3; j++) {
          const bone = this.b[`${n}Hand${f}${j}`];
          const next = this.b[`${n}Hand${f}${Math.min(j + 1, 3)}`], prev = this.b[`${n}Hand${f}${j - 1}`];
          const d = j < 3 ? next.getWorldPosition(V()).sub(bone.getWorldPosition(V())) : bone.getWorldPosition(V()).sub(prev.getWorldPosition(V()));
          d.normalize();
          const inv = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
          const curl = V().crossVectors(d, normal).normalize().applyQuaternion(inv);
          const fan = normal.clone().multiplyScalar(sg).applyQuaternion(inv);
          joints[`${f}${j}`] = { bone, curl, fan };
        }
      }
      this.hand[s] = joints;
    }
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

  // the arm laid along a known elbow and wrist (world space): the upper arm aimed at the elbow, the forearm at the wrist
  armTo(s, E, W) {
    const n = SIDES[s].name;
    const up = this.b[`${n}Arm`], fo = this.b[`${n}ForeArm`];
    up.getWorldPosition(_a);
    this.aim(up, _b.subVectors(E, _a));
    this.aim(fo, _c.subVectors(W, E));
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

  // a finger joint turned about its curl and fan axes (degrees)
  bendJoint(J, curl, fan = 0) {
    if (curl) J.bone.quaternion.multiply(_q.setFromAxisAngle(J.curl, curl * D2R));
    if (fan) J.bone.quaternion.multiply(_q.setFromAxisAngle(J.fan, fan * D2R));
  }

  // fingers: a loose curl c (0 straight .. 1 a loose fist) that deepens from the index to the little finger, the way
  // a relaxed hand hangs; spread sp (degrees between neighbours, fanned out from the middle finger); the thumb
  // t (0 = out to the side, an open hand .. 1 = in beside the index), apart from the fingers either way
  fingers(s, c = 0.5, sp = 0, t = null) {
    const H = this.hand[s];
    FINGERS.forEach((f, i) => {
      const k = c * (0.8 + 0.17 * i) + 0.02 * i;
      const fan = sp * (1.15 - i) * 0.6;
      this.bendJoint(H[`${f}1`], k * 30, fan);
      this.bendJoint(H[`${f}2`], k * 44);
      this.bendJoint(H[`${f}3`], k * 24);
    });
    const th = t ?? c;
    this.bendJoint(H.Thumb1, -6 + 16 * th, 20 - 30 * th);
    this.bendJoint(H.Thumb2, 0, -4 - 14 * th);
    this.bendJoint(H.Thumb3, 0, -2 - 18 * th);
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
