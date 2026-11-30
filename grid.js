// The grid follows the spacing, stroke, radius and decay of the original jiaozi clock.
export function createGrid(scene, canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const base = document.createElement("canvas");
  const still = base.getContext("2d", { alpha: false });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const radius = 92;
  let width, height, ratio, spacing;
  let last = null;
  let previousArea = null;
  const impulses = [];

  function setup(context) {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.strokeStyle = "rgba(91, 101, 108, .14)";
    context.lineWidth = .7;
  }

  function resize() {
    width = scene.clientWidth;
    height = scene.clientHeight;
    ratio = Math.min(2, window.devicePixelRatio || 1);
    spacing = Math.max(10, Math.min(18, width / 128));
    canvas.width = base.width = Math.max(1, Math.round(width * ratio));
    canvas.height = base.height = Math.max(1, Math.round(height * ratio));
    setup(still);
    still.fillStyle = "#fff";
    still.fillRect(0, 0, width + 1, height + 1);
    for (let x = -spacing; x <= width + spacing; x += spacing) {
      still.beginPath(); still.moveTo(x, 0); still.lineTo(x, height); still.stroke();
    }
    for (let y = -spacing; y <= height + spacing; y += spacing) {
      still.beginPath(); still.moveTo(0, y); still.lineTo(width, y); still.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    setup(ctx);
    previousArea = null;
  }

  function move(event) {
    if (motion.matches) return;
    const x = event.clientX, y = event.clientY, time = performance.now();
    const start = last || { x, y, time };
    const dx = x - start.x, dy = y - start.y;
    const distance = Math.hypot(dx, dy);
    const segments = Math.min(32, Math.max(1, Math.ceil(distance / 18)));
    const speed = distance / Math.max(.012, (time - start.time) / 1000);
    for (let i = 1; i <= segments; i++) {
      impulses.push({
        x: start.x + dx * i / segments, y: start.y + dy * i / segments, time,
        vx: distance ? dx / distance : 0, vy: distance ? dy / distance : -1,
        strength: last ? Math.min(11, 5.5 + speed * 1.8) : 6,
      });
    }
    if (impulses.length > 24) impulses.splice(0, impulses.length - 24);
    last = { x, y, time };
  }

  function render(now) {
    while (impulses.length && now - impulses[0].time > 1350) impulses.shift();
    if (!impulses.length && !previousArea) return;
    if (previousArea) {
      const [x, y, w, h] = previousArea;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(base, x, y, w, h, x, y, w, h);
      ctx.restore();
      previousArea = null;
    }
    if (!impulses.length) return;
    // Only redraw the patch touched by the pointer, restoring the flat grid elsewhere.
    const padding = radius + 3;
    let left = width, top = height, right = 0, bottom = 0;
    for (const impulse of impulses) {
      impulse.pressure = impulse.strength * Math.exp(-Math.max(0, now - impulse.time) * .0027);
      left = Math.min(left, impulse.x - padding); right = Math.max(right, impulse.x + padding);
      top = Math.min(top, impulse.y - padding); bottom = Math.max(bottom, impulse.y + padding);
    }
    const x1 = Math.max(0, Math.floor(left * ratio));
    const y1 = Math.max(0, Math.floor(top * ratio));
    const x2 = Math.min(canvas.width, Math.ceil(right * ratio));
    const y2 = Math.min(canvas.height, Math.ceil(bottom * ratio));
    if (x2 <= x1 || y2 <= y1) return;
    previousArea = [x1, y1, x2 - x1, y2 - y1];
    left = x1 / ratio; top = y1 / ratio; right = x2 / ratio; bottom = y2 / ratio;

    ctx.save();
    ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
    ctx.fillStyle = "#fff"; ctx.fillRect(left, top, right - left, bottom - top);

    function vertex(x, y, first) {
      let ox = 0, oy = 0;
      for (const impulse of impulses) {
        const dx = x - impulse.x, dy = y - impulse.y, d2 = dx * dx + dy * dy;
        if (d2 >= radius * radius) continue;
        const distance = Math.sqrt(d2);
        const pressure = impulse.pressure * (1 - distance / radius) ** 2;
        if (distance > .001) {
          ox += dx / distance * pressure; oy += dy / distance * pressure;
        } else {
          ox -= impulse.vy * pressure; oy += impulse.vx * pressure;
        }
      }
      if (first) ctx.moveTo(x + ox, y + oy); else ctx.lineTo(x + ox, y + oy);
    }
    const firstY = Math.floor((top - 5) / 5) * 5, firstX = Math.floor((left - 5) / 5) * 5;
    for (let x = Math.floor((left - 1) / spacing) * spacing; x <= right + 1; x += spacing) {
      ctx.beginPath();
      for (let y = firstY; y <= bottom + 5; y += 5) vertex(x, y, y === firstY);
      ctx.stroke();
    }
    for (let y = Math.floor((top - 1) / spacing) * spacing; y <= bottom + 1; y += spacing) {
      ctx.beginPath();
      for (let x = firstX; x <= right + 5; x += 5) vertex(x, y, x === firstX);
      ctx.stroke();
    }
    ctx.restore();
  }

  scene.addEventListener("pointermove", move, { passive: true });
  scene.addEventListener("pointerleave", () => { last = null; });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { impulses.length = 0; last = null; }
  });
  new ResizeObserver(resize).observe(scene);
  resize();
  return { render };
}
