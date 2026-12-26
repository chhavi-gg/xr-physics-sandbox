# XR Physics Sandbox

Learn how things move by playing. Pick things up, throw them and knock them down, in 18 small steps, with a mouse, a finger or a VR headset.

**[Play it](https://chhavi-gg.github.io/xr-physics-sandbox/)**

![Two towers and a pyramid of coloured blocks on a table, with three steel balls in front](docs/tower.jpg)

| Before you start | |
| --- | --- |
| **Who it's for** | Students, teachers and anyone who likes knocking things down |
| **Know first** | Nothing to play. JavaScript to add a step |
| **Why it matters** | You remember why a tower falls much better when you pushed it |
| **At the end** | You have felt 18 ideas about weight, speed and balance, not only read them |
| **Time and cost** | About 30 minutes to play, free. Works with or without a headset |

| Start here | On the Moon | Wrecking ball |
|---|---|---|
| ![Carry, throw and look around](docs/start.jpg) | ![Blocks floating down slowly](docs/moon.jpg) | ![A hand shows where to press](docs/ball.jpg) |

## How to play

1. Read the goal at the top.
2. Watch the small hand. In many steps it shows the move.
3. Do it. The bar fills up as you get closer.
4. Press **Next step**. Your place is saved in your browser.

Stuck? Press **Try again** for a fresh start, or **Slow motion** to see what happens.

| | Carry | Throw | Look around |
|---|---|---|---|
| **Mouse or touch** | Drag it, then let go | Drag a ball quickly towards a target and let go | Drag an empty place |
| **VR controllers** | Hold the trigger | Let go while moving | Turn your head |
| **Hand tracking** | Pinch | Open your fingers while moving | Turn your head |

In VR the goal is on a board in front of you, and the grip button starts the step again or goes to the next one.

## The 18 steps

| | Step | What you learn |
|---|---|---|
| 1 | Pick it up | Gravity does the rest when you let go |
| 2 | First throw | A faster flick hits harder |
| 3 | Sort them | Held things are still solid |
| 4 | Stack three | What keeps a tower standing |
| 5 | Bring it down | Why low hits work best |
| 6 | Through the ring | A throw always curves |
| 7 | Pyramid | Each block holds up the ones above |
| 8 | Roll it | Height turns into speed |
| 9 | Light or heavy | More weight pushes harder |
| 10 | Build a bridge | Where a bridge pushes |
| 11 | On the Moon | Weaker gravity |
| 12 | Over the wall | A higher path |
| 13 | Keep it safe | Being careful |
| 14 | Wrecking ball | Where a swing is fastest |
| 15 | No gravity | Things keep going straight |
| 16 | Seesaw | How a lever works |
| 17 | The castle | Why bricks overlap |
| 18 | The big one | Everything together |

After that, **Free play** lets you add blocks, planks and balls and change the gravity.

## Three ideas to try

- **Easy:** Do the Moon step and explain to a friend why it looks slow.
- **Medium:** Add one new step with its own goal.
- **Harder:** Turn one lesson from a school book into three steps, and test them on a student.

## Where this is used at work

Learning and training designers build scenes like this, with a clear goal, small steps and instant feedback.

## Next step

Learn to grab and throw in [WebXR Lessons](https://github.com/chhavi-gg/webxr-lessons), or see the whole route in [the AR/VR path](https://github.com/chhavi-gg/xr-developer-roadmap).

## How it works

![Read the goal, carry or throw, and move on when the goal is met](docs/how.jpg)

**Held things are still solid.** The easy way to hold an object is to stick it to the hand. It then passes through everything. Here a held block is given the *speed* it needs to reach your hand, so it still pushes, bumps and gets stuck like a real one. See [`grab.js`](src/grab.js).

**Throwing.** In VR a block already moves at the speed of your hand, so letting go just stops steering it. A mouse has no depth, so a quick flick sends the ball at whatever is under the pointer. It is aimed a little high, by just enough to cancel the drop on the way. See `flick` in [`main.js`](src/main.js).

**The game checks the goal many times a second.** Each step gives back two numbers: how much is done, and how much is needed. When they match, the step is finished. See [`steps.js`](src/steps.js).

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

## Make your own step

Add an entry to `STEPS` in [`steps.js`](src/steps.js). Sizes are in metres and the last number is weight in kilograms:

```js
{ name: 'Gate', goal: 'Knock the bar off the gate', how: 'Aim for the middle of the bar.', learned: 'A bar needs both of its posts.',
  build(w) {
    w.box([0.2, 1, 0.2], [-0.5, 0.5, -1.5], '#4a8cff', 1);
    w.box([0.2, 1, 0.2], [ 0.5, 0.5, -1.5], '#4a8cff', 1);
    const bar = w.box([1.4, 0.15, 0.2], [0, 1.08, -1.5], '#ff6a4d', 0.6);
    shelf(w);
    return down([bar]);
  } },
```

## Why there are no dominoes

A domino run was the first idea. It was dropped. Thin boxes leaning on each other crawled in slow motion, because the engine struggles with long chains of light, touching objects. Chunky blocks behave far better. If you want dominoes, try a stronger engine such as Rapier.

## Tested

All 18 steps were finished in Chrome with an automated mouse, and the page was checked at phone size. In an emulated Meta Quest 3, the first step was finished with a controller and the grip button opened the next one. Not yet tried on a real phone or headset, and hand tracking hasn't been tested.

## Built with

[three.js](https://threejs.org) (MIT) and [cannon-es](https://github.com/pmndrs/cannon-es) (MIT).

## Licence

MIT. See [LICENSE](LICENSE).
