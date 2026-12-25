// Each setup fills the space in front of the player. Units are metres.
const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#3a9bdc', '#f78c6b', '#a78bfa'];

function plinth(w, z, h) {
  w.box([1.5, h, 0.7], [0, h / 2, z], '#39435e', 0, { roughness: 0.8 });
}

export const SETUPS = [
  { name: 'Tower', build(w) {
    plinth(w, -1.5, 0.7);
    for (let row = 0; row < 12; row++) for (let i = 0; i < 3; i++) {
      const offset = (i - 1) * 0.102, turn = row % 2;
      w.box(turn ? [0.1, 0.06, 0.306] : [0.306, 0.06, 0.1], [turn ? offset : 0, 0.732 + row * 0.0605, -1.5 + (turn ? 0 : offset)], COLORS[(row + i) % 6], 0.12);
    }
    w.ball(0.09, [-0.55, 0.8, -1.35], '#f4f4f8', 1.4, { metalness: 0.9, roughness: 0.18 });
    w.ball(0.09, [0.55, 0.8, -1.35], '#f4f4f8', 1.4, { metalness: 0.9, roughness: 0.18 });
  } },
  { name: 'Pyramid', build(w) {
    plinth(w, -1.7, 0.7);
    for (let row = 0; row < 6; row++) for (let i = 0; i < 6 - row; i++)
      w.box([0.16, 0.16, 0.16], [(i - (5 - row) / 2) * 0.166, 0.781 + row * 0.161, -1.7], COLORS[row], 0.2);
    for (let i = 0; i < 4; i++) w.ball(0.075, [-0.45 + i * 0.3, 0.08, -0.8], '#f4f4f8', 0.8, { metalness: 0.9, roughness: 0.18 });
  } },
  { name: 'Castle', build(w) {
    const L = 0.24, H = 0.12, z = -2;
    for (let row = 0; row < 6; row++) for (let i = 0; i < 6 - (row % 2); i++) // overlapping bricks, like a real wall
      w.box([L, H, 0.12], [(i - (5 - (row % 2)) / 2) * (L + 0.003), H / 2 + 0.001 + row * (H + 0.001), z], row % 2 ? '#d9a066' : '#c98a55', 0.3);
    for (const side of [-1, 1]) {
      for (let row = 0; row < 5; row++) w.box([0.3, 0.2, 0.3], [side * 0.92, 0.101 + row * 0.201, z], row % 2 ? '#8fa3bf' : '#7a8fae', 0.8);
      w.box([0.12, 0.12, 0.12], [side * 0.92, 1.066, z], '#ef476f', 0.1);
    }
    for (let i = 0; i < 5; i++) w.ball(0.09, [-0.6 + i * 0.3, 0.09, -0.9], '#f4f4f8', 1.6, { metalness: 0.9, roughness: 0.18 });
  } }
];

export const GRAVITY = { Earth: -9.81, Mars: -3.72, Moon: -1.62, None: 0 };
