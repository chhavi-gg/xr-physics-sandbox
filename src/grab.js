// One Grabber per hand, controller or mouse. A held body is pulled to the hand by
// setting its velocity, so it still collides with everything on the way.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { STEP } from './world.js';

const MAX_SPEED = 14;

export class Grabber {
  constructor() {
    this.held = null;
    this.target = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.offset = new THREE.Vector3();
    this.turnOffset = new THREE.Quaternion();
  }

  take(thing, position, rotation) {
    if (!thing || thing.holder) return false;
    this.held = thing;
    thing.holder = this;
    thing.body.allowSleep = false;
    thing.body.wakeUp();
    const inverse = rotation.clone().invert();
    this.offset.copy(thing.body.position).sub(position).applyQuaternion(inverse);
    this.turnOffset.copy(inverse).multiply(new THREE.Quaternion().copy(thing.body.quaternion));
    this.move(position, rotation);
    return true;
  }

  move(position, rotation) {
    this.target.copy(this.offset).applyQuaternion(rotation).add(position);
    this.turn.copy(rotation).multiply(this.turnOffset);
  }

  // Letting go needs no special throw code: the body keeps the velocity it had.
  drop() {
    if (!this.held) return;
    this.held.body.allowSleep = true;
    this.held.holder = null;
    this.held = null;
  }

  step() {
    if (!this.held) return;
    const { body } = this.held;
    const follow = 0.35 / STEP;
    body.velocity.set(
      (this.target.x - body.position.x) * follow,
      (this.target.y - body.position.y) * follow,
      (this.target.z - body.position.z) * follow
    );
    const speed = body.velocity.length();
    if (speed > MAX_SPEED) body.velocity.scale(MAX_SPEED / speed, body.velocity);

    const goal = new CANNON.Quaternion(this.turn.x, this.turn.y, this.turn.z, this.turn.w);
    const delta = goal.mult(body.quaternion.inverse());
    if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
    const sine = Math.sqrt(Math.max(0, 1 - delta.w * delta.w));
    const angle = 2 * Math.acos(Math.min(1, delta.w));
    const spin = sine > 1e-4 ? (angle * follow * 0.6) / sine : 0;
    body.angularVelocity.set(delta.x * spin, delta.y * spin, delta.z * spin);
  }
}
