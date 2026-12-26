// Page text is invisible inside a headset, so the task is painted on a board in the scene.
import * as THREE from 'three';

export function createSign() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 400;
  const g = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshBasicMaterial({ map, fog: false }));
  mesh.position.set(0, 2.15, -3);
  mesh.visible = false;
  return {
    mesh,
    write(i, step, done = false) {
      g.fillStyle = done ? '#fde8e8' : '#ffffff';
      g.fillRect(0, 0, 1280, 400);
      g.fillStyle = '#111111';
      g.textAlign = 'center';
      g.font = '600 44px system-ui, sans-serif';
      g.fillText(step.free ? 'Free play' : `Step ${i + 1}`, 640, 80, 1180);
      g.font = '700 66px system-ui, sans-serif';
      g.fillText(done ? 'Well done' : step.goal, 640, 178, 1180);
      g.font = '42px system-ui, sans-serif';
      g.fillText(done ? step.learned : step.how, 640, 262, 1180);
      g.fillStyle = '#555555';
      g.font = '36px system-ui, sans-serif';
      g.fillText(done || step.free ? 'Press the grip button for the next step' : 'Trigger or pinch to hold. Grip button to try again', 640, 340, 1180);
      map.needsUpdate = true;
    }
  };
}
