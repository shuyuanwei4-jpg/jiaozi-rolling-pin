const initialAngle = 38 * Math.PI / 180;
const stepMs = 1000 / 60;
const clamp = (number, low, high) => Math.max(low, Math.min(high, number));

export function startScene({ scene, pin, itemsLayer, nextPhrase, playNote, makeDumpling, drawPin, onFrame, setRollingSpeed }) {
  const { Engine, Body, Bodies, Composite, Bounds, Collision, Sleeping, Query } = window.Matter;
  const engine = Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 });
  const items = [];
  let width = 0, height = 0, pinWidth = 0;
  let pinX = 0, pinY = 0, pinAngle = initialAngle, phase = 0;
  let lastMotion = null;
  let walls = [], pinParts = [];
  let drag = null, roll = null;
  let previousTime = 0, accumulator = 0, frameId;
  let group = [];
  const phraseBodies = new Map();
  const fixed = { isStatic: true, friction: .48, restitution: .12 };
  const material = { friction: .48, frictionStatic: .65, restitution: .16, frictionAir: .008, sleepThreshold: 45 };

  function makeTextItem(text, lang, href, unit = 'phrase') {
    const element = document.createElement(href ? 'a' : 'span');
    element.className = unit === 'phrase' ? 'phrase' : 'phrase fragment';
    element.lang = lang;
    if (href) {
      element.href = href;
      element.target = '_blank';
      element.rel = 'noopener noreferrer';
    } else {
      element.classList.add('visitor-comment');
      element.dir = 'auto';
    }
    element.draggable = false;
    element.textContent = text;
    itemsLayer.append(element);
    const w = Math.max(2, element.offsetWidth), h = Math.max(2, element.offsetHeight);
    const item = { element, w, h, unit, body: Bodies.rectangle(0, 0, w, h, material) };
    phraseBodies.set(element, item);
    measurePhrases.observe(element);
    return item;
  }

  function addItem(item) {
    items.push(item);
    Composite.add(engine.world, item.body);
    showItem(item);
  }

  function splitForRolling(text, unit) {
    const pieces = [];
    // Keep punctuation with its word or character, including umlauts, percentages
    // and contractions in the source comments.
    const words = /(?:\p{Script=Han}\p{M}*|[\p{Script=Latin}\p{N}][\p{Script=Latin}\p{N}\p{M}]*(?:['’‑–-][\p{Script=Latin}\p{N}\p{M}]+)*)/gu;
    // A combining accent belongs to the preceding letter in both English and German.
    const letters = /[\p{Script=Latin}\p{N}]\p{M}*/gu;
    for (const match of text.matchAll(unit === 'word' ? letters : words)) {
      const last = pieces.at(-1);
      if (last) last.end = match.index;
      pieces.push({ start: last ? match.index : 0, end: text.length });
    }
    return pieces.map(({ start, end }) => {
      const value = text.slice(start, end);
      return { text: value.trim(), start: start + value.length - value.trimStart().length,
        end: start + value.trimEnd().length };
    });
  }

  function showItem(item) {
    const { x, y } = item.body.position;
    const angle = item.body.angle;
    if (item.lastX === x && item.lastY === y && item.lastAngle === angle) return;
    if (item.element) {
      item.element.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${angle}rad)`;
    } else {
      item.model.update(x, y, angle);
    }
    item.lastX = x;
    item.lastY = y;
    item.lastAngle = angle;
  }

  function keepInside(body) {
    const dx = Math.max(0, -body.bounds.min.x) - Math.max(0, body.bounds.max.x - width);
    const dy = Math.min(0, height - body.bounds.max.y);
    if (dx || dy) Body.translate(body, { x: dx, y: dy });
  }

  // Keep the collider fitted when the real typeface arrives or a phone rotates.
  const measurePhrases = new ResizeObserver(entries => {
    for (const { target } of entries) {
      const item = phraseBodies.get(target);
      if (!item) continue;
      const newW = Math.max(2, target.offsetWidth), newH = Math.max(2, target.offsetHeight);
      if (newW === item.w && newH === item.h) continue;
      const angle = item.body.angle;
      Body.setAngle(item.body, 0);
      Body.scale(item.body, newW / item.w, newH / item.h);
      Body.setAngle(item.body, angle);
      item.w = newW;
      item.h = newH;
      keepInside(item.body);
      Sleeping.set(item.body, false);
    }
  });

  function placePinParts() {
    const ux = Math.cos(pinAngle), uy = Math.sin(pinAngle);
    for (const { body, offset } of pinParts) {
      Body.setAngle(body, pinAngle);
      Body.setPosition(body, { x: pinX + offset * ux, y: pinY + offset * uy });
    }
  }

  function paintPin() {
    pin.style.left = pinX + 'px';
    pin.style.top = pinY + 'px';
    pin.style.transform = `translate(-50%,-50%) rotate(${pinAngle}rad)`;
    drawPin?.(phase);
  }

  function resize() {
    const nextW = scene.clientWidth, nextH = scene.clientHeight;
    if (!nextW || !nextH || (width === nextW && height === nextH)) return;
    pinX = width ? pinX * nextW / width : nextW * .52;
    pinY = height ? pinY * nextH / height : nextH * .44;
    const scaleX = width ? nextW / width : 1, scaleY = height ? nextH / height : 1;
    width = nextW;
    height = nextH;
    cancelDrag();
    roll = null;
    pinWidth = Math.min(width * (width <= 640 ? .94 : .76), height * 1.16, 800);
    pin.style.width = pinWidth + 'px';
    pin.style.height = (pinWidth * 320 / 2124) + 'px';
    for (const body of [...walls, ...pinParts.map(part => part.body)]) Composite.remove(engine.world, body);
    walls = [
      Bodies.rectangle(width / 2, height + 40, width + 160, 80, fixed),
      Bodies.rectangle(-40, 0, 80, height * 4, fixed),
      Bodies.rectangle(width + 40, 0, 80, height * 4, fixed),
    ];
    // The thick drum and the thinner through-shaft follow the photograph's silhouette.
    pinParts = [[.57, .15, -.005], [.99, .064, 0]].map(([length, diameter, offset]) => ({
      offset: offset * pinWidth,
      body: Bodies.rectangle(0, 0, length * pinWidth, diameter * pinWidth, {
        ...fixed, angle: pinAngle, chamfer: { radius: pinWidth * .018 },
      }),
    }));
    placePinParts();
    Composite.add(engine.world, [...walls, ...pinParts.map(part => part.body)]);
    for (const { body } of items) {
      Body.setPosition(body, { x: body.position.x * scaleX, y: body.position.y * scaleY });
      keepInside(body);
      Sleeping.set(body, false);
    }
    paintPin();
  }

  function drop(lane, tapY) {
    if (items.some(({ model, body }) => model && Bounds.contains(body.bounds, { x: lane, y: tapY })
        && Query.point([body], { x: lane, y: tapY }).length)) return;
    playNote();
    // Shuffle each handful so that even a short session includes both kinds.
    if (!group.length) {
      group = [false, false, false, false, false, true, true];
      for (let i = group.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [group[i], group[j]] = [group[j], group[i]];
      }
    }
    let item;
    if (group.pop()) {
      const size = clamp(width * .047, 34, 52) * (.9 + .18 * Math.random());
      item = { body: Bodies.circle(0, 0, size * .46, material), model: makeDumpling(size) };
    } else {
      const { text, lang, href } = nextPhrase();
      item = makeTextItem(text, lang, href);
    }
    dropItem(item, lane);
  }

  function dropComment(text) {
    if (!text.trim()) return;
    const lang = /[\u3040-\u30ff]/u.test(text) ? 'ja'
      : /\p{Script=Han}/u.test(text) ? 'zh-CN' : '';
    const item = makeTextItem(text, lang, null);
    playNote();
    dropItem(item, width * .49, true);
  }

  function dropItem(item, lane, fromAbove = false) {
    const { body } = item;
    const halfW = body.bounds.max.x, halfH = body.bounds.max.y;
    const x = halfW * 2 >= width ? width / 2 : clamp(lane, halfW + 1, width - halfW - 1);
    // Reserve the space above earlier drops, including several taps in one frame.
    let y = fromAbove ? -halfH - 2 : halfH + 2;
    const occupied = items.filter(({ body: other }) =>
      other.bounds.max.x >= x - halfW && other.bounds.min.x <= x + halfW
      && other.bounds.min.y <= y + halfH + 2);
    for (const { body: other } of occupied) y = Math.min(y, other.bounds.min.y - halfH - 3);
    Body.setPosition(body, { x, y });
    Body.setVelocity(body, { x: 0, y: 1.8 });
    addItem(item);
  }

  function wakeTouchingPin() {
    // A sleeping object supported by the pin must start falling when support moves.
    for (const { body } of items) {
      if (!body.isSleeping) continue;
      const nearby = {
        min: { x: body.bounds.min.x - 2, y: body.bounds.min.y - 2 },
        max: { x: body.bounds.max.x + 2, y: body.bounds.max.y + 2 },
      };
      if (pinParts.some(part => Bounds.overlaps(part.body.bounds, nearby))) Sleeping.set(body, false);
    }
  }

  // Measure the ranges in the original line, then launch each from its own place on it.
  function scatter(index, item, nx, ny, sweep) {
    const { element, body } = item;
    const pieces = splitForRolling(element.textContent, item.unit);
    const nextUnit = text => item.unit === 'phrase' && /[\p{Script=Latin}\p{N}]/u.test(text)
      ? 'word' : 'glyph';
    if (pieces.length < 2) {
      item.unit = nextUnit(element.textContent);
      item.lastSplitRoll = sweep;
      element.classList.add('fragment');
      return false;
    }
    element.style.transform = 'none';
    const bounds = element.getBoundingClientRect(), range = document.createRange();
    const offsets = pieces.map(piece => {
      range.setStart(element.firstChild, piece.start);
      range.setEnd(element.firstChild, piece.end);
      const rect = range.getBoundingClientRect();
      return {
        x: rect.left - bounds.left + rect.width / 2 - item.w / 2,
        y: rect.top - bounds.top + rect.height / 2 - item.h / 2,
      };
    });
    measurePhrases.unobserve(element);
    phraseBodies.delete(element);
    items.splice(index, 1);
    Composite.remove(engine.world, body);
    element.remove();

    const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
    for (const [i, piece] of pieces.entries()) {
      const child = makeTextItem(piece.text, element.lang, element.href, nextUnit(piece.text));
      // A roll sweeps in several substeps; its children only split on a later roll.
      child.lastSplitRoll = sweep;
      const side = 2 * i / (pieces.length - 1) - 1;
      Body.setPosition(child.body, {
        x: body.position.x + offsets[i].x * cos - offsets[i].y * sin,
        y: body.position.y + offsets[i].x * sin + offsets[i].y * cos,
      });
      Body.setAngle(child.body, body.angle);
      const push = 5 + Math.random() * 3, fan = side * 6;
      let vx = body.velocity.x * .35 + nx * push - ny * fan;
      let vy = body.velocity.y * .35 + ny * push + nx * fan - 3;
      // Leave room to fan out when the roller catches a pile against a wall.
      if (child.body.position.x < 60) vx = Math.abs(vx);
      if (child.body.position.x > width - 60) vx = -Math.abs(vx);
      if (child.body.position.y > height - 75) vy = Math.min(vy, -6 - Math.random() * 4);
      Body.setVelocity(child.body, {
        x: vx, y: vy,
      });
      Body.setAngularVelocity(child.body, side * .12 + (Math.random() - .5) * .08);
      keepInside(child.body);
      addItem(child);
    }
    return true;
  }

  function stopMotionSound() {
    if (lastMotion !== null) setRollingSpeed?.(0);
    lastMotion = null;
  }

  function movePin(targetX, targetY, elapsedMs = stepMs, sweep = null, targetAngle = pinAngle) {
    const margin = Math.min(18, pinWidth * .10);
    const toX = clamp(targetX, margin, width - margin), toY = clamp(targetY, margin, height - margin);
    const dx = toX - pinX, dy = toY - pinY;
    const turn = Math.atan2(Math.sin(targetAngle - pinAngle), Math.cos(targetAngle - pinAngle));
    const distance = Math.hypot(dx, dy) + Math.abs(turn) * pinWidth / 2;
    if (distance < .025) return;
    wakeTouchingPin();
    // Keep each sweep increment smaller than the thinner handle's diameter.
    const steps = Math.ceil(distance / Math.max(2, Math.min(12, pinWidth * .026)));
    const sx = dx / steps, sy = dy / steps, da = turn / steps;
    const elapsed = Math.max(8, elapsedMs);
    lastMotion = performance.now();
    setRollingSpeed?.(distance * 1000 / elapsed);
    const displaced = new Set();
    for (let i = 0; i < steps; i++) {
      pinX += sx;
      pinY += sy;
      pinAngle += da;
      placePinParts();
      for (const { body: solid } of pinParts) {
        for (let index = items.length - 1; index >= 0; index--) {
          const item = items[index];
          const { body } = item;
          if (!Bounds.overlaps(solid.bounds, body.bounds)) continue;
          const contact = Collision.collides(solid, body);
          if (!contact) continue;
          Sleeping.set(body, false);
          // Matter's normal points from bodyB to bodyA, in sorted id order.
          const sign = contact.bodyA === body ? 1 : -1;
          const nx = contact.normal.x * sign, ny = contact.normal.y * sign;
          if (sweep && item.element && item.unit !== 'glyph' && item.lastSplitRoll !== sweep
            && scatter(index, item, nx, ny, sweep)) {
            displaced.delete(item);
            continue;
          }
          Body.translate(body, { x: nx * (contact.depth + .25), y: ny * (contact.depth + .25) });
          // The two ends move in opposite directions as a handle turns around the center.
          const contactX = dx - turn * (body.position.y - pinY);
          const contactY = dy + turn * (body.position.x - pinX);
          const impulse = clamp((nx * contactX + ny * contactY) * stepMs / elapsed, 0, 13);
          const along = Body.getVelocity(body);
          const kick = Math.max(0, impulse - along.x * nx - along.y * ny);
          Body.setVelocity(body, { x: along.x + nx * kick, y: along.y + ny * kick });
          keepInside(body);
          displaced.add(item);
        }
      }
    }
    phase += (-dx * Math.sin(pinAngle) + dy * Math.cos(pinAngle)) / (pinWidth * .074);
    for (const item of displaced) showItem(item);
    paintPin();
  }

  function tapRoll() {
    const normal = { x: -Math.sin(pinAngle), y: Math.cos(pinAngle) };
    const distance = clamp(pinWidth * .48, 85, 220);
    // Pick a viable rolling direction even if the previous drag parked in a corner.
    const direction = Math.random() < .5 ? -1 : 1;
    const targets = [direction, -direction].map(sign => ({
      x: clamp(pinX + normal.x * distance * sign, 18, width - 18),
      y: clamp(pinY + normal.y * distance * sign, 18, height - 18),
    }));
    const target = targets.find(point => Math.hypot(point.x - pinX, point.y - pinY) > distance * .67)
      || targets[0];
    roll = { start: performance.now(), x: pinX, y: pinY, dx: target.x - pinX, dy: target.y - pinY };
  }

  // A second finger cancels the active gesture, including when it lands over the form.
  document.addEventListener('pointerdown', event => {
    if (drag && drag.touch && event.pointerType === 'touch' && !event.isPrimary) cancelDrag();
  }, true);
  scene.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0 ||
        event.target.closest('.scene-control, .phrase, form')) return;
    const onPin = pin.contains(event.target);
    if (onPin) {
      event.preventDefault();
      pin.focus({ preventScroll: true });
      roll = null;
    }
    const touch = event.pointerType !== 'mouse';
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, lastY: event.clientY, pinX, pinY,
      onPin, touch, mode: '', time: event.timeStamp,
    };
    // Capture on the original target so a pin release remains a pin activation.
    (onPin ? pin : scene).setPointerCapture(event.pointerId);
  });
  function followPointer(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y;
    if (!drag.mode) {
      if (Math.hypot(x, y) < (drag.touch ? 7 : 3)) return;
      if (drag.onPin && (!drag.touch || Math.abs(x) > Math.abs(y))) drag.mode = 'move';
      else drag.mode = drag.touch ? 'turn' : 'ignore';
      if (drag.mode !== 'ignore') {
        scene.dataset.dragging = '';
        roll = null;
      }
    }
    const elapsed = event.timeStamp - drag.time;
    if (drag.mode === 'turn') {
      // A 100 CSS-pixel swipe turns the pin by 65 degrees on either side of its center.
      const turn = clamp((drag.lastY - event.clientY) * .65, -120, 120) * Math.PI / 180;
      movePin(pinX, pinY, elapsed, drag, pinAngle + turn);
    } else if (drag.mode === 'move') {
      movePin(drag.pinX + x, drag.pinY + y, elapsed);
    }
    drag.lastY = event.clientY;
    drag.time = event.timeStamp;
  }
  scene.addEventListener('pointermove', followPointer);
  scene.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.id) return;
    followPointer(event);
    const tap = !drag.mode, onPin = drag.onPin;
    cancelDrag();
    if (!tap) return;
    if (onPin) tapRoll();
    else {
      const rect = scene.getBoundingClientRect();
      drop(event.clientX - rect.left, event.clientY - rect.top);
    }
  });
  function cancelDrag() {
    drag = null;
    delete scene.dataset.dragging;
    stopMotionSound();
  }
  function cancelPointer(event) {
    if (drag && drag.id === event.pointerId) cancelDrag();
  }
  scene.addEventListener('lostpointercapture', cancelPointer);
  scene.addEventListener('pointercancel', cancelPointer);
  pin.addEventListener('click', event => { if (!event.detail) tapRoll(); });
  scene.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || !event.deltaY || event.target.closest('.scene-control')) return;
    event.preventDefault();
    // Browsers report wheel motion in pixels, lines, or pages. One typical
    // 100-pixel notch turns the pin 12 degrees; touchpads can turn it by less.
    const mode = event.deltaMode;
    const unit = mode === 1 ? 16 : mode === 2 ? height : 1;
    const degrees = clamp(-event.deltaY * unit * .12, -45, 45);
    roll = null;
    if (drag) drag.mode = drag.onPin && !drag.touch ? 'move' : 'ignore';
    movePin(pinX, pinY, stepMs, null, pinAngle + degrees * Math.PI / 180);
  }, { passive: false });
  pin.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!directions[event.key]) return;
    event.preventDefault();
    roll = null;
    const [x, y] = directions[event.key];
    if (event.shiftKey && x) movePin(pinX, pinY, stepMs, null, pinAngle + x * Math.PI / 15);
    else movePin(pinX + x * 30, pinY + y * 30);
  });
  scene.addEventListener('keydown', event => {
    if (event.target !== scene || ![' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) drop(width * .5, -Infinity);
  });

  function frame(timestamp) {
    const elapsed = previousTime ? Math.max(0, timestamp - previousTime) : stepMs;
    previousTime = timestamp;
    if (roll) {
      const t = clamp((timestamp - roll.start) / 440, 0, 1);
      const progress = 1 - (1 - t) ** 3;
      movePin(roll.x + progress * roll.dx, roll.y + progress * roll.dy, elapsed, roll);
      if (t >= 1) { roll = null; stopMotionSound(); }
    }
    if (lastMotion !== null && timestamp - lastMotion > 100) stopMotionSound();
    accumulator = Math.min(accumulator + elapsed, 4 * stepMs);
    while (accumulator >= stepMs) {
      Engine.update(engine, stepMs);
      accumulator -= stepMs;
    }
    for (const item of items) showItem(item);
    onFrame(timestamp);
    frameId = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frameId);
    previousTime = accumulator = 0;
    cancelDrag();
    roll = null;
    if (!document.hidden) frameId = requestAnimationFrame(frame);
  });
  resize();
  new ResizeObserver(resize).observe(scene);
  if (!document.hidden) frameId = requestAnimationFrame(frame);
  return { dropComment };
}
