import { dumplingCatalog } from './dumpling-catalog.js';

// A shuffled deck gives every species one turn before the next set of fifteen.
function shuffledSpecies(species) {
  const deck = [...species];
  for (let i = deck.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[other]] = [deck[other], deck[i]];
  }
  return deck;
}

export function createDumplings(canvas) {
  const species = dumplingCatalog.map(entry => ({
    ...entry, items: new Set(), batches: [], capacity: 0, loading: null,
  }));
  const posters = document.createElement('div');
  posters.setAttribute('aria-hidden', 'true');
  Object.assign(posters.style, {
    position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none',
    zIndex: getComputedStyle(canvas).zIndex,
  });
  canvas.after(posters);

  let deck = [];
  let graphics;
  let initializing;
  let posterOnly = false;
  let dirty = true;
  let width = 0, height = 0;
  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    dirty = true;
  }).observe(canvas);

  function placePoster(item) {
    if (!item.poster) {
      const image = new Image();
      image.alt = '';
      image.draggable = false;
      image.src = item.species.poster;
      Object.assign(image.style, {
        position: 'absolute', left: '0', top: '0',
        width: item.size + 'px', height: item.size + 'px', objectFit: 'contain',
      });
      posters.append(image);
      item.poster = image;
    }
    item.poster.style.transform = `translate3d(${item.x - item.size / 2}px,${item.y - item.size / 2}px,0) rotate(${item.angle}rad)`;
  }

  function usePosters() {
    posterOnly = true;
    canvas.style.visibility = 'hidden';
    for (const variety of species) {
      for (const item of variety.items) placePoster(item);
    }
  }
  canvas.addEventListener('webglcontextlost', usePosters);

  async function initializeGraphics() {
    const THREE = await import('./vendor/three-model.min.js');
    const gl = canvas.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
    if (!gl || gl.isContextLost()) { usePosters(); return; }
    const renderer = new THREE.WebGLRenderer({canvas, context: gl, alpha: true, antialias: true});
    renderer.setClearColor(0, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 2000);
    camera.position.z = 600;
    scene.add(new THREE.HemisphereLight(0xfff8ea, 0xae9784, 2.15));
    const key = new THREE.DirectionalLight(0xfff5e8, 2.7);
    key.position.set(-3, 5, 7);
    scene.add(key);
    const transform = new THREE.Object3D();
    transform.rotation.order = 'ZXY';
    graphics = {THREE, renderer, scene, camera, loader: new THREE.GLTFLoader(), transform};
  }

  async function loadSpecies(variety) {
    initializing ??= initializeGraphics().catch(usePosters);
    await initializing;
    if (posterOnly) return;
    const {scene: model} = await graphics.loader.loadAsync(variety.model);
    if (posterOnly) return;
    model.updateMatrixWorld(true);
    model.traverse(node => {
      if (!node.isMesh) return;
      // Each catalog model is centered and framed in its authored display pose.
      const geometry = node.geometry.clone().applyMatrix4(node.matrixWorld);
      variety.batches.push({geometry, material: node.material, mesh: null});
    });
    dirty = true;
  }

  function drawSpecies(variety) {
    const {THREE, scene, transform} = graphics;
    if (variety.items.size > variety.capacity) {
      variety.capacity = Math.max(4, 2 ** Math.ceil(Math.log2(variety.items.size)));
      for (const part of variety.batches) {
        if (part.mesh) {
          scene.remove(part.mesh);
          part.mesh.dispose();
        }
        part.mesh = new THREE.InstancedMesh(part.geometry, part.material, variety.capacity);
        part.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        part.mesh.frustumCulled = false;
        scene.add(part.mesh);
      }
    }
    let visible = 0;
    for (const item of variety.items) {
      const {x, y, size, angle} = item;
      if (x < -size || x > width + size || y < -size || y > height + size) continue;
      transform.position.set(x, -y, 0);
      transform.scale.setScalar(size * 0.96);
      transform.rotation.set(.13 * Math.sin(angle), .23 * Math.sin(angle * .6), -angle);
      transform.updateMatrix();
      for (const part of variety.batches) part.mesh.setMatrixAt(visible, transform.matrix);
      visible++;
    }
    for (const {mesh} of variety.batches) {
      if (!mesh) continue;
      mesh.count = visible;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function makeDumpling(size) {
    if (!deck.length) deck = shuffledSpecies(species);
    const variety = deck.pop();
    const item = {species: variety, size, x: -size, y: -size, angle: 0, poster: null};
    variety.items.add(item);
    if (posterOnly || !variety.batches.length) placePoster(item);
    if (!posterOnly) {
      variety.loading ??= loadSpecies(variety).catch(error => {
        console.warn('加载饺子模型时使用预览图', variety.name, error);
      });
    }
    dirty = true;
    return {
      update(x, y, angle) {
        if (item.x === x && item.y === y && item.angle === angle) return;
        Object.assign(item, {x, y, angle});
        if (item.poster) placePoster(item);
        dirty = true;
      },
      remove() {
        variety.items.delete(item);
        item.poster?.remove();
        dirty = true;
      },
    };
  }

  function render() {
    if (posterOnly || !dirty || !graphics || !width || !height) return;
    const {renderer, scene, camera} = graphics;
    if (camera.right !== width || camera.bottom !== -height) {
      renderer.setSize(width, height, false);
      camera.right = width;
      camera.bottom = -height;
      camera.updateProjectionMatrix();
    }
    for (const variety of species) {
      if (variety.batches.length) drawSpecies(variety);
    }
    renderer.render(scene, camera);
    for (const variety of species) {
      if (!variety.batches.length) continue;
      for (const item of variety.items) {
        if (item.poster) {
          item.poster.remove();
          item.poster = null;
        }
      }
    }
    dirty = false;
  }
  return {makeDumpling, render};
}
