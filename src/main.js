import './style.css';
import { createSceneAudio } from './audio.js';
import { connectWipe, createWipeMasks, readStroke } from './wipe.js';
import { createWindowSequence } from './window-sequence.js';
import prdUrl from '../PRD.md?url';
import { createHomeRain } from './home-rain.js';

const prdLink = document.querySelector('a[href="/project-prd.md"]');
if (prdLink) prdLink.href = prdUrl;

const surfaces = [
  { id: 'plaza', label: 'Window 1', width: 1920, height: 1904, shape: 'circle' },
  { id: 'arcade', label: 'Window 2', width: 1920, height: 1904, shape: 'circle' },
  { id: 'roof', label: 'Glass roof', width: 3840, height: 1560, shape: 'rectangle' }
];
const surfaceIds = surfaces.map(({ id }) => id);
// The roof continues the circles' world (see roof-band.js). ?roof=3d brings back the 3D street.
const roof3d = new URLSearchParams(location.search).get('roof') === '3d';
const remoteMode = new URLSearchParams(location.search).has('wipe');
const previewMode = !remoteMode && (new URLSearchParams(location.search).get('view') === 'preview' || new URLSearchParams(location.search).has('preview'));
const brief = document.querySelector('#brief');
const canvas = document.querySelector('#scene');
const screenBoard = document.querySelector('#screens');
const deck = document.querySelector('#screen-deck');
const projection = document.querySelector('#projection');
const projectionScreen = document.querySelector('#projection-screen');
const openButton = document.querySelector('#open-screens');
const closeButton = document.querySelector('#close-screens');
const fullscreenButton = document.querySelector('#fullscreen');
const renderStatus = document.querySelector('#render-status');
const audioToggle = document.querySelector('#audio-toggle');
const sequences = new Map();
let audioRequested = null;
let audioOn = false;
// Light rain over the homepage only (not the screens, the board, scene preview, or phone remote).
const homeRain = remoteMode || previewMode ? null : createHomeRain();
const audio = createSceneAudio((enabled) => {
  audioOn = enabled;
  audioToggle.textContent = enabled ? 'Mute sound' : 'Enable sound';
  audioToggle.setAttribute('aria-pressed', String(enabled));
});
audioToggle.addEventListener('click', () => {
  audioRequested = !audioOn;
  audio.setPlaying(audioRequested);
});

// Visitors' phones wipe the glass (see wipe.js). Screens listen; each wipe target is isolated per screen.
const wipeMasks = createWipeMasks(surfaces);
const transport = !remoteMode && !previewMode
  ? connectWipe((message) => {
      const stroke = readStroke(message, surfaceIds);
      if (!stroke) return;
      wipeMasks.stroke(stroke.screen, stroke.points, stroke.radius);
      sequences.get(stroke.screen)?.stroke(stroke);
      audio.wipe(stroke.points);
      audio.ring();
    }, () => {}, 'screen')
  : null;

const screenSize = ({ width, height }) => width.toLocaleString('en-US') + ' × ' + height.toLocaleString('en-US');
// Exhibition windows keep the fog, relay, roof, and rotation settings of the page that opened them.
const carriedParams = () => {
  const params = new URLSearchParams(location.search);
  return ['fog', 'relay', 'roof', 'roofstyle', 'roofspeed', 'scene', 'every'].filter((key) => params.has(key))
    .map((key) => '&' + key + '=' + encodeURIComponent(params.get(key))).join('');
};
const screenUrl = (id) => '?screen=' + encodeURIComponent(id) + carriedParams();
const viewportAspect = ({ width, height }) => width + ' / ' + height;

function syncScreenLinks() {
  for (const link of document.querySelectorAll('[data-screen-link]')) {
    link.href = screenUrl(link.dataset.screenLink);
  }
}

function viewportFor(surface) {
  const viewport = document.createElement('div');
  viewport.className = 'feed';
  viewport.dataset.shape = surface.shape;
  viewport.style.setProperty('--aspect', viewportAspect(surface));
  viewport.setAttribute('role', 'img');
  viewport.setAttribute('aria-label', surface.label + ' live view');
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
  const meta = document.createElement('div');
  const name = document.createElement('h2');
  name.textContent = surface.label;
  const size = document.createElement('p');
  size.textContent = screenSize(surface);
  meta.append(name, size);
  const actions = document.createElement('div');
  actions.className = 'screen-card-actions';
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'button button-secondary screen-open';
  copyBtn.textContent = 'Copy URL';
  copyBtn.addEventListener('click', async () => {
    const fullUrl = new URL(screenUrl(surface.id), location.href).href;
    try {
      await navigator.clipboard.writeText(fullUrl);
      copyBtn.textContent = 'Copied ✓';
      setTimeout(() => { copyBtn.textContent = 'Copy URL'; }, 1500);
    } catch {
      window.prompt('Copy screen URL:', fullUrl);
    }
  });
  const openOne = document.createElement('a');
  openOne.className = 'button button-primary screen-open';
  openOne.dataset.screenLink = surface.id;
  openOne.href = screenUrl(surface.id);
  openOne.target = '_blank';
  openOne.rel = 'noopener';
  openOne.textContent = 'Open ↗';
  actions.append(copyBtn, openOne);
  caption.append(meta, actions);
  card.append(well, caption);
  deck.append(card);
  return { viewport, surface };
}

const boardViews = surfaces.map(makeCard);
let activeViews = [];
let viewer;
let viewerTask;

function syncViewer() {
  const windowViews = activeViews.filter(({ surface }) => surface.shape === 'circle' || (!roof3d && surface.id === 'roof'));
  const byTrack = new Map();
  for (const view of windowViews) {
    const id = view.surface.id;
    if (!byTrack.has(id)) byTrack.set(id, []);
    byTrack.get(id).push(view);
  }
  for (const [track, trackViews] of byTrack) {
    let seq = sequences.get(track);
    if (!seq) {
      seq = createWindowSequence(
        (message) => {
          renderStatus.textContent = message;
          renderStatus.hidden = false;
        },
        (screen, points, radius) => {
          const message = { type: 'wipe', screen, points, radius };
          sequences.get(screen)?.stroke(message);
          transport?.send(message);
          audio.wipe(points);
          audio.ring();
        },
        { track }
      );
      sequences.set(track, seq);
    }
    seq.setViews(trackViews);
  }
  for (const [track, seq] of sequences) {
    if (!byTrack.has(track)) seq.setViews([]);
  }
  const roofViews = roof3d ? activeViews.filter(({ surface }) => surface.id === 'roof') : [];
  canvas.hidden = !roofViews.length;
  if (viewer) {
    viewer.setViews(roofViews);
    if (!activeViews.length) renderStatus.hidden = true;
    return;
  }
  if (viewerTask || !roofViews.length) return;
  renderStatus.textContent = 'Loading camera feeds…';
  renderStatus.hidden = false;
  viewerTask = import('./viewer.js').then(({ createViewer }) => {
    viewer = createViewer(canvas, surfaces, () => { renderStatus.hidden = true; }, wipeMasks);
    viewer.setViews(roofViews);
  }).catch((error) => {
    viewerTask = null;
    if (activeViews.length) {
      renderStatus.textContent = 'Unable to load the 3D scene. Try a browser with WebGL 2 and hardware acceleration.';
      renderStatus.hidden = false;
    }
    console.error(error);
  });
}

const NODE_SURFACE_MAP = {
  'node-circle-1': 'plaza',
  'node-circle-2': 'arcade',
  'node-ceiling': 'roof'
};

function resolveRequestedSurface(params) {
  const requested = params.get('surface') || params.get('screen');
  if (requested) {
    const mapped = NODE_SURFACE_MAP[requested] || requested;
    const hit = surfaces.find(({ id }) => id === mapped);
    if (hit) return hit;
  }
  // /live with no ?surface= param still fills the window framelessly (wide -> roof, square -> plaza).
  if (/^\/live\/?$/.test(location.pathname)) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    return surfaces.find(({ id }) => id === (aspect > 1.7 ? 'roof' : 'plaza'));
  }
  return null;
}

function updateMode() {
  const params = new URLSearchParams(location.search);
  const surface = resolveRequestedSurface(params);
  const showBoard = !surface && params.get('view') === 'screens';
  const showControls = params.has('controls');
  brief.hidden = showBoard || Boolean(surface);
  homeRain?.setVisible(!brief.hidden);
  screenBoard.hidden = !showBoard;
  projection.hidden = !surface;
  canvas.hidden = !brief.hidden;
  const isRoofScreen = surface?.id === 'roof';
  const wantRoofAudio = isRoofScreen && audioRequested !== false;
  audio.setPlaying((showBoard && Boolean(audioRequested)) || wantRoofAudio);
  renderStatus.hidden = true;
  document.querySelector('#venue-label').hidden = Boolean(surface);
  document.querySelector('#back-to-screens').hidden = !surface;
  document.body.classList.toggle('projection-mode', Boolean(surface));
  // Exhibition screen URLs (?screen=plaza|arcade|roof) are always frameless with zero margins or panels.
  // Add &controls only if you explicitly want the header/fullscreen bar.
  document.body.classList.toggle('kiosk-mode', Boolean(surface) && !showControls);
  document.body.classList.toggle('camera-mode', brief.hidden);

  if (surface) {
    const viewport = viewportFor(surface);
    projectionScreen.style.setProperty('--aspect', viewportAspect(surface));
    projectionScreen.replaceChildren(viewport);
    document.querySelector('#projection-title').textContent = surface.label;
    document.querySelector('#projection-size').textContent = screenSize(surface);
    activeViews = [{ viewport, surface }];
  } else {
    activeViews = showBoard ? boardViews : [];
  }
  syncScreenLinks();
  syncViewer();
}

function navigateTo(search) {
  const carried = carriedParams();
  history.pushState(null, '', location.pathname + (search ? search + carried : carried.replace('&', '?')));
  window.scrollTo(0, 0);
  updateMode();
}

openButton.addEventListener('click', () => {
  audioRequested ??= true;
  navigateTo('?view=screens');
  closeButton.focus();
});
closeButton.addEventListener('click', () => {
  navigateTo('');
  openButton.focus();
});
window.addEventListener('popstate', updateMode);

if (remoteMode) {
  document.body.classList.add('wipe-mode');
  brief.hidden = screenBoard.hidden = projection.hidden = true;
  import('./wipe-remote.js').then(({ startRemote }) => startRemote(surfaces));
} else if (previewMode) {
  document.body.classList.add('preview-mode');
  brief.hidden = screenBoard.hidden = projection.hidden = true;
  document.querySelector('#venue-label').hidden = true;
  document.querySelector('#back-to-screens').hidden = false;
  import('./scene-preview.js').then(({ startScenePreview }) => startScenePreview());
}

async function toggleFullscreen() {
  if (!document.fullscreenEnabled) return;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.body.requestFullscreen();
  } catch {
    renderStatus.textContent = 'Fullscreen is unavailable in this browser window.';
    renderStatus.hidden = false;
  }
}

fullscreenButton.hidden = !document.fullscreenEnabled;
fullscreenButton.addEventListener('click', toggleFullscreen);
projectionScreen.addEventListener('dblclick', toggleFullscreen);
// If the browser blocks autoplay on direct ?screen=roof load, unlock music on the first interaction.
const unlockRoofAudio = () => { audio.unlock(); };
window.addEventListener('pointerdown', unlockRoofAudio, { passive: true });
window.addEventListener('keydown', (e) => {
  unlockRoofAudio();
  if ((e.key === 'f' || e.key === 'F') && document.body.classList.contains('projection-mode')) {
    toggleFullscreen();
  }
  if ((e.key === 'm' || e.key === 'M' || e.key === 's' || e.key === 'S') && document.body.classList.contains('projection-mode')) {
    audioRequested = !audioOn;
    audio.setPlaying(audioRequested);
  }
});
document.addEventListener('fullscreenchange', () => { renderStatus.hidden = true; });
if (!remoteMode && !previewMode) updateMode();
