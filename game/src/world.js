// Dunia: dataran malam dengan jalan melingkar, landmark (menara, rumah, danau,
// gerbang batu, mercusuar), lentera yang harus dinyalakan, dan pemain+kendaraan.
import { WORLD, VEHICLE, PLAYER } from './config.js';

const TASK = 'Nyalakan 5 lentera di jalan melingkar, lalu kembali ke gerbang batu.';

export function createWorld(rng) {
  const W = WORLD;
  const cx = 0, cz = 0; // dunia berpusat di origin; batas +-half
  const ringR = W.width * 0.34;

  // ----- jalan melingkar + jalan menuju gerbang
  const road = { cx, cz, r: ringR, width: 130, gateZ: cz };

  // ----- landmark tetap (ditempatkan bermakna, bukan acak)
  const landmarks = [
    { kind: 'tower', name: 'Menara Jam', x: cx, z: cz - ringR, r: 70 },
    { kind: 'house', name: 'Rumah Tepi Danau', x: cx - ringR, z: cz, r: 62 },
    { kind: 'lake', name: 'Danau Sunyi', x: cx + ringR * 0.92, z: cz + ringR * 0.55, r: 230 },
    { kind: 'gate', name: 'Gerbang Batu', x: cx, z: cz + ringR + 260, r: 80 },
    { kind: 'light', name: 'Mercusuar Kecil', x: cx + ringR * 0.2, z: cz - ringR * 0.95, r: 40 },
  ];

  // ----- pohon & batu, tidak menimpa jalan/landmark
  const props = [];
  const onRing = (x, z, margin) => {
    const d = Math.hypot(x - cx, z - cz);
    return Math.abs(d - ringR) < road.width / 2 + margin;
  };
  const nearLandmark = (x, z) => landmarks.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 60);
  for (let i = 0; i < 220; i++) {
    const x = rng.range(-W.width * 0.5 + 80, W.width * 0.5 - 80) + cx;
    const z = rng.range(-W.depth * 0.5 + 80, W.depth * 0.5 - 80) + cz;
    if (onRing(x, z, 30) || nearLandmark(x, z)) continue;
    props.push({ kind: rng.chance(0.78) ? 'tree' : 'rock', x, z, s: rng.range(0.8, 1.5) });
  }

  // ----- lentera di sepanjang jalan melingkar (satu dekat titik awal)
  const lanterns = [];
  for (let i = 0; i < W.lanterns; i++) {
    const a = (i / W.lanterns) * Math.PI * 2 + Math.PI / 2;
    lanterns.push({
      x: cx + Math.cos(a) * ringR,
      z: cz + Math.sin(a) * ringR,
      lit: false,
      r: 34,
    });
  }

  // ----- kendaraan: gerobak di jalan
  const cart = { x: cx + ringR * 0.7, z: cz + ringR * 0.7, heading: 0.6, occupied: false };

  // ----- pemain: mulai di luar gerbang, menghadap pusat dunia
  const player = { x: cx, z: cz + ringR + 180, heading: Math.PI, vx: 0, vz: 0, riding: false };

  // ----- kunang-kunang: titik hangat yang melayang pelan
  const fireflies = [];
  for (let i = 0; i < 26; i++) {
    fireflies.push({ x: rng.range(-1200, 1200), z: rng.range(-1200, 1200),
                     y: rng.range(18, 70), ph: rng.range(0, 6.28), sp: rng.range(.25, .7) });
  }

  // ----- rumput & kerikil di ruang dunia (bukan menempel kamera)
  const grass = [];
  for (let i = 0; i < 320; i++) {
    grass.push({ x: rng.range(-W.width / 2, W.width / 2), z: rng.range(-W.depth / 2, W.depth / 2),
                 h: rng.range(8, 22), ph: rng.range(0, 6.28) });
  }

  const state = {
    time: 0,
    task: TASK,
    taskDone: false,
    hint: '',
    player, cart, lanterns, landmarks, props, road,
    cam: { x: player.x, z: player.z, smoothYaw: Math.PI },
    grass, fireflies,
    litCount: 0,
    visitedGate: false,
  };

  state.litCount = () => lanterns.filter((l) => l.lit).length;
  return state;
}

export function updateWorld(world, input, dt) {
  const player = world.player;
  const cart = world.cart;
  const riding = player.riding;

  // arah gerak dari input (relatif kamera: layar atas = menjauh)
  const yaw = world.cam.smoothYaw;
  let ix = input.x, iz = input.y;
  const len = Math.hypot(ix, iz) || 1;
  ix /= len; iz /= len;
  // kamera menghadap +Z saat yaw=0; layar-atas = maju = vektor (sin yaw, cos yaw)
  const fwd = -iz;
  const mx = Math.sin(yaw) * fwd + Math.cos(yaw) * ix;
  const mz = Math.cos(yaw) * fwd - Math.sin(yaw) * ix;

  if (!riding) {
    const speed = PLAYER.walkSpeed;
    const targetVx = mx * speed, targetVz = mz * speed;
    const k = 1 - Math.exp(-PLAYER.accel * dt);
    player.vx += (targetVx - player.vx) * k;
    player.vz += (targetVz - player.vz) * k;
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    if (Math.hypot(player.vx, player.vz) > 8) {
      player.heading = Math.atan2(player.vx, player.vz);
    }
    // masuk kendaraan
    if (input.act && Math.hypot(player.x - cart.x, player.z - cart.z) < VEHICLE.reach) {
      player.riding = true;
      cart.occupied = true;
    }
  } else {
    // mengendarai: maju/mundur + belok
    const speed = VEHICLE.speed;
    const throttle = -iz; // layar atas = maju
    const steer = ix;
    cart.heading += steer * 2.2 * dt * Math.min(1, Math.abs(throttle) + 0.35);
    const kv = 1 - Math.exp(-VEHICLE.accel * dt);
    cart.v = (cart.v ?? 0) + (throttle * speed - (cart.v ?? 0)) * kv;
    cart.x += Math.sin(cart.heading) * cart.v * dt;
    cart.z += Math.cos(cart.heading) * cart.v * dt;
    player.x = cart.x; player.z = cart.z;
    if (input.act) {
      player.riding = false;
      cart.occupied = false;
      player.x += Math.sin(cart.heading + Math.PI / 2) * 70;
      player.z += Math.cos(cart.heading + Math.PI / 2) * 70;
    }
  }

  // batas dunia
  const half = WORLD.width / 2 - 60;
  player.x = Math.max(-half, Math.min(half, player.x));
  player.z = Math.max(-half, Math.min(half, player.z));

  // interaksi lentera
  if (input.act) {
    for (const l of world.lanterns) {
      if (!l.lit && Math.hypot(player.x - l.x, player.z - l.z) < l.r + 55) {
        l.lit = true;
        l.litAt = world.time;
      }
    }
    // gerbang: selesai bila semua lentera menyala
    const gate = world.landmarks.find((l) => l.kind === 'gate');
    if (Math.hypot(player.x - gate.x, player.z - gate.z) < gate.r + 40) {
      if (world.litCount() === world.lanterns.length) {
        world.taskDone = true;
        world.visitedGate = true;
      } else {
        world.hint = 'Gerbang terkunci: nyalakan semua lentera dulu.';
        world.hintAt = world.time;
      }
    }
  }

  // kamera mengikuti pemain, menghadap arah hadap pemain (dipegang halus)
  const cy = world.cam;
  const targetYaw = riding ? cart.heading : (Math.hypot(player.vx, player.vz) > 20 ? player.heading : cy.smoothYaw);
  let dyaw = targetYaw - cy.smoothYaw;
  dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
  cy.smoothYaw += dyaw * (1 - Math.exp(-3.2 * dt));
  const kc = 1 - Math.exp(-6 * dt);
  const behind = riding ? 380 : 290;
  cy.x += (player.x - Math.sin(cy.smoothYaw) * behind - cy.x) * kc;
  cy.z += (player.z - Math.cos(cy.smoothYaw) * behind - cy.z) * kc;

  world.time += dt;
  return world;
}
