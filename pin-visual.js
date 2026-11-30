// Keep the transparent photographic cutout visible while the textured 3D model loads.
const poster = new URL("./assets/pin.webp", import.meta.url).href;
const modelUrl = new URL("./assets/rolling-pin.glb", import.meta.url).href;
const halfWidth = 1065 / 4800;
const halfHeight = 161 / 4800;

export function initPinArt(canvas) {
  canvas.style.background = `center / 100% 100% no-repeat url("${poster}")`;
  let phase = 0;
  let repaint;
  const resize = new ResizeObserver(() => repaint?.(true));
  resize.observe(canvas);

  canvas.addEventListener("webglcontextlost", () => {
    repaint = null;
    canvas.style.backgroundImage = `url("${poster}")`;
  });

  async function prepare() {
    const THREE = await import("./vendor/three-model.min.js");
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (!gl) return;
    const { scene: model } = await new THREE.GLTFLoader().loadAsync(modelUrl);
    if (gl.isContextLost()) return;
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, 0.01, 3);
    camera.position.z = 1;

    model.rotation.y = -14 * Math.PI / 180;
    scene.add(model);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xffffff, 2.32));
    const key = new THREE.DirectionalLight(0xffffff, 1.88);
    key.position.set(-0.49, 0.62, 0.63);
    scene.add(key);
    // The rolling barrel and its end grain turn around the shaft between the handles.
    const barrel = model.getObjectByName("Rolling_barrel");
    repaint = (resized = false) => {
      if (resized) renderer.setSize(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight), false);
      barrel.rotation.x = -phase;
      renderer.render(scene, camera);
    };
    repaint(true);
    canvas.style.backgroundImage = "none";
  }

  prepare().catch(error => console.warn("擀面杖使用参考图预览。", error));
  return nextPhase => {
    if (nextPhase === phase) return;
    phase = nextPhase;
    repaint?.();
  };
}
