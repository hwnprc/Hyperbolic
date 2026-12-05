import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { studioCameras } from './cameras.js';
import { createPlaza } from './plaza.js';
import './style.css';

const surfaces = studioCameras();
const overview = document.querySelector('#overview');
const overviewViewport = document.querySelector('#overview-viewport');
const screenBoard = document.querySelector('#screens');
const deck = document.querySelector('#screen-deck');
const projection = document.querySelector('#projection');
const projectionScreen = document.querySelector('#projection-screen');
const openButton = document.querySelector('#open-screens');
const closeButton = document.querySelector('#close-screens');
const fullscreenButton = document.querySelector('#fullscreen');
const error = document.querySelector('#render-error');

const screenSize = ({ width, height }) => width.toLocaleString('en-US') + ' × ' + height.toLocaleString('en-US');

function viewportFor(surface) {
  const viewport = document.createElement('div');
  viewport.className = 'feed';
  viewport.dataset.shape = surface.shape;
  viewport.style.setProperty('--aspect', surface.width + ' / ' + surface.height);
  viewport.setAttribute('role', 'img');
  viewport.setAttribute('aria-label', surface.label + ' live 3D view');
  return viewport;
}

function makeCard(surface) {
  const card = document.createElement('article');
  card.className = 'screen-card';
  const well = document.createElement('div');
  well.className = 'screen-well';
  const viewport = viewportFor(surface);
  well.append(viewport);
  const caption = document.createElement('div');
  caption.className = 'screen-caption';
  const heading = document.createElement('div');
  const name = document.createElement('h2');
  name.textContent = surface.label;
  const size = document.createElement('p');
  size.textContent = screenSize(surface);
  heading.append(name, size);
  const open = document.createElement('a');
  open.className = 'button button-secondary';
  open.href = '?screen=' + encodeURIComponent(surface.id);
  open.target = '_blank';
  open.rel = 'noopener';
  open.setAttribute('aria-label', 'Open ' + surface.label + ' in a new tab');
  open.textContent = 'Open ↗';
  caption.append(heading, open);
  card.append(well, caption);
  deck.append(card);
  return { viewport, camera: surface.camera };
}

const boardViews = surfaces.map(makeCard);
const overviewCamera = new T.PerspectiveCamera(43, 1, .08, 150);
overviewCamera.position.set(13.1, 8.2, 17.2);
const orbit = new OrbitControls(overviewCamera, overviewViewport);
orbit.target.set(-4.5, 2.15, -.35);
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minPolarAngle = .58;
orbit.maxPolarAngle = 1.48;
orbit.minDistance = 11;
orbit.maxDistance = 49;
orbit.update();
orbit.saveState();
document.querySelector('#reset-view').addEventListener('click', () => orbit.reset());

let mode;
let views;

function updateMode() {
  const params = new URLSearchParams(location.search);
  const surface = surfaces.find(({ id }) => params.get('screen') === id);

  mode = surface ? 'projection' : params.get('view') === 'screens' ? 'screens' : 'overview';
  overview.hidden = mode !== 'overview';
  screenBoard.hidden = mode !== 'screens';
  projection.hidden = mode !== 'projection';
  openButton.hidden = mode !== 'overview';
  openButton.setAttribute('aria-expanded', String(mode === 'screens'));
  document.querySelector('#back-to-screens').hidden = mode !== 'projection';
  document.body.classList.toggle('projection-mode', Boolean(surface));

  if (surface) {
    const viewport = viewportFor(surface);
    projectionScreen.style.setProperty('--aspect', surface.width + ' / ' + surface.height);
    projectionScreen.replaceChildren(viewport);
    document.querySelector('#projection-title').textContent = surface.label;
    document.querySelector('#projection-size').textContent = screenSize(surface);
    views = [{ viewport, camera: surface.camera }];
  } else {
    views = mode === 'screens' ? boardViews : [{ viewport: overviewViewport, camera: overviewCamera }];
  }
}

function navigateTo(search) {
  history.pushState(null, '', location.pathname + search);
  updateMode();
}

openButton.addEventListener('click', () => {
  navigateTo('?view=screens');
  closeButton.focus();
});
closeButton.addEventListener('click', () => {
  navigateTo('');
  openButton.focus();
});
window.addEventListener('popstate', updateMode);
fullscreenButton.hidden = !document.fullscreenEnabled;
fullscreenButton.addEventListener('click', async () => {
  try {
    await document.body.requestFullscreen();
  } catch {
    error.textContent = 'Fullscreen is unavailable in this browser window.';
    error.hidden = false;
  }
});
document.addEventListener('fullscreenchange', () => { error.hidden = true; });
updateMode();

function run() {
  const canvas = document.querySelector('#scene');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  renderer.autoClear = false;
  const { scene, lens, update } = createPlaza();

  let width = 0;
  let height = 0;
  let density = 0;

  renderer.setAnimationLoop((frameTime) => {
    if (document.hidden) return;
    const pixelRatio = Math.min(devicePixelRatio, mode === 'projection' ? 2 : 1.5);
    if (width !== canvas.clientWidth || height !== canvas.clientHeight || pixelRatio !== density) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      density = pixelRatio;
      renderer.setPixelRatio(density);
      renderer.setSize(width, height, false);
    }
    if (mode === 'overview') {
      overviewCamera.aspect = width / Math.max(height, 1);
      overviewCamera.fov = width < 700 ? 63 : 47;
      overviewCamera.updateProjectionMatrix();
      orbit.update();
    }
    update((performance.timeOrigin + frameTime) / 1000);
    lens.strength.value = mode === 'overview' ? 0 : 1;
    renderer.setScissorTest(false);
    renderer.setClearColor(mode === 'projection' ? 0x000000 : 0x0a1217);
    renderer.clear();
    renderer.setScissorTest(true);

    for (const { viewport, camera } of views) {
      const rect = viewport.getBoundingClientRect();
      const x = Math.max(0, rect.left);
      const y = Math.max(0, height - rect.bottom);
      const right = Math.min(width, rect.right);
      const top = Math.min(height, height - rect.top);
      if (right <= x || top <= y) continue;
      renderer.setViewport(rect.left, height - rect.bottom, rect.width, rect.height);
      renderer.setScissor(x, y, right - x, top - y);
      renderer.clearDepth();
      renderer.render(scene, camera);
    }
    renderer.setScissorTest(false);
    if (canvas.dataset.view !== mode) canvas.dataset.view = mode;
  });
}

try {
  run();
} catch (problem) {
  error.textContent = 'This 3D scene needs WebGL 2. Try a browser with hardware acceleration enabled.';
  error.hidden = false;
  console.error(problem);
}
