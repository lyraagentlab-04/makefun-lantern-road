// Render pseudo-3D: proyeksi perspektif sederhana (tanpa WebGL), urut jauh->dekat,
// langit bergradasi malam, kabut jarak, dan HUD (tugas, minimap, petunjuk).
import { VIEW, PALETTE as P, PLAYER, VEHICLE } from './config.js';

const F = VIEW.focal;

/** Proyeksi satu titik dunia (x, z) dengan kamera di (cx, cz) menghadap yaw. */
function project(cam, x, z, h = 0) {
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(cam.smoothYaw), cos = Math.cos(cam.smoothYaw);
  const right = dx * cos - dz * sin;
  const fwd = dx * sin + dz * cos;
  if (fwd < 24) return null;
  const s = F / fwd;
  const camH = cam.h ?? CAM_H;
  return {
    x: VIEW.width / 2 + right * s,
    y: VIEW.horizonY + (camH - h) * s,
    s,
    fwd,
  };
}

const CAM_H = 195;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  // ---------- langit + horizon ----------
  function drawSky(time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.horizonY + 260);
    g.addColorStop(0, P.skyTop);
    g.addColorStop(0.62, P.skyMid);
    g.addColorStop(1, P.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.horizonY + 260);

    // bintang
    ctx.fillStyle = 'rgba(244, 234, 217, 0.8)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 331) % VIEW.width;
      const y = (i * 197) % (VIEW.horizonY - 80);
      const tw = 0.5 + 0.5 * Math.sin(time * 1.7 + i);
      ctx.globalAlpha = 0.25 + 0.55 * tw;
      ctx.fillRect(x, y, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;

    // bulan rendah
    const mx = VIEW.width * 0.72, my = VIEW.horizonY - 120;
    const mg = ctx.createRadialGradient(mx, my, 6, mx, my, 150);
    mg.addColorStop(0, 'rgba(255, 207, 138, 0.95)');
    mg.addColorStop(0.18, 'rgba(255, 190, 120, 0.45)');
    mg.addColorStop(1, 'rgba(255, 170, 100, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(mx, my, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe3b0';
    ctx.beginPath(); ctx.arc(mx, my, 42, 0, Math.PI * 2); ctx.fill();

    // pegunungan dua lapis
    drawRidge(VIEW.horizonY + 40, 110, P.mountainFar, 0.02, 30);
    drawRidge(VIEW.horizonY + 80, 80, P.mountainNear, 0.04, 60);
  }

  function drawRidge(baseY, amp, color, speed, phase) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= VIEW.width; x += 16) {
      const y = baseY - amp * (0.5 + 0.5 * Math.sin(x * 0.006 + phase)) - amp * 0.25 * Math.sin(x * 0.017 + phase * 2.1);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW.width, baseY + 400);
    ctx.lineTo(0, baseY + 400);
    ctx.closePath();
    ctx.fill();
  }

  // ---------- tanah ----------
  function drawGround(world, cam) {
    const g = ctx.createLinearGradient(0, VIEW.horizonY, 0, VIEW.height);
    g.addColorStop(0, P.groundFar);
    g.addColorStop(0.35, P.groundNear);
    g.addColorStop(1, '#43362a');
    ctx.fillStyle = g;
    ctx.fillRect(0, VIEW.horizonY, VIEW.width, VIEW.height - VIEW.horizonY);

    // rumput di koordinat dunia: tiap helai diproyeksikan, makin dekat makin besar
    ctx.strokeStyle = P.grass;
    ctx.lineWidth = 2;
    const blades = world.grass
      .map((b) => ({ ...b, d: Math.hypot(b.x - cam.x, b.z - cam.z) }))
      .sort((a, b) => b.d - a.d);
    for (const b of blades) {
      const p = project(cam, b.x, b.z);
      if (!p || p.x < -40 || p.x > VIEW.width + 40) continue;
      const sway = Math.sin(world.time * 1.6 + b.ph) * 0.25;
      const h = b.h * p.s;
      ctx.globalAlpha = Math.min(0.85, p.s * 1.4);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + (2 + sway * 6) * p.s * 4, p.y - h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const dist = (cam, x, z) => Math.hypot(x - cam.x, z - cam.z);

  // ---------- jalan melingkar ----------
  function drawRoad(cam, road) {
    ctx.strokeStyle = P.road;
    ctx.lineWidth = 90;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.02; a += 0.02) {
      const x = road.cx + Math.cos(a) * road.r;
      const z = road.cz + Math.sin(a) * road.r;
      const p = project(cam, x, z);
      if (!p) continue;
      if (a === 0 || !p) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    // tepi jalan
    ctx.strokeStyle = P.roadEdge;
    ctx.lineWidth = 4;
    for (const off of [-road.width / 2, road.width / 2]) {
      ctx.beginPath();
      let started = false;
      for (let a = 0; a <= Math.PI * 2 + 0.02; a += 0.02) {
        const rr = road.r + off;
        const x = road.cx + Math.cos(a) * rr;
        const z = road.cz + Math.sin(a) * rr;
        const p = project(cam, x, z);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }

  // ---------- danau ----------
  function drawLake(cam, lake, time) {
    const p = project(cam, lake.x, lake.z);
    if (!p) return;
    const s = p.s;
    ctx.fillStyle = P.water;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, lake.r * s, lake.r * 0.55 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = P.waterHi;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 5; i++) {
      const k = i / 5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + (k - 0.3) * lake.r * 0.35 * s,
        lake.r * s * (0.85 - k * 0.1), lake.r * 0.46 * s * (0.85 - k * 0.1), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // pantulan bulan
    ctx.fillStyle = 'rgba(255, 207, 138, 0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 60 * s, p.y - 10 * s, 90 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- objek dunia (pohon/batu/lentera/landmark) diurutkan jauh->dekat ----------
  function collect(world, cam) {
    const items = [];
    const push = (x, z, draw) => items.push({ d: Math.hypot(x - cam.x, z - cam.z), draw });
    for (const pr of world.props) push(pr.x, pr.z, () => drawProp(cam, pr));
    for (const l of world.lanterns) push(l.x, l.z, () => drawLantern(cam, l, world.time));
    for (const lm of world.landmarks) {
      if (lm.kind === 'lake') continue;
      push(lm.x, lm.z, () => drawLandmark(cam, lm, world.time));
    }
    push(world.cart.x, world.cart.z, () => drawCart(cam, world.cart));
    if (!world.player.riding) push(world.player.x, world.player.z, () => drawPlayer(cam, world.player));
    items.sort((a, b) => b.d - a.d);
    return items;
  }

  function drawProp(cam, pr) {
    const p = project(cam, pr.x, pr.z);
    if (!p) return;
    const s = p.s * pr.s;
    if (pr.kind === 'tree') {
      ctx.fillStyle = '#3a2c22';
      ctx.fillRect(p.x - 4 * s, p.y - 46 * s, 8 * s, 46 * s);
      ctx.fillStyle = P.tree;
      ctx.beginPath(); ctx.arc(p.x, p.y - 60 * s, 34 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.treeHi;
      ctx.beginPath(); ctx.arc(p.x - 10 * s, p.y - 72 * s, 20 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = P.rock;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 20 * s, 12 * s, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLantern(cam, l, time) {
    const d = dist(cam, l.x, l.z);
    const p = project(cam, l.x, l.z);
    if (!p) return;
    const s = p.s;
    ctx.fillStyle = '#40382e';
    ctx.fillRect(p.x - 3 * s, p.y - 74 * s, 6 * s, 74 * s);
    const glow = l.lit ? 1 : 0.15;
    if (l.lit) {
      const g = ctx.createRadialGradient(p.x, p.y - 84 * s, 2, p.x, p.y - 84 * s, 90 * s);
      g.addColorStop(0, 'rgba(255, 195, 107, 0.85)');
      g.addColorStop(1, 'rgba(255, 195, 107, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y - 84 * s, 90 * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = l.lit ? P.lanternOn : P.lanternOff;
    ctx.fillRect(p.x - 10 * s, p.y - 96 * s, 20 * s, 22 * s);
    ctx.fillStyle = '#40382e';
    ctx.fillRect(p.x - 12 * s, p.y - 100 * s, 24 * s, 5 * s);
  }

  function drawLandmark(cam, lm, time) {
    const d = dist(cam, lm.x, lm.z);
    const p = project(cam, lm.x, lm.z);
    if (!p) return;
    const s = p.s;
    if (lm.kind === 'tower') {
      ctx.fillStyle = P.wall;
      ctx.fillRect(p.x - 46 * s, p.y - 260 * s, 92 * s, 260 * s);
      ctx.fillStyle = P.roof;
      ctx.beginPath();
      ctx.moveTo(p.x - 60 * s, p.y - 260 * s);
      ctx.lineTo(p.x, p.y - 340 * s);
      ctx.lineTo(p.x + 60 * s, p.y - 260 * s);
      ctx.closePath(); ctx.fill();
      // jam
      ctx.fillStyle = '#f4ead9';
      ctx.beginPath(); ctx.arc(p.x, p.y - 210 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 210 * s); ctx.lineTo(p.x, p.y - 228 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 210 * s); ctx.lineTo(p.x + 14 * s, p.y - 204 * s); ctx.stroke();
      // jendela hangat
      ctx.fillStyle = 'rgba(255, 195, 107, 0.85)';
      ctx.fillRect(p.x - 20 * s, p.y - 120 * s, 16 * s, 26 * s);
      ctx.fillRect(p.x + 6 * s, p.y - 120 * s, 16 * s, 26 * s);
    } else if (lm.kind === 'house') {
      ctx.fillStyle = P.wall;
      ctx.fillRect(p.x - 70 * s, p.y - 110 * s, 140 * s, 110 * s);
      ctx.fillStyle = P.roof;
      ctx.beginPath();
      ctx.moveTo(p.x - 88 * s, p.y - 110 * s);
      ctx.lineTo(p.x, p.y - 176 * s);
      ctx.lineTo(p.x + 88 * s, p.y - 110 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255, 195, 107, 0.9)';
      ctx.fillRect(p.x - 46 * s, p.y - 78 * s, 26 * s, 30 * s);
      ctx.fillRect(p.x + 16 * s, p.y - 78 * s, 26 * s, 30 * s);
      ctx.fillStyle = '#3a2c22';
      ctx.fillRect(p.x - 12 * s, p.y - 50 * s, 24 * s, 50 * s);
    } else if (lm.kind === 'gate') {
      ctx.fillStyle = P.rock;
      ctx.fillRect(p.x - 100 * s, p.y - 200 * s, 34 * s, 200 * s);
      ctx.fillRect(p.x + 66 * s, p.y - 200 * s, 34 * s, 200 * s);
      ctx.fillRect(p.x - 112 * s, p.y - 232 * s, 224 * s, 34 * s);
      const open = worldDone ? 1 : 0;
      ctx.fillStyle = open ? 'rgba(255,195,107,.25)' : 'rgba(20,18,26,.55)';
      ctx.fillRect(p.x - 66 * s, p.y - 198 * s, 132 * s, 198 * s);
      ctx.strokeStyle = open ? '#ffc36b' : '#8a7a66';
      ctx.lineWidth = 2 * s;
      ctx.strokeRect(p.x - 66 * s, p.y - 198 * s, 132 * s, 198 * s);
    } else if (lm.kind === 'light') {
      ctx.fillStyle = '#4a4048';
      ctx.fillRect(p.x - 16 * s, p.y - 240 * s, 32 * s, 240 * s);
      ctx.fillStyle = '#3a3038';
      ctx.fillRect(p.x - 30 * s, p.y - 250 * s, 60 * s, 14 * s);
      const g = ctx.createRadialGradient(p.x, p.y - 256 * s, 2, p.x, p.y - 256 * s, 70 * s);
      g.addColorStop(0, 'rgba(255, 220, 150, 0.9)');
      g.addColorStop(1, 'rgba(255, 220, 150, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y - 256 * s, 70 * s, 0, Math.PI * 2); ctx.fill();
    }
    lm.screen = p;
  }

  let worldDone = false;

  function drawCart(cam, cart) {
    const d = dist(cam, cart.x, cart.z);
    const p = project(cam, cart.x, cart.z);
    if (!p) return;
    const s = p.s;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#5a4634';
    ctx.fillRect(-40 * s, -46 * s, 80 * s, 34 * s);
    ctx.fillStyle = '#7a5c40';
    ctx.fillRect(-46 * s, -58 * s, 92 * s, 14 * s);
    ctx.fillStyle = '#2e2620';
    ctx.beginPath(); ctx.arc(-26 * s, -8 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(26 * s, -8 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
    if (cart.occupied) {
      // penunggang di atas gerobak
      ctx.fillStyle = '#7d4b45';
      ctx.beginPath();
      ctx.moveTo(0, -58 * s);
      ctx.lineTo(-16 * s, -14 * s);
      ctx.lineTo(16 * s, -14 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8c9a0';
      ctx.beginPath(); ctx.arc(0, -66 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f3630';
      ctx.beginPath(); ctx.ellipse(0, -70 * s, 19 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -76 * s, 9 * s, 9 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer(cam, player) {
    const d = dist(cam, player.x, player.z);
    const p = project(cam, player.x, player.z);
    if (!p) return;
    const s = p.s;
    const h = PLAYER.height * s;
    // bayangan
    ctx.fillStyle = 'rgba(10, 8, 6, 0.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 26 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
    // cloak
    ctx.fillStyle = '#7d4b45';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h);
    ctx.lineTo(p.x - 20 * s, p.y);
    ctx.lineTo(p.x + 20 * s, p.y);
    ctx.closePath(); ctx.fill();
    // kepala + topi lebar
    ctx.fillStyle = '#e8c9a0';
    ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.92, 8 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f3630';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.98, 22 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 1.06, 10 * s, 10 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
    // lentera kecil di tangan
    ctx.fillStyle = '#ffc36b';
    ctx.fillRect(p.x + 16 * s, p.y - h * 0.55, 6 * s, 9 * s);
  }

  function drawFireflies(world, cam) {
    for (const f of world.fireflies) {
      const x = f.x + Math.sin(world.time * f.sp + f.ph) * 60;
      const z = f.z + Math.cos(world.time * f.sp * 0.8 + f.ph) * 60;
      const y = f.y + Math.sin(world.time * 1.4 + f.ph) * 12;
      const p = project(cam, x, z, y);
      if (!p || p.s < 0.25) continue;
      const a = 0.45 + 0.4 * Math.sin(world.time * 2.2 + f.ph);
      const rad = Math.max(1.5, 7 * p.s);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad * 4);
      g.addColorStop(0, `rgba(255, 214, 130, ${(a * 0.8).toFixed(2)})`);
      g.addColorStop(1, 'rgba(255, 214, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255, 230, 170, ${a.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- HUD ----------
  function drawHud(world, time) {
    // judul kecil atas (di atas plat gelap supaya terbaca)
    ctx.fillStyle = 'rgba(10, 9, 16, 0.55)';
    roundRect(40, 48, 420, 96, 14); ctx.fill();
    ctx.fillStyle = P.ink;
    ctx.font = '600 30px "Georgia", serif';
    ctx.textAlign = 'left';
    ctx.fillText('LANTERN ROAD', 56, 86);
    ctx.fillStyle = P.inkFaint;
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText('open world · malam sunyi', 56, 120);

    // tugas kiri atas
    ctx.fillStyle = 'rgba(14, 12, 22, 0.55)';
    roundRect(48, 150, 620, 96, 14); ctx.fill();
    ctx.fillStyle = P.ink;
    ctx.font = '500 21px "JetBrains Mono", monospace';
    ctx.fillText('TUGAS', 70, 186);
    ctx.fillStyle = P.inkDim;
    ctx.font = '400 20px "JetBrains Mono", monospace';
    ctx.fillText(`lentera ${world.litCount()} / ${world.lanterns.length} menyala`, 70, 218);

    // minimap kanan atas
    const mw = 220, mx = VIEW.width - mw - 48, my = 64;
    ctx.fillStyle = 'rgba(14, 12, 22, 0.6)';
    roundRect(mx, my, mw, mw, 14); ctx.fill();
    const mapR = (mw / 2 - 16) / (WORLD_HALF);
    const toMap = (x, z) => [mx + mw / 2 + x * mapR, my + mw / 2 + z * mapR];
    // jalan
    ctx.strokeStyle = 'rgba(232, 206, 164, .45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.02; a += 0.05) {
      const [px, pz] = toMap(world.road.cx + Math.cos(a) * world.road.r, world.road.cz + Math.sin(a) * world.road.r);
      if (a === 0) ctx.moveTo(px, pz); else ctx.lineTo(px, pz);
    }
    ctx.stroke();
    // landmark
    for (const lm of world.landmarks) {
      const [px, pz] = toMap(lm.x, lm.z);
      ctx.fillStyle = lm.kind === 'gate' ? '#ffc36b' : 'rgba(244,234,217,.75)';
      ctx.fillRect(px - 3, pz - 3, 6, 6);
    }
    // lentera
    for (const l of world.lanterns) {
      const [px, pz] = toMap(l.x, l.z);
      ctx.fillStyle = l.lit ? '#ffc36b' : 'rgba(244,234,217,.30)';
      ctx.beginPath(); ctx.arc(px, pz, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    // pemain + arah
    const [ppx, ppz] = toMap(world.player.x, world.player.z);
    ctx.fillStyle = '#f4ead9';
    ctx.beginPath(); ctx.arc(ppx, ppz, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f4ead9';
    ctx.beginPath(); ctx.moveTo(ppx, ppz);
    ctx.lineTo(ppx + Math.sin(world.cam.smoothYaw) * 12, ppz + Math.cos(world.cam.smoothYaw) * 12);
    ctx.stroke();

    // petunjuk bawah (plat gelap supaya terbaca di tanah terang)
    ctx.fillStyle = 'rgba(10, 9, 16, 0.55)';
    roundRect(VIEW.width / 2 - 430, VIEW.height - 104, 860, 56, 14); ctx.fill();
    ctx.fillStyle = P.inkDim;
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WASD / panah: jalan · E: interaksi · M: peta · ESC: jeda', VIEW.width / 2, VIEW.height - 68);
    ctx.textAlign = 'left';

    // hint sementara
    if (world.hint && world.time - world.hintAt < 2.6) {
      const a = Math.min(1, (2.6 - (world.time - world.hintAt)) / 0.6);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(14, 12, 22, 0.7)';
      ctx.font = '500 24px "JetBrains Mono", monospace';
      const tw = ctx.measureText(world.hint).width;
      roundRect(VIEW.width / 2 - tw / 2 - 22, 330, tw + 44, 50, 12); ctx.fill();
      ctx.fillStyle = P.lanternOn;
      ctx.textAlign = 'center';
      ctx.fillText(world.hint, VIEW.width / 2, 363);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    // selesai
    if (world.taskDone) {
      const k = Math.min(1, (world.time - (world.doneAt ?? world.time)) / 0.8);
      ctx.fillStyle = `rgba(8, 7, 14, ${0.65 * k})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.globalAlpha = k;
      ctx.fillStyle = P.ink;
      ctx.font = '700 64px "Georgia", serif';
      ctx.textAlign = 'center';
      ctx.fillText('TUGAS SELESAI', VIEW.width / 2, VIEW.height / 2 - 20);
      ctx.font = '400 26px "JetBrains Mono", monospace';
      ctx.fillStyle = P.inkDim;
      ctx.fillText('semua lentera menyala · gerbang terbuka', VIEW.width / 2, VIEW.height / 2 + 40);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
  }

  const WORLD_HALF = 1300;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    draw(world) {
      worldDone = world.taskDone;
      const cam = world.cam;
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawSky(world.time);
      drawGround(world, cam);
      drawRoad(cam, world.road);
      for (const lm of world.landmarks) if (lm.kind === 'lake') drawLake(cam, lm, world.time);
      const items = collect(world, cam);
      // urutkan ulang berdasarkan jarak proyeksi (z dunia bisa sama-sama besar)
      for (const it of items) it.draw();
      drawFireflies(world, cam);
      // kabut malam lembut di horizon
      const fog = ctx.createLinearGradient(0, VIEW.horizonY - 60, 0, VIEW.horizonY + 320);
      fog.addColorStop(0, 'rgba(30, 24, 46, 0.55)');
      fog.addColorStop(1, 'rgba(30, 24, 46, 0)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, VIEW.horizonY - 60, VIEW.width, 380);
      drawHud(world, world.time);
    },
  };
}
