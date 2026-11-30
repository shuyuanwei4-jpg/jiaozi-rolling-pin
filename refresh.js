// Measure consecutive one-second windows while the page is visible.
export function monitorFrameRate() {
  const storageKey = "jiaozi-rolling-pin.last-auto-refresh";
  const cooldown = 5 * 60 * 1000;
  let previousWindow = null;
  let frames = 0;
  let slowWindows = 0;

  function reset() {
    previousWindow = null;
    frames = 0;
    slowWindows = 0;
  }
  document.addEventListener("visibilitychange", reset);
  window.addEventListener("pageshow", reset);

  return function sample(now) {
    if (document.hidden) return;
    if (previousWindow === null) { previousWindow = now; return; }
    frames++;
    const elapsed = now - previousWindow;
    if (elapsed < 1000) return;
    slowWindows = frames * 1000 / elapsed < 20 ? slowWindows + 1 : 0;
    frames = 0;
    previousWindow = now;
    if (slowWindows < 8) return;
    slowWindows = 0;
    // Record before navigating, so a low-powered device can't reload in a loop.
    try {
      const last = Number(sessionStorage.getItem(storageKey)) || 0;
      if (Date.now() - last < cooldown) return;
      sessionStorage.setItem(storageKey, String(Date.now()));
    } catch {
      return;
    }
    location.reload();
  };
}
