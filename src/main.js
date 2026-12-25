import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { createWorld } from './world.js';
import { SETUPS, GRAVITY } from './setups.js';
import { Grabber } from './grab.js';

const $ = (id) => document.getElementById(id);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.xr.enabled = true;
$('view').append(renderer.domElement);
// Only offer VR where a headset can use it.
navigator.xr?.isSessionSupported('immersive-vr').then((ok) => {
  if (ok) document.body.append(VRButton.createButton(renderer, { optionalFeatures: ['hand-tracking'] }));
}).catch(() => {});

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171c2b');
scene.fog = new THREE.Fog('#171c2b', 5, 16);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.3;

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
camera.position.set(1.15, 1.75, 0.75);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.set(0, 0.9, -1.5);
orbit.maxPolarAngle = Math.PI / 2 - 0.05;
orbit.enableDamping = true;
orbit.update();

const key = new THREE.SpotLight('#ffe8c9', 110, 16, 0.55, 0.7);
key.position.set(2.4, 5, 1.4);
key.target.position.set(0, 0.5, -1.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.normalBias = 0.01;
const rim = new THREE.PointLight('#5b8cff', 16, 9);
rim.position.set(-2.6, 2.2, -3.4);
scene.add(key, key.target, rim);

const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: '#232b40', roughness: 0.75 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
const grid = new THREE.GridHelper(24, 48, '#3f4c70', '#2c3651');
grid.position.y = 0.002;
scene.add(ground, grid);

const physics = createWorld(scene);
physics.floor();
let setup = 0, speed = 1;
const grabbers = [];

function load(index) {
  grabbers.forEach((g) => g.drop());
  setup = index % SETUPS.length;
  physics.clear();
  SETUPS[setup].build(physics);
  // Stacks start asleep, so they stand perfectly still until something touches them.
  for (const t of physics.things) t.body.sleep();
}
load(0);

// ---------- buttons ----------
for (const [name, value] of Object.entries(GRAVITY)) {
  const b = document.createElement('button');
  b.textContent = name;
  b.setAttribute('aria-pressed', name === 'Earth');
  b.onclick = () => {
    physics.setGravity(value);
    for (const other of $('gravity').children) other.setAttribute('aria-pressed', other === b);
  };
  $('gravity').append(b);
}
$('scene').onclick = () => load(setup + 1);
$('reset').onclick = () => load(setup);
$('slow').onclick = () => {
  speed = speed === 1 ? 0.2 : 1;
  $('slow').setAttribute('aria-pressed', speed !== 1);
};

// ---------- mouse and touch ----------
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
const still = new THREE.Quaternion();
const mouse = new Grabber();
grabbers.push(mouse);
const aim = (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(pointer, camera);
};
const meshes = () => [...physics.things].map((t) => t.mesh);

// Capture phase: this runs before OrbitControls sees the event.
renderer.domElement.addEventListener('pointerdown', (e) => {
  aim(e);
  const found = ray.intersectObjects(meshes(), false)[0];
  if (!found || !e.isPrimary) return;
  orbit.enabled = false;
  plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), found.point);
  mouse.take(found.object.userData.thing, found.point, still);
}, { capture: true });
addEventListener('pointermove', (e) => {
  if (!mouse.held || !e.isPrimary) return;
  aim(e);
  if (ray.ray.intersectPlane(plane, hit)) {
    hit.y = Math.max(hit.y, 0.05);
    mouse.move(hit, still);
  }
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { mouse.drop(); orbit.enabled = true; });

// ---------- controllers and hands ----------
const controllerModels = new XRControllerModelFactory(), handModels = new XRHandModelFactory();
const REACH = 0.14;
for (const index of [0, 1]) {
  const space = renderer.xr.getController(index), grip = renderer.xr.getControllerGrip(index), hand = renderer.xr.getHand(index);
  grip.add(controllerModels.createControllerModel(grip));
  hand.add(handModels.createHandModel(hand, 'mesh'));
  const beam = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.5 })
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
      if (d < distance) { best = t; distance = d; }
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
  space.addEventListener('squeezestart', () => load(setup + 1));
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
};
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const seconds = clock.getDelta();
  if (renderer.xr.isPresenting) for (const g of grabbers) g.track?.();
  else orbit.update();
  physics.update(seconds * speed, () => { for (const g of grabbers) g.step(); });
  renderer.render(scene, camera);
});

// Handy in the browser console, and used to test the project.
window.sandbox = { physics, load, scene, camera, renderer };
