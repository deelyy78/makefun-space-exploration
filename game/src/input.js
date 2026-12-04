// Astral Drift — keyboard and mouse input. One object, read fresh every
// frame by the game loop; the autopilot writes into the same shape, so a
// staged screenshot and a human hand drive the ship through one path.
export function makeInput() {
  return {
    thrust: false, // W / ArrowUp / mouse hold
    turn: 0, // -1 left, +1 right (A/D, ArrowLeft/Right)
    scan: false, // E or Space
    brake: false, // S / ArrowDown: retro burn
    pause: false, // P or Escape, edge-triggered by main.js
    mute: false, // M, edge-triggered
    restart: false, // R, edge-triggered
    confirm: false, // Enter, edge-triggered
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
  };
}

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyE: 'scan', Space: 'scan',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function attachInput(input, canvas) {
  const keys = new Set();
  const recompute = () => {
    input.thrust = keys.has('thrust') || input.mouseDown;
    input.brake = keys.has('brake');
    input.scan = keys.has('scan');
    input.turn = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const action = KEYMAP[e.code];
    if (action) {
      keys.add(action);
      recompute();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') input.pause = true;
    if (e.code === 'KeyM') input.mute = true;
    if (e.code === 'KeyR') input.restart = true;
    if (e.code === 'Enter') input.confirm = true;
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      keys.delete(action);
      recompute();
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    recompute();
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('pointerdown', (e) => {
    input.mouseDown = true;
    recompute();
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * 720;
  });
  window.addEventListener('pointerup', () => {
    input.mouseDown = false;
    recompute();
  });
}
