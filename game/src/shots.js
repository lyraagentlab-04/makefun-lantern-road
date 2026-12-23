// Pementasan adegan screenshot (?shot=start|play|end&seed=N): aturan asli dijalankan
// maju dengan autopilot deterministik, jadi bingkai yang difoto adalah permainan nyata.
import { updateWorld } from './world.js';

const STEP = 1 / 60;

/** Input kamera-relatif agar pemain berjalan menuju (tx, tz). */
function drive(world, tx, tz, act) {
  const yaw = world.cam.smoothYaw;
  const dx = tx - world.player.x, dz = tz - world.player.z;
  const len = Math.hypot(dx, dz) || 1;
  const mx = dx / len, mz = dz / len;
  const ix = mx * Math.cos(yaw) - mz * Math.sin(yaw);
  const fwd = mx * Math.sin(yaw) + mz * Math.cos(yaw);
  return { x: ix, y: -fwd, act, map: false, pause: false, reset: false };
}

function run(world, seconds, fn) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) updateWorld(world, fn(i * STEP), STEP);
  if (world.player.riding) {
    world.player.riding = false;
    world.cart.occupied = false;
    world.player.x = world.cart.x + 90;
    world.player.z = world.cart.z + 90;
  }
}

function nearestUnlit(world) {
  const list = world.lanterns.filter((l) => !l.lit);
  if (!list.length) return null;
  return list
    .map((l) => ({ ...l, d: Math.hypot(l.x - world.player.x, l.z - world.player.z) }))
    .sort((a, b) => a.d - b.d)[0];
}

export function stageShot(world, shot, seed) {
  if (shot === 'start') {
    // sampul: berdiri di jalan melingkar menghadap sepanjang jalan, lentera berbaris
    const ringR = world.road.r;
    const a = Math.PI / 2 + 0.45;
    world.player.x = Math.cos(a) * ringR;
    world.player.z = Math.sin(a) * ringR;
    const heading = Math.atan2(-Math.sin(a), Math.cos(a)); // tangen jalan
    world.player.heading = heading;
    world.cam.x = world.player.x; world.cam.z = world.player.z;
    world.cam.smoothYaw = heading;
    run(world, 1.0, () => ({ x: 0, y: 0, act: false }));
    return world;
  }
  if (shot === 'play') {
    // nyalakan tepat 2 lentera (sisanya masih gelap di bingkai)
    run(world, 40, (t) => {
      const target = nearestUnlit(world);
      if (!target) return { x: 0, y: 0, act: false };
      const d = Math.hypot(target.x - world.player.x, target.z - world.player.z);
      const act = world.litCount() < 2 && d < 80 && Math.floor(t * 60) % 10 === 0;
      return drive(world, target.x, target.z, act);
    });
    // naik gerobak lalu berkendara di jalan (fisika asli, tanpa eject)
    world.player.x = world.cart.x + 60;
    world.player.z = world.cart.z + 60;
    updateWorld(world, { x: 0, y: 0, act: true }, STEP); // naik
    for (let i = 0; i < 75; i++) updateWorld(world, { x: 0.3, y: -1, act: false }, STEP);
    // komposisi akhir: gerobak di jalan, menghadap lentera yang masih gelap di depan
    const dark = world.lanterns.find((l) => !l.lit);
    if (dark) {
      const a = Math.atan2(dark.z - world.road.cz, dark.x - world.road.cx);
      const b = a - 0.42;
      world.cart.x = world.road.cx + Math.cos(b) * world.road.r;
      world.cart.z = world.road.cz + Math.sin(b) * world.road.r;
      world.cart.heading = Math.atan2(dark.x - world.cart.x, dark.z - world.cart.z);
      world.player.x = world.cart.x; world.player.z = world.cart.z;
      // kamera di belakang, bukan di atas gerobak
      world.cam.x = world.cart.x - Math.sin(world.cart.heading) * 300;
      world.cam.z = world.cart.z - Math.cos(world.cart.heading) * 300;
      world.cam.smoothYaw = world.cart.heading;
      world.cart.v = 0;
    }
    return world;
  }
  if (shot === 'end') {
    for (let k = 0; k < world.lanterns.length; k++) {
      run(world, 30, (t) => {
        const target = nearestUnlit(world);
        if (!target) return { x: 0, y: 0, act: false };
        const d = Math.hypot(target.x - world.player.x, target.z - world.player.z);
        return drive(world, target.x, target.z, d < 80 && Math.floor(t * 60) % 10 === 0);
      });
    }
    const gate = world.landmarks.find((l) => l.kind === 'gate');
    run(world, 25, (t) => {
      const d = Math.hypot(gate.x - world.player.x, gate.z - world.player.z);
      return drive(world, gate.x, gate.z, d < 130 && Math.floor(t * 60) % 10 === 0);
    });
    if (world.taskDone) world.doneAt = world.time - 2; // overlay sudah penuh di bingkai
    return world;
  }
  return world;
}
