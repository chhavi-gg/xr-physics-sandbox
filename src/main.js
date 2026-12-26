import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { createWorld, STEP } from './world.js';
import { STEPS } from './steps.js';
import { Grabber } from './grab.js';
import { createGuide } from './guide.js';
import { createSign } from './sign.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
document.getElementById('view').append(renderer.domElement);
// Only offer VR where a headset can use it.
navigator.xr?.isSessionSupported('immersive-vr').then((ok) => {
  if (ok) document.body.append(VRButton.createButton(renderer, { optionalFeatures: ['hand-tracking'] }));
}).catch(() => {});

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f5f6f8');
scene.fog = new THREE.Fog('#f5f6f8', 6, 13);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 60);
const orbit = new OrbitControls(camera, renderer.domElement);
Object.assign(orbit, { maxPolarAngle: Math.PI / 2 - 0.03, enableDamping: true, enablePan: false, minDistance: 1.4, maxDistance: 7 });

const key = new THREE.DirectionalLight('#fff6e6', 1.75);
key.position.set(2.2, 5, 2.2);
key.target.position.set(0, 0.4, -1.4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 11 });
key.shadow.normalBias = 0.012;
key.shadow.radius = 5;
scene.add(key, key.target);

const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: '#e3e6eb', roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
const grid = new THREE.GridHelper(24, 48, '#c5ccd6', '#d3d8e0');
grid.position.y = 0.002;
scene.add(ground, grid);

const physics = createWorld(scene);
physics.floor();
const sign = createSign();
scene.add(sign.mesh);
const grabbers = [];

// ---------- steps ----------
let index = 0, check = null, held = 0, complete = false, speed = 1;
function lookAhead() {
  // Step back on narrow screens, so the whole table fits.
  const wide = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  const back = Math.max(2.9, 2.0 / wide);
  orbit.target.set(0, 1.04, -1.5);
  camera.position.set(0, 1.04 + back * 0.22, -1.5 + back * 0.975);
  orbit.update();
}
function load(next) {
  for (const g of grabbers) g.drop();
  index = (next + STEPS.length) % STEPS.length;
  const step = STEPS[index];
  physics.clear();
  physics.setGravity(step.gravity ?? 'Earth');
  held = 0;
  complete = false;
  check = step.build(physics);
  // Stacks start asleep, so they stand perfectly still until something touches them.
  for (const t of physics.things) if (!t.awake) t.body.sleep();
  lookAhead();
  guide.open(index, step);
  sign.write(index, step);
}
function judge() {
  if (!check || complete) return;
  const result = check();
  if (result === 'again') { load(index); guide.say('It fell, so here is a fresh start.'); return; }
  const [done, need] = result;
  guide.progress(done, need);
  held = done >= need ? held + STEP : 0;
  if (held < (STEPS[index].hold ?? 0.25)) return;
  complete = true;
  guide.finish(index, STEPS[index]);
  sign.write(index, STEPS[index], true);
}

const guide = createGuide({
  steps: STEPS,
  load: (i) => load(i),
  again: () => load(index),
  next: () => load(index + 1),
  slow: (on) => { speed = on ? 0.2 : 1; },
  gravity: (name) => physics.setGravity(name),
  add(kind) {
    const x = (Math.random() - 0.5) * 0.9, color = ['#d92323', '#4a8cff', '#ffc937', '#2fa86b'][Math.floor(Math.random() * 4)];
    if (physics.things.size > 90) return guide.say('That is a lot of blocks. Try again to clear the table.');
    if (kind === 'ball') physics.ball(0.09, [x, 1.7, -1.5], color, 0.8);
    else if (kind === 'plank') physics.box([0.6, 0.05, 0.18], [x, 1.7, -1.5], color, 0.4);
    else physics.box([0.16, 0.16, 0.16], [x, 1.7, -1.5], color, 0.25);
  },
  project(point) {
    const v = new THREE.Vector3(...point).project(camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }
});

// ---------- mouse and touch ----------
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
const still = new THREE.Quaternion(), offset = new THREE.Vector3();
const mouse = new Grabber();
grabbers.push(mouse);
let trail = [];
const aim = (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(pointer, camera);
};
const meshes = () => [...physics.things].filter((t) => !t.fixed).map((t) => t.mesh);

// Capture phase: this runs before OrbitControls sees the event.
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  aim(e);
  const found = ray.intersectObjects(meshes(), false)[0];
  if (!found) return;
  orbit.enabled = false;
  const thing = found.object.userData.thing;
  // Carry things in an upright plane. A thing waiting to one side is brought level with the table.
  const z = thing.returns || Math.abs(thing.start.z + 1.5) > 0.7 ? thing.body.position.z : -1.5;
  plane.set(new THREE.Vector3(0, 0, 1), -z);
  if (!ray.ray.intersectPlane(plane, hit)) hit.copy(found.point);
  offset.copy(thing.body.position).sub(hit).setZ(0).clampLength(0, 0.12);
  offset.z = z - thing.body.position.z;
  mouse.take(thing, new THREE.Vector3().copy(thing.body.position), still);
  mouse.move(hit.add(offset).setZ(z), still);
  trail = [[e.clientX, e.clientY, performance.now()]];
  guide.touched();
}, { capture: true });
addEventListener('pointermove', (e) => {
  if (!mouse.held || !e.isPrimary) {
    if (!e.buttons && e.target === renderer.domElement) { aim(e); renderer.domElement.style.cursor = ray.intersectObjects(meshes(), false).length ? 'grab' : ''; }
    return;
  }
  renderer.domElement.style.cursor = 'grabbing';
  aim(e);
  trail.push([e.clientX, e.clientY, performance.now()]);
  trail = trail.filter(([, , t]) => performance.now() - t < 110);
  if (ray.ray.intersectPlane(plane, hit)) {
    hit.y += offset.y;
    hit.x += offset.x;
    hit.y = Math.max(hit.y, 0.08);
    mouse.move(hit, still);
  }
});

// A flick sends the ball at whatever is under the pointer. It is aimed a little high,
// by just enough to cancel the drop on the way.
function flick(e) {
  const old = trail.find(([, , t]) => performance.now() - t < 110);
  if (!old || !mouse.held) return null;
  const seconds = Math.max(0.016, (performance.now() - old[2]) / 1000);
  const quick = Math.hypot(e.clientX - old[0], e.clientY - old[1]) / innerHeight / seconds;
  if (quick < 0.75) return null;
  aim(e);
  const from = mouse.held.body.position, things = meshes().filter((m) => m !== mouse.held.mesh && !m.userData.thing.returns);
  const seen = ray.intersectObjects(things, false)[0]?.point ?? ray.ray.at(3.4, new THREE.Vector3());
  const way = seen.clone().sub(from), distance = way.length(), pace = Math.min(10.5, 4.5 + quick * 1.8);
  way.multiplyScalar(pace / distance);
  way.y += 0.5 * -physics.world.gravity.y * (distance / pace);
  return way;
}
addEventListener('pointerup', (e) => { if (e.isPrimary) { mouse.drop(flick(e)); orbit.enabled = true; } });
addEventListener('pointercancel', () => { mouse.drop(); orbit.enabled = true; });

// ---------- controllers and hands ----------
const controllerModels = new XRControllerModelFactory(), handModels = new XRHandModelFactory();
const REACH = 0.14;
for (const i of [0, 1]) {
  const space = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i);
  grip.add(controllerModels.createControllerModel(grip));
  hand.add(handModels.createHandModel(hand, 'mesh'));
  const beam = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: '#20221f', transparent: true, opacity: 0.5 })
  );
  space.add(beam);
  scene.add(space, grip, hand);

  const grabber = new Grabber();
  grabbers.push(grabber);
  const position = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const read = () => {
    space.updateWorldMatrix(true, false);
    space.matrixWorld.decompose(position, rotation, new THREE.Vector3());
  };
  const near = () => {
    let best = null, distance = REACH;
    for (const t of physics.things) {
      const d = t.mesh.position.distanceTo(position);
      if (!t.fixed && d < distance) { best = t; distance = d; }
    }
    return best;
  };
  // Trigger on a controller, pinch on a tracked hand: WebXR reports both as "select".
  space.addEventListener('selectstart', (event) => {
    read();
    ray.set(position, new THREE.Vector3(0, 0, -1).applyQuaternion(rotation));
    const thing = near() ?? ray.intersectObjects(meshes(), false)[0]?.object.userData.thing;
    if (grabber.take(thing, position, rotation)) event.data?.gamepad?.hapticActuators?.[0]?.pulse?.(0.5, 40);
  });
  space.addEventListener('selectend', () => grabber.drop());
  space.addEventListener('disconnected', () => grabber.drop());
  // Grip button: go on when the step is done, otherwise try it again.
  space.addEventListener('squeezestart', () => load(complete || STEPS[index].free ? index + 1 : index));
  grabber.track = () => {
    beam.visible = !grabber.held;
    if (!grabber.held) return;
    read();
    grabber.move(position, rotation);
  };
}

// ---------- loop ----------
const resize = () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  lookAhead();
};
addEventListener('resize', resize);
resize();
load(guide.first());

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const seconds = clock.getDelta();
  sign.mesh.visible = renderer.xr.isPresenting;
  if (renderer.xr.isPresenting) for (const g of grabbers) g.track?.();
  else orbit.update();
  physics.update(seconds * speed, () => { judge(); for (const g of grabbers) g.step(); });
  renderer.render(scene, camera);
});

// Handy in the browser console, and used to test the project.
window.sandbox = { physics, load, scene, camera, renderer, STEPS, get index() { return index; }, get complete() { return complete; } };
