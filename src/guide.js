// Everything written on the page: the task, the steps, the moving hand and the messages.
import { GRAVITY } from './steps.js';
const $ = (id) => document.getElementById(id);
const KEY = 'physics-steps-done';

export function createGuide(game) {
  const { steps } = game, last = steps.length - 1;
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { /* private window: start fresh */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch { /* not kept */ } };

  // ---------- the row of steps ----------
  steps.forEach((step, i) => {
    const b = document.createElement('button');
    b.textContent = step.free ? 'Free play' : i + 1;
    b.title = step.name;
    b.setAttribute('aria-label', step.free ? 'Free play' : `Step ${i + 1}: ${step.name}`);
    b.onclick = () => game.load(i);
    $('steps').append(b);
  });
  for (const name of Object.keys(GRAVITY)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => { game.gravity(name); mark(name); };
    $('gravity').append(b);
  }
  const mark = (name) => { for (const b of $('gravity').children) b.setAttribute('aria-pressed', b.textContent === name); };
  for (const b of $('add').querySelectorAll('button')) b.onclick = () => game.add(b.dataset.add);

  $('again').onclick = game.again;
  $('next').onclick = game.next;
  $('slow').onclick = () => { const on = $('slow').getAttribute('aria-pressed') !== 'true'; $('slow').setAttribute('aria-pressed', on); game.slow(on); };
  $('help').onclick = () => $('welcome').showModal();
  $('start').onclick = () => $('welcome').close();
  if (!done.size) $('welcome').showModal();

  // ---------- the hand that shows what to do ----------
  let show = null, began = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function moveHand(now) {
    requestAnimationFrame(moveHand);
    const hidden = !show || $('welcome').open;
    $('hand').style.opacity = hidden ? 0 : 1;
    if (hidden) return;
    const a = game.project(show.from), b = game.project(show.to), length = show.flick ? 1500 : 2600;
    let t = calm ? 0 : ((now - began) % length) / length;
    const press = t > 0.12 && t < 0.78;
    t = Math.min(1, Math.max(0, (t - 0.2) / (show.flick ? 0.3 : 0.52)));
    t = show.flick ? t * t : t * t * (3 - 2 * t);
    $('hand').style.transform = `translate(${a[0] + (b[0] - a[0]) * t}px, ${a[1] + (b[1] - a[1]) * t}px)`;
    $('hand').classList.toggle('press', press);
  }
  requestAnimationFrame(moveHand);

  let quiet = 0;
  return {
    first() { const i = steps.findIndex((s, k) => !done.has(k)); return i < 0 ? last : i; },
    open(i, step) {
      show = step.show ?? null;
      began = performance.now();
      $('number').textContent = step.free ? 'Free play' : `Step ${i + 1} of ${last}`;
      $('goal').textContent = step.goal;
      $('how').textContent = step.how;
      $('done').hidden = true;
      $('count').hidden = Boolean(step.free);
      $('free').hidden = !step.free;
      mark(step.gravity ?? 'Earth');
      this.progress(0, 1);
      [...$('steps').children].forEach((b, k) => { b.classList.toggle('done', done.has(k)); if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      $('steps').children[i].scrollIntoView({ block: 'nearest', inline: 'center' });
    },
    progress(value, need) {
      $('bar').style.width = `${(value / need) * 100}%`;
      $('score').textContent = need > 1 ? `${value} of ${need}` : '';
    },
    finish(i, step) {
      show = null;
      done.add(i);
      save();
      $('steps').children[i].classList.add('done');
      $('praise').textContent = i === last - 1 ? 'You did them all' : 'Well done';
      $('learned').textContent = step.learned;
      $('next').textContent = i === last - 1 ? 'Open free play' : 'Next step';
      $('done').hidden = false;
      $('next').focus({ preventScroll: true });
    },
    say(text) {
      $('say').textContent = text;
      $('say').hidden = false;
      clearTimeout(quiet);
      quiet = setTimeout(() => { $('say').hidden = true; }, 2600);
    },
    touched() { show = null; }
  };
}
