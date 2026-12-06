import './style.css';
import { createSceneAudio } from './audio.js';
import { connectWipe, createWipeMasks, readStroke } from './wipe.js';
import { createWindowSequence } from './window-sequence.js';
import prdUrl from '../PRD.md?url';

document.querySelector('.brief-link').href = prdUrl;

const surfaces = [
  { id: 'plaza', label: 'Window 1', width: 1920, height: 1904, shape: 'circle' },
  { id: 'arcade', label: 'Window 2', width: 1920, height: 1904, shape: 'circle' },
  { id: 'roof', label: 'Glass roof', width: 3840, height: 1560, shape: 'rectangle' }
];
const surfaceIds = surfaces.map(({ id }) => id);
// The roof continues the circles' world (see roof-band.js). ?roof=3d brings back the 3D street.
const roof3d = new URLSearchParams(location.search).get('roof') === '3d';
const remoteMode = new URLSearchParams(location.search).has('wipe');
const brief = document.querySelector('#brief');
const canvas = document.querySelector('#scene');
const screenBoard = document.querySelector('#screens');
const deck = document.querySelector('#screen-deck');
const projection = document.querySelector('#projection');
const projectionScreen = document.querySelector('#projection-screen');
const openButton = document.querySelector('#open-screens');
const closeButton = document.querySelector('#close-screens');
const launchStatus = document.querySelector('#launch-status');
const fullscreenButton = document.querySelector('#fullscreen');
const renderStatus = document.querySelector('#render-status');
const audioToggle = document.querySelector('#audio-toggle');
let windowSequence;
let audioRequested = null;
let audioOn = false;
const audio = createSceneAudio((enabled) => {
  audioOn = enabled;
  audioToggle.textContent = enabled ? 'Mute sound' : 'Enable sound';
  audioToggle.setAttribute('aria-pressed', String(enabled));
});
audioToggle.addEventListener('click', () => {
  audioRequested = !audioOn;
  audio.setPlaying(audioRequested);
});

// Visitors' phones wipe the glass (see wipe.js). Screens listen; the phone page sends.
const wipeMasks = createWipeMasks(surfaces);
let relayRemotes = 0;
let localRemoteUntil = 0;
const hasRemotes = () => relayRemotes > 0 || Date.now() < localRemoteUntil;
const syncFrameStream = () => {
  windowSequence?.setFrameStream(hasRemotes(), ({ screen, name, dataUrl }) => {
    transport?.send({ type: 'frame', screen, name, dataUrl });
  });
};
const transport = !remoteMode
  ? connectWipe((message) => {
      if (message?.type === 'peers') {
        relayRemotes = Number(message.remotes) || 0;
        syncFrameStream();
        return;
      }
      if (message?.type === 'hello' && message.role === 'remote') {
        localRemoteUntil = Date.now() + 8000;
        syncFrameStream();
        return;
      }
      const stroke = readStroke(message, surfaceIds);
      if (!stroke) return;
      wipeMasks.stroke(stroke.screen, stroke.points, stroke.radius);
      windowSequence?.stroke(stroke);
      audio.ring();
    }, () => {}, 'screen')
  : null;
if (!remoteMode) setInterval(syncFrameStream, 3000);

const screenSize = ({ width, height }) => width.toLocaleString('en-US') + ' × ' + height.toLocaleString('en-US');
// Projector windows keep the fog and relay settings of the page that opened them.
const carriedParams = () => {
  const params = new URLSearchParams(location.search);
  return ['fog', 'relay', 'roof', 'roofstyle', 'scene'].filter((key) => params.has(key))
    .map((key) => '&' + key + '=' + encodeURIComponent(params.get(key))).join('');
};
const screenUrl = (id) => '?screen=' + encodeURIComponent(id) + carriedParams();
const viewportAspect = ({ width, height }) => width + ' / ' + height;

function viewportFor(surface) {
  const viewport = document.createElement('div');
  viewport.className = 'feed';
  viewport.dataset.shape = surface.shape;
  viewport.style.setProperty('--aspect', viewportAspect(surface));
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
  const name = document.createElement('h2');
  name.textContent = surface.label;
  const size = document.createElement('p');
  size.textContent = screenSize(surface);
  caption.append(name, size);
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
  if (windowViews.length && !windowSequence) {
    windowSequence = createWindowSequence(
      (message) => {
        renderStatus.textContent = message;
        renderStatus.hidden = false;
      },
      (screen, points, radius) => {
        const message = { type: 'wipe', screen, points, radius };
        windowSequence?.stroke(message);
        transport?.send(message);
        audio.ring();
      }
    );
  }
  windowSequence?.setViews(windowViews);
  syncFrameStream();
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

function updateMode() {
  const params = new URLSearchParams(location.search);
  const surface = surfaces.find(({ id }) => params.get('screen') === id);
  const showBoard = !surface && params.get('view') === 'screens';
  brief.hidden = showBoard || Boolean(surface);
  screenBoard.hidden = !showBoard;
  projection.hidden = !surface;
  canvas.hidden = !brief.hidden;
  audio.setPlaying(showBoard && Boolean(audioRequested));
  renderStatus.hidden = true;
  document.querySelector('#venue-label').hidden = Boolean(surface);
  document.querySelector('#back-to-screens').hidden = !surface;
  document.body.classList.toggle('projection-mode', Boolean(surface));
  document.body.classList.toggle('kiosk-mode', Boolean(surface) && (params.has('kiosk') || params.has('full')));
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

document.querySelector('#launch-screens').addEventListener('click', () => {
  const blocked = [];
  for (const surface of surfaces) {
    const width = surface.shape === 'circle' ? 760 : 1000;
    const height = surface.shape === 'circle' ? 760 : 500;
    const popup = window.open(screenUrl(surface.id), 'hyperbolic-' + surface.id,
      'popup,width=' + width + ',height=' + height);
    if (popup) popup.opener = null;
    else blocked.push(surface);
  }

  launchStatus.replaceChildren();
  launchStatus.hidden = !blocked.length;
  if (blocked.length) {
    const message = document.createElement('p');
    message.textContent = 'The browser blocked some windows. Allow pop-ups for this site, or open the remaining feeds here.';
    launchStatus.append(message);
    for (const surface of blocked) {
      const link = document.createElement('a');
      link.className = 'brief-link';
      link.href = screenUrl(surface.id);
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = surface.label + ' ↗';
      launchStatus.append(link);
    }
  }
});

if (remoteMode) {
  document.body.classList.add('wipe-mode');
  brief.hidden = screenBoard.hidden = projection.hidden = true;
  import('./wipe-remote.js').then(({ startRemote }) => startRemote(surfaces));
}

fullscreenButton.hidden = !document.fullscreenEnabled;
fullscreenButton.addEventListener('click', async () => {
  try {
    await document.body.requestFullscreen();
  } catch {
    renderStatus.textContent = 'Fullscreen is unavailable in this browser window.';
    renderStatus.hidden = false;
  }
});
document.addEventListener('fullscreenchange', () => { renderStatus.hidden = true; });
if (!remoteMode) updateMode();
