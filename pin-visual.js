// The barrel has 36 photographed-grain frames. Its lighting and handle positions
// remain fixed as the grain rolls around the long axis.
const width = 722;
const height = 118;
const barrelLeft = 147;
const barrelWidth = 385;
const framesPerRow = 6;
const frameCount = 36;

export function initPinArt(canvas) {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const pin = new Image();
  const grain = new Image();
  let frame = 0;
  let painted = -1;

  function paint() {
    if (!pin.naturalWidth) return;
    const visibleFrame = grain.naturalWidth ? frame : 0;
    if (visibleFrame === painted) return;
    context.clearRect(0, 0, width, height);
    context.drawImage(pin, 0, 0);
    if (visibleFrame) {
      const x = (visibleFrame % framesPerRow) * barrelWidth;
      const y = Math.floor(visibleFrame / framesPerRow) * height;
      context.clearRect(barrelLeft, 0, barrelWidth, height);
      context.drawImage(grain, x, y, barrelWidth, height, barrelLeft, 0, barrelWidth, height);
    }
    painted = visibleFrame;
  }

  pin.onload = paint;
  grain.onload = paint;
  pin.src = new URL("./assets/pin.webp", import.meta.url);
  grain.src = new URL("./assets/pin-roll.webp", import.meta.url);

  return (phase) => {
    const index = Math.round(phase * frameCount / (Math.PI * 2));
    frame = ((index % frameCount) + frameCount) % frameCount;
    paint();
  };
}
