# XR Physics Sandbox

Pick up blocks, throw them and knock things down, in VR or with a mouse. Then turn gravity down to the Moon's and do it again.

**[Open the live demo](https://chhavi-gg.github.io/xr-physics-sandbox/)**

![A steel ball smashing through a tower of coloured blocks](docs/hit.jpg)

| Tower | Pyramid | Castle |
|---|---|---|
| ![Coloured block tower](docs/tower.jpg) | ![Block pyramid](docs/pyramid.jpg) | ![Brick wall breaking](docs/castle.jpg) |

## Controls

| | Grab | Throw | Next setup |
|---|---|---|---|
| **VR controllers** | Trigger, near or pointing | Let go while moving | Grip button |
| **Hand tracking** | Pinch | Open your fingers while moving | On the page, before entering VR |
| **Mouse or touch** | Drag a block | Let go while moving | Button |

Gravity can be Earth, Mars, Moon or none. Slow motion runs at one fifth of normal speed.

## How it works

![Read the hand, pull the block, and let it fly when released](docs/how.jpg)

**Held things are still solid.** The easy way to hold an object is to stick it to the hand. It then passes through everything. Here a held block is given the *speed* it needs to reach your hand, so it still pushes, bumps and gets stuck like a real one. See [`grab.js`](src/grab.js).

**Throwing needs no code.** The block is already moving at the speed of your hand. Letting go just stops steering it.

**Physics runs on its own clock.** Headsets draw at 72, 90 or 120 frames per second. If physics followed the screen, a tower could stand on one headset and fall on another. It always steps 1/90 of a second, and the picture blends between steps. See [`world.js`](src/world.js).

**Stacks start asleep.** Physics engines let tall stacks creep slowly. Resting blocks are left alone until something touches them.

## Run it on your computer

```
git clone https://github.com/chhavi-gg/xr-physics-sandbox.git
cd xr-physics-sandbox
npx serve .
```

Open the address it prints. There is no build step and nothing to install. The first visit needs the internet, because libraries load from a CDN.

To use it in a headset, open the live demo in the headset's browser and press **Enter VR**.

## Build your own setup

Add an entry to `SETUPS` in [`setups.js`](src/setups.js). Sizes are in metres and the last number is weight in kilograms:

```js
{ name: 'Gate', build(w) {
  w.box([0.2, 1, 0.2], [-0.5, 0.5, -1.5], '#8fa3bf', 1);
  w.box([0.2, 1, 0.2], [ 0.5, 0.5, -1.5], '#8fa3bf', 1);
  w.box([1.4, 0.15, 0.2], [0, 1.08, -1.5], '#ef476f', 0.6);
} }
```

## Why there are no dominoes

A domino run was the first idea. It was dropped. Thin boxes leaning on each other crawled in slow motion, because the engine struggles with long chains of light, touching objects. Chunky blocks behave far better. If you want dominoes, try a stronger engine such as Rapier.

## Tested

Mouse throwing, all three setups, and entering VR, grabbing, lifting and releasing with a controller in an emulated Meta Quest 3. Not yet tried on a real headset, and hand tracking hasn't been tested.

## Built with

[three.js](https://threejs.org) (MIT) and [cannon-es](https://github.com/pmndrs/cannon-es) (MIT).

## Licence

MIT. See [LICENSE](LICENSE).
