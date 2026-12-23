// Angka dan palet satu tempat: ukuran kanvas, kamera, kecepatan, warna.
export const VIEW = {
  width: 1080,
  height: 1920,
  horizonY: 620,   // garis cakrawala di layar
  focal: 1000,     // panjang fokus proyeksi
};

export const CAMERA = {
  height: 195,     // tinggi kamera di atas tanah (unit dunia)
  behind: 300,     // jarak kamera di belakang pemain
  behindDrive: 400,
  damp: 6,         // kecepatan menyusul (per detik)
};

export const PLAYER = {
  height: 74,      // tinggi karakter (unit dunia)
  radius: 22,
  walkSpeed: 210,  // unit per detik
  accel: 8,
  turn: 10,
};

export const VEHICLE = {
  speed: 430,
  accel: 5,
  radius: 34,
  reach: 90,       // jarak untuk masuk/keluar
};

export const WORLD = {
  width: 2600,
  depth: 2600,
  lanterns: 5,
};

export const PALETTE = {
  skyTop: '#0b1026',
  skyMid: '#2a2144',
  skyLow: '#7a4050',
  sun: '#ffcf8a',
  mountainFar: '#2a2340',
  mountainNear: '#1d1a30',
  groundNear: '#6d5a44',
  groundFar: '#8a7150',
  grass: '#4e5a3c',
  grassDark: '#3e4a32',
  road: '#a8875d',
  roadEdge: '#8a6c46',
  water: '#33566b',
  waterHi: '#5b8aa3',
  tree: '#2f4030',
  treeHi: '#3f5a3c',
  rock: '#5a5560',
  roof: '#7a3b34',
  wall: '#c9a878',
  lanternOn: '#ffc36b',
  lanternOff: '#6b5a4a',
  ink: '#f4ead9',
  inkDim: '#c9b8a2',
  inkFaint: '#9a8a76',
  night: 'rgba(6, 8, 20, 0.62)',
};
