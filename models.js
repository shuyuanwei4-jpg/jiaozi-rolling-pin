// Each dumpling shares one mesh and material. The initial image is a render of that same mesh.
const posterUrl = new URL('./assets/shrimp-dumpling.webp', import.meta.url).href;
const modelUrl = new URL('./assets/shrimp-dumpling.glb', import.meta.url).href;

export function createDumplings(canvas) {
  const items = new Set();
  const posters = document.createElement('div');
  posters.setAttribute('aria-hidden', 'true');
  Object.assign(posters.style, {
    position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none',
    zIndex: getComputedStyle(canvas).zIndex,
  });
  canvas.after(posters);

  let drawModels;
  let loading = false;
  let dirty = false;
  let width = 0;
  let height = 0;
  const resize = new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    dirty = true;
  });
  resize.observe(canvas);

  function placePoster(item) {
    if (!item.poster) {
      const image = new Image();
      image.alt = '';
      image.draggable = false;
      image.src = posterUrl;
      Object.assign(image.style, {
        position: 'absolute', top: '0', left: '0', width: `${item.size}px`, height: `${item.size}px`,
      });
      posters.append(image);
      item.poster = image;
    }
    item.poster.style.transform = `translate3d(${item.x - item.size / 2}px, ${item.y - item.size / 2}px, 0) rotate(${item.angle}rad)`;
  }

  function usePosters() {
    drawModels = null;
    canvas.style.visibility = 'hidden';
    for (const item of items) placePoster(item);
  }
  canvas.addEventListener('webglcontextlost', usePosters);

  async function loadModels() {
    loading = true;
    try {
      const gl = canvas.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
      if (!gl) return;
      const THREE = await import('./vendor/three-model.min.js');
      const {scene: model} = await new THREE.GLTFLoader().loadAsync(modelUrl);
      if (gl.isContextLost()) return;
      const renderer = new THREE.WebGLRenderer({canvas, context: gl, alpha: true, antialias: true});
      renderer.setClearColor(0, 0);
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      const source = model.getObjectByProperty('isMesh', true);
      const geometry = source.geometry;
      geometry.center();
      geometry.rotateY(-0.44);
      geometry.rotateX(0.48);
      geometry.center();
      const bounds = geometry.boundingBox.getSize(new THREE.Vector3());
      const span = Math.max(bounds.x, bounds.y);
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 2000);
      camera.position.z = 600;
      scene.add(new THREE.HemisphereLight(0xfff8ea, 0xae9784, 2.15));
      const key = new THREE.DirectionalLight(0xfff5e8, 2.7);
      key.position.set(-3, 5, 7);
      scene.add(key);
      const transform = new THREE.Object3D();
      transform.rotation.order = 'ZXY';
      let batch;
      let capacity = 0;

      drawModels = () => {
        if (camera.right !== width || camera.bottom !== -height) {
          renderer.setSize(width, height, false);
          camera.right = width;
          camera.bottom = -height;
          camera.updateProjectionMatrix();
        }
        if (items.size > capacity) {
          if (batch) {
            scene.remove(batch);
            batch.dispose();
          }
          capacity = Math.max(8, 2 ** Math.ceil(Math.log2(items.size)));
          batch = new THREE.InstancedMesh(geometry, source.material, capacity);
          batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          batch.frustumCulled = false;
          scene.add(batch);
        }
        let visible = 0;
        for (const item of items) {
          const {size, x, y, angle} = item;
          if (x < -size || x > width + size || y < -size || y > height + size) continue;
          transform.position.set(x, -y, 0);
          transform.scale.setScalar(size / span);
          transform.rotation.set(0.13 * Math.sin(angle), item.yaw + angle * 0.27, -angle);
          transform.updateMatrix();
          batch.setMatrixAt(visible++, transform.matrix);
        }
        if (batch) {
          batch.count = visible;
          batch.instanceMatrix.needsUpdate = true;
        }
        renderer.render(scene, camera);
      };
      for (const item of items) {
        item.poster?.remove();
        item.poster = null;
      }
      canvas.style.visibility = 'visible';
      dirty = true;
    } catch (error) {
      console.warn('饺子使用模型预览图。', error);
      usePosters();
    }
  }

  function makeDumpling(size) {
    const item = {size, x: -size, y: -size, angle: 0, yaw: (Math.random() - 0.5) * 0.68, poster: null};
    items.add(item);
    if (!drawModels) placePoster(item);
    if (!loading) void loadModels();
    dirty = true;
    return {
      update(x, y, angle) {
        if (item.x === x && item.y === y && item.angle === angle) return;
        Object.assign(item, {x, y, angle});
        if (!drawModels) placePoster(item);
        dirty = true;
      },
      remove() {
        items.delete(item);
        item.poster?.remove();
        dirty = true;
      },
    };
  }

  function render() {
    if (!dirty || !width || !height || !drawModels) return;
    drawModels();
    dirty = false;
  }
  return {makeDumpling, render};
}
