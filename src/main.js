import './style.css';
import { createSceneAudio } from './audio.js';
import { connectWipe, createWipeMasks, readStroke } from './wipe.js';
import { createWindowSequence } from './window-sequence.js';
import prdUrl from '../PRD.md?url';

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
// Exhibition windows keep the fog, relay, roof, and rotation settings of the page that opened them.
const carriedParams = () => {
  const params = new URLSearchParams(location.search);
  return ['fog', 'relay', 'roof', 'every'].filter((key) => params.has(key))
    .map((key) => '&' + key + '=' + encodeURIComponent(params.get(key))).join('');
};
const syncClockParams = () => {
  const clock = windowSequence?.getClock?.();
  return clock ? '&start=' + clock.startIndex + '&t0=' + clock.sessionStart : '';
};
const screenUrl = (id, withClock = false) =>
  '?screen=' + encodeURIComponent(id) + carriedParams() + (withClock ? syncClockParams() : '');
const viewportAspect = ({ width, height }) => width + ' / ' + height;

function popupRects() {
  const gap = 16;
  const availLeft = typeof window.screen.availLeft === 'number' ? window.screen.availLeft : 0;
  const availTop = typeof window.screen.availTop === 'number' ? window.screen.availTop : 0;
  const availW = window.screen.availWidth || 1440;
  const availH = window.screen.availHeight || 900;
  const circle = Math.max(360, Math.min(620, Math.floor((availW - gap * 3) / 2), Math.floor(availH * 0.54)));
  const roofW = Math.min(availW - gap * 2, circle * 2 + gap);
  const roofH = Math.max(240, Math.min(Math.round(roofW * 1560 / 3840), Math.max(240, availH - circle - gap * 3)));
  return {
    plaza: { left: availLeft + gap, top: availTop + gap, width: circle, height: circle },
    arcade: { left: availLeft + gap * 2 + circle, top: availTop + gap, width: circle, height: circle },
    roof: { left: availLeft + gap, top: availTop + circle + gap * 2, width: roofW, height: roofH }
  };
}

function openSurfaceWindow(surface, rect) {
  const features = 'popup,left=' + rect.left + ',top=' + rect.top + ',width=' + rect.width + ',height=' + rect.height;
  const popup = window.open(screenUrl(surface.id, true), 'hyperbolic-' + surface.id, features);
  if (!popup || popup.closed) return null;
  try { popup.focus(); } catch {}
  return popup;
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
  const openOne = document.createElement('button');
  openOne.type = 'button';
  openOne.className = 'button button-secondary screen-open';
  openOne.textContent = 'Open ↗';
  openOne.addEventListener('click', () => {
    const rects = popupRects();
    openSurfaceWindow(surface, rects[surface.id]);
  });
  caption.append(meta, openOne);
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
  const showControls = params.has('controls');
  brief.hidden = showBoard || Boolean(surface);
  screenBoard.hidden = !showBoard;
  projection.hidden = !surface;
  canvas.hidden = !brief.hidden;
  audio.setPlaying(showBoard && Boolean(audioRequested));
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
  const rects = popupRects();
  const blocked = [];
  for (const surface of surfaces) {
    const popup = openSurfaceWindow(surface, rects[surface.id]);
    if (!popup) blocked.push(surface);
  }

  launchStatus.replaceChildren();
  launchStatus.hidden = !blocked.length;
  if (blocked.length) {
    const message = document.createElement('p');
    message.textContent = 'Your browser blocked ' + blocked.length + ' of the 3 pop-up windows. Allow pop-ups for this site to launch all 3 at once, or open the remaining window' + (blocked.length > 1 ? 's' : '') + ' here:';
    const actions = document.createElement('div');
    actions.className = 'launch-actions';
    for (const surface of blocked) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'button button-secondary';
      btn.textContent = 'Open ' + surface.label + ' ↗';
      btn.addEventListener('click', () => {
        if (openSurfaceWindow(surface, rects[surface.id])) {
          btn.remove();
          if (!actions.childElementCount) launchStatus.hidden = true;
        }
      });
      actions.append(btn);
    }
    launchStatus.append(message, actions);
  }
});

if (remoteMode) {
  document.body.classList.add('wipe-mode');
  brief.hidden = screenBoard.hidden = projection.hidden = true;
  import('./wipe-remote.js').then(({ startRemote }) => startRemote(surfaces));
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
window.addEventListener('keydown', (e) => {
  if ((e.key === 'f' || e.key === 'F') && document.body.classList.contains('projection-mode')) {
    toggleFullscreen();
  }
});
document.addEventListener('fullscreenchange', () => { renderStatus.hidden = true; });
if (!remoteMode) updateMode();
