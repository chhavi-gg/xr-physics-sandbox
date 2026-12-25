// Physics bodies and the meshes that follow them.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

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

  function register(mesh, body, options = {}) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.copy(body.position);
    mesh.quaternion.copy(body.quaternion);
    scene.add(mesh);
    world.addBody(body);
    const thing = { mesh, body, before: body.position.clone(), turnBefore: body.quaternion.clone(), ...options };
    mesh.userData.thing = thing;
    if (body.mass > 0) things.add(thing); else fixed.push(thing);
    return thing;
  }

  const material = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, ...more });

  const api = {
    world, things,
    box(size, position, color, mass = 0.4, more) {
      const [w, h, d] = size;
      const body = new CANNON.Body({ mass, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)), position: new CANNON.Vec3(...position) });
      body.sleepSpeedLimit = 0.08;
      body.sleepTimeLimit = 0.6;
      return register(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.08), material(color, more)), body);
    },
    ball(radius, position, color, mass = 0.6, more) {
      const body = new CANNON.Body({ mass, shape: new CANNON.Sphere(radius), position: new CANNON.Vec3(...position), linearDamping: 0.05, angularDamping: 0.2 });
      body.sleepSpeedLimit = 0.08;
      return register(new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 24), material(color, more)), body);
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
      things.clear();
      fixed.length = 0;
    },
    setGravity(y) {
      world.gravity.set(0, y, 0);
      for (const t of things) t.body.wakeUp();
    }
  };

  // Physics runs at a fixed rate and meshes are blended between the last two
  // steps, so motion stays smooth at 60, 72, 90 or 120 frames per second.
  let spare = 0;
  const goal = new THREE.Quaternion(); // three.js cannot slerp to a cannon-es quaternion directly
  api.update = (seconds, beforeStep) => {
    spare += Math.min(seconds, 0.1);
    while (spare >= STEP) {
      for (const t of things) { t.before.copy(t.body.position); t.turnBefore.copy(t.body.quaternion); }
      beforeStep(STEP);
      world.step(STEP);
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
  };
  return api;
}
