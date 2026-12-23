// Boot + loop utama: input dibaca tiap frame, dunia maju dalam langkah tetap 1/60 s,
// renderer menggambar hasilnya. Layar: judul, main, jeda, selesai.
import { createWorld, updateWorld } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createRandom } from './random.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const input = createInput(canvas);
const world = createWorld(createRandom(seed));
window.__world = world; // untuk uji lokal & screenshot otomatis
const renderer = createRenderer(canvas);

let screen = 'title';
world.screen = screen;

function step(inp) {
  updateWorld(world, inp, STEP);
  if (world.taskDone && screen === 'play') {
    screen = 'done';
    world.doneAt = world.time;
  }
}

if (shot) {
  // mode screenshot: state dipentaskan deterministik lalu digambar diam
  stageShot(world, shot, seed);
  screen = shot === 'start' ? 'title' : shot === 'end' ? 'done' : 'play';
  world.screen = screen;
  renderer.draw(world);
  renderer.draw(world);
  window.__shotReady = true;
} else {
  let last = 0;
  let acc = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000) || 0;
    last = now;
    const inp = input.read();
    if (inp.pause && (screen === 'play' || screen === 'paused')) {
      screen = screen === 'play' ? 'paused' : 'play';
    }
    if (screen === 'title' && inp.act) screen = 'play';
    if (screen === 'done' && inp.reset) location.reload();
    if (screen === 'play') {
      acc += dt;
      while (acc >= STEP) {
        step(inp);
        acc -= STEP;
      }
    }
    world.screen = screen;
    renderer.draw(world);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame((now) => { last = now; frame(now); });
}
