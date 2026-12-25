// Physics bodies and the meshes that follow them.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { GRAVITY } from './steps.js';

export const STEP = 1 / 90;

export function createWorld(scene) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.solver.iterations = 14;
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.15;

  const things = new Set();
  const fixed = [];
  const extras = [];  // rings, ropes and lines: drawn, or joined, but not solid blocks
  const joints = [];

  function register(mesh, body, options = {}) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.copy(body.position);
    mesh.quaternion.copy(body.quaternion);
    scene.add(mesh);
    world.addBody(body);
    const thing = { mesh, body, before: body.position.clone(), turnBefore: body.quaternion.clone(), start: body.position.clone(), turn: body.quaternion.clone(), letGo: 0, ...options };
    mesh.userData.thing = thing;
    if (body.mass > 0) things.add(thing); else fixed.push(thing);
    return thing;
  }

  const material = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, ...more });

  const api = {
    world, things,
    box(size, position, color, mass = 0.4, more, options = {}) {
      const [w, h, d] = size;
      const body = new CANNON.Body({ mass, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)), position: new CANNON.Vec3(...position) });
      body.sleepSpeedLimit = 0.08;
      body.sleepTimeLimit = 0.6;
      if (options.tilt) body.quaternion.setFromEuler(0, 0, options.tilt);
      if (options.turn) body.quaternion.setFromEuler(...options.turn);
      return register(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.08), material(color, more)), body, options);
    },
    ball(radius, position, color, mass = 0.6, more, options = {}) {
      const body = new CANNON.Body({ mass, shape: new CANNON.Sphere(radius), position: new CANNON.Vec3(...position), linearDamping: 0.05, angularDamping: 0.2 });
      body.sleepSpeedLimit = 0.08;
      return register(new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 24), material(color, more)), body, options);
    },
    // An open box to put things in.
    bin([x, y, z], size, color) {
      const wall = 0.025, h = 0.16, more = { transparent: true, opacity: 0.62 };
      api.box([size, wall, size], [x, y + wall / 2, z], color, 0, more);
      for (const side of [-1, 1]) {
        api.box([wall, h, size], [x + side * size / 2, y + h / 2, z], color, 0, more);
        api.box([size, h, wall], [x, y + h / 2, z + side * size / 2], color, 0, more);
      }
      return { x, y, z, size };
    },
    // A standing ring made of short solid pieces, so a ball can bounce off its edge.
    ring([x, y, z], radius, color) {
      const pieces = 20;
      for (let i = 0; i < pieces; i++) {
        const a = (i / pieces) * Math.PI * 2;
        api.box([0.04, (Math.PI * 2 * radius) / pieces + 0.02, 0.05], [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z], color, 0, {}, { tilt: a });
      }
      return { x, y, z };
    },
    rope(thing, top) {
      const anchor = new CANNON.Body({ type: CANNON.Body.STATIC, position: new CANNON.Vec3(...top) });
      const length = anchor.position.distanceTo(thing.body.position);
      world.addBody(anchor);
      const joint = new CANNON.DistanceConstraint(anchor, thing.body, length);
      world.addConstraint(joint);
      thing.leash = { top: anchor.position, length };
      thing.body.linearDamping = 0.01;
      joints.push({ joint, body: anchor });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 8), material('#20221f'));
      const beam = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), material('#20221f'));
      beam.position.set(...top);
      const a = new THREE.Vector3(...top), way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      const update = () => {
        way.copy(thing.mesh.position).sub(a);
        mesh.scale.y = way.length();
        mesh.position.copy(a).addScaledVector(way, 0.5);
        mesh.quaternion.setFromUnitVectors(up, way.normalize());
      };
      extras.push({ mesh, update }, { mesh: beam });
      scene.add(mesh, beam);
    },
    seesaw([x, y, z], size, color) {
      const plank = api.box(size, [x, y, z], color, 0.8);
      const foot = new CANNON.Body({ type: CANNON.Body.STATIC, position: new CANNON.Vec3(x, y, z) });
      world.addBody(foot);
      const joint = new CANNON.HingeConstraint(foot, plank.body, { axisA: new CANNON.Vec3(0, 0, 1), axisB: new CANNON.Vec3(0, 0, 1), collideConnected: false });
      world.addConstraint(joint);
      joints.push({ joint, body: foot });
      plank.fixed = plank.awake = true;
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.1, 0.14, 4), material('#20221f'));
      mesh.position.set(x, y - 0.09, z);
      mesh.rotation.y = Math.PI / 4;
      mesh.castShadow = true;
      extras.push({ mesh });
      scene.add(mesh);
      return plank;
    },
    line([x, y, z], width, color) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.018, 0.018), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
      mesh.position.set(x, y, z);
      extras.push({ mesh });
      scene.add(mesh);
    },
    floor() {
      const body = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() });
      body.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
      world.addBody(body);
    },
    clear() {
      for (const t of [...things, ...fixed]) {
        scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
        world.removeBody(t.body);
      }
      for (const { joint, body } of joints) { world.removeConstraint(joint); world.removeBody(body); }
      for (const { mesh } of extras) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
      joints.length = extras.length = 0;
      things.clear();
      fixed.length = 0;
    },
    setGravity(name) {
      world.gravity.set(0, GRAVITY[name], 0);
      for (const t of things) t.body.wakeUp();
    }
  };

  // Physics runs at a fixed rate and meshes are blended between the last two
  // steps, so motion stays smooth at 60, 72, 90 or 120 frames per second.
  let spare = 0;
  const goal = new THREE.Quaternion(); // three.js cannot slerp to a cannon-es quaternion directly
  // A thrown ball goes back to its shelf once it has had time to do its work.
  function comeBack(t) {
    if (!t.returns || t.holder) return;
    if (t.body.position.distanceTo(t.start) < 0.1) { t.letGo = 0; return; }
    t.letGo += STEP;
    if (t.letGo < 2.6) return;
    t.letGo = 0;
    t.body.position.copy(t.start);
    t.body.quaternion.copy(t.turn);
    t.body.velocity.setZero();
    t.body.angularVelocity.setZero();
    t.before.copy(t.start);
    t.body.sleep();
  }
  api.update = (seconds, beforeStep) => {
    spare += Math.min(seconds, 0.1);
    while (spare >= STEP) {
      for (const t of things) { t.before.copy(t.body.position); t.turnBefore.copy(t.body.quaternion); }
      beforeStep(STEP);
      world.step(STEP);
      for (const t of things) comeBack(t);
      spare -= STEP;
    }
    const blend = spare / STEP;
    for (const t of things) {
      t.mesh.position.copy(t.before).lerp(t.body.position, blend);
      t.mesh.quaternion.copy(t.turnBefore).slerp(goal.copy(t.body.quaternion), blend);
      if (t.body.position.y < -5 || t.body.position.length() > 40) {
        t.body.position.set(0, 2, -1);
        t.body.velocity.setZero();
        t.before.copy(t.body.position);
      }
    }
    for (const e of extras) e.update?.();
  };
  return api;
}
