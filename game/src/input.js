// Input keyboard + mouse: state mentah yang dibaca game tiap frame.
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyE: 'act', Enter: 'act', Space: 'act',
  KeyM: 'map',
  Escape: 'pause',
  KeyR: 'reset',
};

export function createInput(target) {
  const held = new Set();
  const pressed = new Set();
  const state = { x: 0, y: 0, act: false, map: false, pause: false, reset: false };

  const onKey = (event, down) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    event.preventDefault();
    if (down) {
      if (!held.has(name)) pressed.add(name);
      held.add(name);
    } else {
      held.delete(name);
    }
  };
  window.addEventListener('keydown', (event) => onKey(event, true));
  window.addEventListener('keyup', (event) => onKey(event, false));
  window.addEventListener('blur', () => held.clear());

  // klik = aksi kontekstual (masuk kendaraan, bicara), klik di peta = lompat pandangan nanti
  target.addEventListener('pointerdown', (event) => {
    target.setPointerCapture?.(event.pointerId);
    pressed.add('act');
    state.pointer = { x: event.clientX, y: event.clientY };
  });

  return {
    state,
    read() {
      let x = 0, y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      state.x = x; state.y = y;
      state.act = pressed.has('act');
      state.map = pressed.has('map');
      state.pause = pressed.has('pause');
      state.reset = pressed.has('reset');
      pressed.clear();
      return state;
    },
  };
}
