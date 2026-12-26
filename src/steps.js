// The game: one small task at a time. Units are metres and kilograms.
// Each step builds its scene, then reports how far along the player is: [done, needed].
const RED = '#d92323', BLUE = '#4a8cff', YELLOW = '#ffc937', GREEN = '#2fa86b', INK = '#101b33', WHITE = '#ffffff';
const STAND = '#c3c8b6';
const COLORS = [RED, YELLOW, BLUE, GREEN, INK, WHITE];
const Z = -1.5; // most things stand here, straight in front of you

export const GRAVITY = { Earth: -9.81, Mars: -3.72, Moon: -1.62, None: 0 };

// ---------- pieces used in many steps ----------
const table = (w, width = 1.6, top = 0.7, x = 0, z = Z) => w.box([width, top, 0.7], [x, top / 2, z], STAND, 0, { roughness: 0.9 });
const post = (w, x, top, z = Z, size = 0.2) => w.box([size, top, size], [x, top / 2, z], STAND, 0, { roughness: 0.9 });
const steel = { metalness: 0.85, roughness: 0.22 };

// Balls on a small shelf near you. After a throw they come back by themselves.
function shelf(w, balls = 3, radius = 0.085, mass = 1.4) {
  w.box([0.95, 0.04, 0.24], [0, 0.58, -0.55], STAND, 0, { roughness: 0.9 });
  return Array.from({ length: balls }, (_, i) => w.ball(radius, [(i - (balls - 1) / 2) * 0.3, 0.6 + radius, -0.55], '#aeb4b8', mass, steel, { returns: true }));
}
function pyramid(w, rows, z = Z, top = 0.7) {
  const blocks = [];
  for (let row = 0; row < rows; row++) for (let i = 0; i < rows - row; i++)
    blocks.push(w.box([0.16, 0.16, 0.16], [(i - (rows - 1 - row) / 2) * 0.166, top + 0.081 + row * 0.161, z], COLORS[row % 6], 0.2));
  return blocks;
}
function tower(w, x, rows, z = Z, top = 0.7) {
  const blocks = [];
  for (let row = 0; row < rows; row++) for (let i = 0; i < 3; i++) {
    const offset = (i - 1) * 0.102, turn = row % 2;
    blocks.push(w.box(turn ? [0.1, 0.06, 0.306] : [0.306, 0.06, 0.1], [x + (turn ? offset : 0), top + 0.032 + row * 0.0605, z + (turn ? 0 : offset)], COLORS[(row + i) % 6], 0.12));
  }
  return blocks;
}

// ---------- ways to win ----------
const moved = (t, far = 0.2) => t.body.position.y < t.start.y - 0.12 || Math.hypot(t.body.position.x - t.start.x, t.body.position.z - t.start.z) > far;
const down = (list, need = list.length) => () => [Math.min(need, list.filter((t) => moved(t)).length), need];
const slow = (t) => !t.holder && t.body.velocity.length() < 0.25;
const inside = (t, b) => !t.holder && Math.abs(t.body.position.x - b.x) < b.size / 2 && Math.abs(t.body.position.z - b.z) < b.size / 2 && t.body.position.y > b.y - 0.02 && t.body.position.y < b.y + 0.32;

export const STEPS = [
  { name: 'Pick it up', goal: 'Put the ball in the box', how: 'Press the ball, carry it over the box, and let go.', learned: 'When you let go, gravity does the rest.',
    build(w) {
      table(w);
      const ball = w.ball(0.09, [-0.5, 0.79, Z], RED, 0.6), box = w.bin([0.42, 0.7, Z], 0.36, GREEN);
      this.show = { from: [-0.5, 0.79, Z], to: [0.42, 1.1, Z] };
      return () => [Number(inside(ball, box)), 1];
    } },
  { name: 'First throw', goal: 'Knock all three blocks away', how: 'Pick up a ball and flick it at a block. It flies where you point.', learned: 'The faster you flick, the harder it hits.',
    build(w) {
      table(w);
      const blocks = [-0.45, 0, 0.45].map((x, i) => w.box([0.17, 0.26, 0.17], [x, 0.831, Z], [RED, YELLOW, BLUE][i], 0.25));
      shelf(w);
      this.show = { from: [0, 0.68, -0.55], to: [0, 0.85, Z], flick: true };
      return down(blocks);
    } },
  { name: 'Sort them', goal: 'Red blocks in the red box, blue in the blue box', how: 'Carry each block to the box of the same colour.', learned: 'Things you hold are still solid. They bump into each other.',
    build(w) {
      table(w, 1.9);
      const red = w.bin([-0.72, 0.7, Z], 0.38, RED), blue = w.bin([0.72, 0.7, Z], 0.38, BLUE);
      const blocks = [BLUE, RED, BLUE, RED].map((c, i) => [w.box([0.13, 0.13, 0.13], [(i - 1.5) * 0.21, 0.766, Z], c, 0.2), c === RED ? red : blue]);
      return () => [blocks.filter(([t, b]) => inside(t, b)).length, 4];
    } },
  { name: 'Stack three', goal: 'Build a tower of three blocks', how: 'Lower each block gently, then let go.', learned: 'A tower stands while its middle stays above its base.', hold: 1,
    build(w) {
      table(w);
      const blocks = [-0.55, 0, 0.55].map((x, i) => w.box([0.22, 0.22, 0.22], [x, 0.811, Z], [YELLOW, BLUE, RED][i], 0.4));
      this.show = { from: [-0.55, 0.81, Z], to: [0, 1.05, Z] };
      return () => {
        const high = blocks.filter(slow).map((t) => t.body.position.y).sort();
        return [Math.max(1, 1 + high.filter((y) => y > 0.95 && y < 1.14).length + high.filter((y) => y >= 1.14).length), 3];
      };
    } },
  { name: 'Bring it down', goal: 'Knock 18 blocks out of the tower', how: 'Flick a ball low and fast.', learned: 'Hit a tower low down and everything above it falls too.',
    build(w) { table(w); const blocks = tower(w, 0, 12); shelf(w); return down(blocks, 18); } },
  { name: 'Through the ring', goal: 'Throw a ball through the ring', how: 'Point at the middle of the ring as you flick.', learned: 'A thrown ball always curves down a little, so aim a touch high.',
    build(w) {
      post(w, 0, 0.95, -1.7, 0.1);
      const ring = w.ring([0, 1.22, -1.7], 0.25, GREEN), balls = shelf(w);
      let passed = 0;
      return () => {
        if (balls.some((b) => !b.holder && Math.hypot(b.body.position.x, b.body.position.y - ring.y, b.body.position.z - ring.z) < 0.18)) passed = 1;
        return [passed, 1];
      };
    } },
  { name: 'Pyramid', goal: 'Knock 12 blocks out of place', how: 'Aim for the bottom corners.', learned: 'Each block holds up the ones above it.',
    build(w) { table(w); const blocks = pyramid(w, 6); shelf(w); return down(blocks, 12); } },
  { name: 'Roll it', goal: 'Knock over the pins with the slope', how: 'Put the ball at the top of the slope and let go.', learned: 'Height turns into speed on the way down.',
    build(w) {
      table(w, 2);
      w.box([1.0, 0.04, 0.34], [-0.42, 0.93, Z], '#c9ccc2', 0, { roughness: 0.8 }, { tilt: -0.42 });
      const pins = [[0.42, 0], [0.54, -0.07], [0.54, 0.07]].map(([x, z]) => w.box([0.07, 0.24, 0.07], [x, 0.821, Z + z], RED, 0.08));
      w.box([0.24, 0.5, 0.24], [0.9, 0.25, -0.95], STAND, 0);
      w.ball(0.095, [0.9, 0.596, -0.95], INK, 1.6, { roughness: 0.3 });
      this.show = { from: [0.9, 0.596, -0.95], to: [-0.72, 1.3, Z] };
      return down(pins);
    } },
  { name: 'Light or heavy', goal: 'Push the big box off its stand', how: 'One ball is foam and one is steel. Try them both.', learned: 'At the same speed, more weight pushes harder.',
    build(w) {
      post(w, 0, 0.75, Z, 0.4);
      const crate = w.box([0.36, 0.36, 0.36], [0, 0.931, Z], YELLOW, 3.2);
      w.box([0.95, 0.04, 0.24], [0, 0.58, -0.55], STAND, 0, { roughness: 0.9 });
      w.ball(0.11, [-0.25, 0.71, -0.55], '#ffd9e6', 0.05, { roughness: 1 }, { returns: true });
      w.ball(0.11, [0.25, 0.71, -0.55], '#aeb4b8', 5, steel, { returns: true });
      return down([crate]);
    } },
  { name: 'Build a bridge', goal: 'Lay the long plank across both posts', how: 'Hold the plank by its middle and lower it onto the posts.', learned: 'A bridge pushes down on both of its ends.', hold: 1,
    build(w) {
      table(w, 1.9, 0.5);
      for (const x of [-0.42, 0.42]) w.box([0.16, 0.5, 0.3], [x, 0.75, Z], '#c9ccc2', 0);
      const plank = w.box([1.15, 0.06, 0.17], [0, 0.531, Z + 0.26], RED, 0.6);
      this.show = { from: [0, 0.53, Z + 0.26], to: [0, 1.2, Z] };
      return () => [Number(slow(plank) && plank.body.position.y > 1 && plank.body.position.y < 1.1 && Math.abs(plank.body.position.x) < 0.3), 1];
    } },
  { name: 'On the Moon', goal: 'Knock 10 blocks away on the Moon', how: 'Throw as before, then watch how slowly things fall.', learned: 'The Moon pulls about six times less than the Earth.', gravity: 'Moon',
    build(w) { table(w); const blocks = pyramid(w, 5); shelf(w); return down(blocks, 10); } },
  { name: 'Over the wall', goal: 'Hit the yellow block behind the wall', how: 'Point just above the wall as you flick.', learned: 'A higher path clears things that are in the way.',
    build(w) {
      for (let row = 0; row < 5; row++) for (let i = 0; i < 5 - (row % 2); i++) w.box([0.3, 0.22, 0.14], [(i - (4 - (row % 2)) / 2) * 0.303, 0.111 + row * 0.221, -1.45], row % 2 ? '#f0f1ec' : '#d5d8ce', 1.5);
      post(w, 0, 1.18, -2.2, 0.26);
      const gold = w.box([0.2, 0.3, 0.2], [0, 1.331, -2.2], YELLOW, 0.3);
      shelf(w);
      return down([gold]);
    } },
  { name: 'Keep it safe', goal: 'Knock the red blocks away, but keep the yellow ball safe', how: 'Take your time. If the yellow ball falls, the step starts again.', learned: 'Slow and careful beats hard and fast.',
    build(w) {
      table(w, 1.9);
      const red = [-0.72, -0.4, 0.4, 0.72].map((x) => w.box([0.15, 0.24, 0.15], [x, 0.821, Z], RED, 0.2));
      w.box([0.16, 0.34, 0.16], [0, 0.87, Z], '#c9ccc2', 0);
      for (const [x, z] of [[-0.06, 0], [0.06, 0], [0, 0.06], [0, -0.06]]) w.box([x ? 0.02 : 0.14, 0.03, x ? 0.14 : 0.02], [x, 1.055, Z + z], '#c9ccc2', 0);
      const gold = w.ball(0.07, [0, 1.111, Z], YELLOW, 0.3);
      shelf(w);
      const count = down(red);
      return () => (gold.body.position.y < 0.95 ? 'again' : count());
    } },
  { name: 'Wrecking ball', goal: 'Swing the ball and knock out 15 blocks', how: 'Pull the black ball to the left, then let go.', learned: 'A swinging ball is fastest at the bottom.',
    build(w) {
      table(w);
      const blocks = tower(w, 0.38, 9), ball = w.ball(0.13, [-0.25, 0.98, Z], INK, 5, { roughness: 0.3, metalness: 0.4 });
      w.rope(ball, [-0.25, 1.78, Z]);
      this.show = { from: [-0.25, 0.98, Z], to: [-0.95, 1.4, Z] };
      return down(blocks, 15);
    } },
  { name: 'No gravity', goal: 'Hit all five floating blocks', how: 'Nothing falls here. Throw straight at each one.', learned: 'With no gravity, a thrown thing keeps going in a straight line.', gravity: 'None',
    build(w) {
      const blocks = [[-0.7, 1.1], [-0.35, 1.5], [0, 1.05], [0.38, 1.45], [0.72, 1.0]].map(([x, y], i) => w.box([0.19, 0.19, 0.19], [x, y, -1.6], COLORS[i % 4], 0.2, {}, { turn: [0.4 * i, 0.7 * i, 0.2] }));
      shelf(w);
      return () => [blocks.filter((t) => t.body.position.distanceTo(t.start) > 0.08).length, 5];
    } },
  { name: 'Seesaw', goal: 'Send the yellow block over the green line', how: 'Drop the black ball on the raised end of the plank.', learned: 'A lever swaps a push at one end for a lift at the other.',
    build(w) {
      table(w, 1.9, 0.6);
      w.seesaw([0, 0.76, Z], [1.3, 0.05, 0.26], '#c9ccc2');
      const block = w.box([0.12, 0.12, 0.12], [-0.55, 0.86, Z], YELLOW, 0.12), ball = w.ball(0.12, [0.9, 0.621, -0.95], INK, 6, { roughness: 0.3 });
      w.box([0.26, 0.5, 0.26], [0.9, 0.25, -0.95], STAND, 0);
      block.awake = true;
      w.line([0, 1.25, Z - 0.1], 1.5, GREEN);
      this.show = { from: [0.9, 0.62, -0.95], to: [0.52, 1.5, Z] };
      let flew = 0;
      return () => { if (!block.holder && block.body.position.y > 1.25) flew = 1; return [flew, 1]; };
    } },
  { name: 'The castle', goal: 'Knock both red flags off the castle', how: 'The flags stand on the two towers.', learned: 'Overlapping bricks make a wall much stronger.',
    build(w) {
      const L = 0.24, H = 0.12, z = -2;
      for (let row = 0; row < 6; row++) for (let i = 0; i < 6 - (row % 2); i++)
        w.box([L, H, 0.12], [(i - (5 - (row % 2)) / 2) * (L + 0.003), H / 2 + 0.001 + row * (H + 0.001), z], row % 2 ? '#f0f1ec' : '#d5d8ce', 0.3);
      const flags = [-1, 1].map((side) => {
        for (let row = 0; row < 5; row++) w.box([0.3, 0.2, 0.3], [side * 0.92, 0.101 + row * 0.201, z], row % 2 ? '#3a3d38' : INK, 0.8);
        return w.box([0.14, 0.2, 0.14], [side * 0.92, 1.106, z], RED, 0.1);
      });
      shelf(w);
      return down(flags);
    } },
  { name: 'The big one', goal: 'Knock down 35 blocks', how: 'Use everything you have learned.', learned: 'You finished every step. Free play is open: build and break what you like.',
    build(w) {
      table(w, 2.1);
      const blocks = [...tower(w, -0.72, 8), ...tower(w, 0.72, 8), ...pyramid(w, 4)];
      shelf(w, 3, 0.1, 2.4);
      return down(blocks, 35);
    } },
  { name: 'Free play', free: true, goal: 'Build and break whatever you like', how: 'Add blocks and balls, and change the gravity.',
    build(w) { table(w); pyramid(w, 4); shelf(w, 2); return null; } }
];
