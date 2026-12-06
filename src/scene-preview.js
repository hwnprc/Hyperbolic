import { createRoofBand, roofStyles } from './roof-band.js';
import { windowScenes } from './window-sequence.js';

const SIZE = 1280;
const ROOF_W = 1600;
const ROOF_H = Math.round(ROOF_W * 1560 / 3840);
const FLAT_ROOF_SCENES = new Set(['10-train-window']);

function releaseIframe(entry) {
  if (!entry?.iframe) return;
  try {
    const c = entry.iframe.contentDocument?.querySelector('#c');
    c?.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {}
  try { entry.iframe.src = 'about:blank'; } catch {}
  entry.iframe.remove();
}

export function startScenePreview() {
  const params = new URLSearchParams(location.search);
  const initialSceneParam = params.get('scene') || '';
  let sceneIndex = Math.max(0, windowScenes.findIndex(([id]) => id === initialSceneParam || id.startsWith(initialSceneParam)));
  if (!initialSceneParam) sceneIndex = 0;
  let roofStyle = Math.min(6, Math.max(1, Math.round(Number(params.get('roofstyle')) || 1)));

  const root = document.createElement('main');
  root.className = 'scene-preview';
  root.innerHTML = `
    <div class="preview-header">
      <div>
        <p class="eyebrow">SCENE CHECKER · CIRCLE &amp; ROOF</p>
        <h1 class="preview-title">Scene preview</h1>
      </div>
      <div class="preview-controls">
        <div class="preview-picker">
          <button type="button" class="button button-secondary preview-step" data-dir="-1" aria-label="Previous scene">←</button>
          <label class="preview-select-wrap">
            <span class="sr-only">Select scene</span>
            <select id="preview-scene" class="preview-select"></select>
          </label>
          <button type="button" class="button button-secondary preview-step" data-dir="1" aria-label="Next scene">→</button>
        </div>
        <label class="preview-select-wrap">
          <span class="sr-only">Roof style</span>
          <select id="preview-roof-style" class="preview-select preview-select-compact"></select>
        </label>
        <a id="preview-open-circle" class="button button-secondary" target="_blank" rel="noopener">Circle ↗</a>
        <a id="preview-open-roof" class="button button-primary" target="_blank" rel="noopener">Roof ↗</a>
      </div>
    </div>

    <div class="preview-grid">
      <article class="preview-card preview-card-circle">
        <div class="preview-well">
          <div class="feed" data-shape="circle" style="--aspect: 1920 / 1904">
            <canvas id="preview-circle-canvas" class="window-film" width="${SIZE}" height="${SIZE}"></canvas>
          </div>
        </div>
        <div class="screen-caption">
          <div>
            <h2>Circle version</h2>
            <p id="preview-circle-meta">1920 × 1904 · rub to test wiping</p>
          </div>
          <span id="preview-circle-status" class="preview-badge">Loading…</span>
        </div>
      </article>

      <article class="preview-card preview-card-roof">
        <div class="preview-well">
          <div class="feed" data-shape="rectangle" style="--aspect: 3840 / 1560">
            <canvas id="preview-roof-canvas" class="roof-film" width="${ROOF_W}" height="${ROOF_H}"></canvas>
          </div>
        </div>
        <div class="screen-caption">
          <div>
            <h2>Roof version</h2>
            <p id="preview-roof-meta">3840 × 1560 · fog-free dome projection</p>
          </div>
          <span id="preview-roof-status" class="preview-badge">Loading…</span>
        </div>
      </article>
    </div>
  `;

  document.querySelector('.shell').append(root);

  const sceneSelect = root.querySelector('#preview-scene');
  const styleSelect = root.querySelector('#preview-roof-style');
  const openCircleLink = root.querySelector('#preview-open-circle');
  const openRoofLink = root.querySelector('#preview-open-roof');
  const circleCanvas = root.querySelector('#preview-circle-canvas');
  const roofCanvas = root.querySelector('#preview-roof-canvas');
  const circleStatus = root.querySelector('#preview-circle-status');
  const roofStatus = root.querySelector('#preview-roof-status');
  const roofMeta = root.querySelector('#preview-roof-meta');

  windowScenes.forEach(([id, label], idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = `${String(idx + 1).padStart(2, '0')} · ${label}`;
    sceneSelect.append(opt);
  });
  sceneSelect.value = String(sceneIndex);

  roofStyles.forEach((label, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx + 1);
    opt.textContent = `Roof ${idx + 1} · ${label}`;
    styleSelect.append(opt);
  });
  styleSelect.value = String(roofStyle);

  const circleCtx = circleCanvas.getContext('2d');
  const fogLayer = document.createElement('canvas');
  fogLayer.width = fogLayer.height = SIZE;
  const fogCtx = fogLayer.getContext('2d');

  const roofComposite = document.createElement('canvas');
  roofComposite.width = roofComposite.height = SIZE;
  const roofCompositeCtx = roofComposite.getContext('2d');
  const band = createRoofBand(roofCanvas, roofStyle);

  let circleEntry = null;
  let roofEntry = null;
  let rafId = 0;
  let lastFrameAt = 0;

  function loadIframe(sceneId, isRoof) {
    const iframe = document.createElement('iframe');
    iframe.className = 'variant-source' + (isRoof ? ' variant-roof' : '');
    iframe.tabIndex = -1;
    iframe.setAttribute('aria-hidden', 'true');
    const entry = { iframe, sceneId, ready: false };
    iframe.onload = () => {
      entry.ready = Boolean(iframe.contentWindow?.stepVariant && iframe.contentDocument?.querySelector('#c'));
      if (isRoof && entry === roofEntry) {
        roofStatus.textContent = entry.ready ? (FLAT_ROOF_SCENES.has(sceneId) ? 'Flat roof view' : roofStyles[roofStyle - 1]) : 'Error';
      }
      if (!isRoof && entry === circleEntry) {
        circleStatus.textContent = entry.ready ? 'Live' : 'Error';
      }
    };
    const extra = isRoof ? '&nodrops&roofview&fallscale=0.45' : '';
    const screen = isRoof ? 'preview-roof' : 'preview-circle';
    iframe.src = `/variants/${sceneId}.html?screen=${screen}&embedded${extra}`;
    document.body.append(iframe);
    return entry;
  }

  function syncUrlAndLinks() {
    const [id] = windowScenes[sceneIndex];
    const nextUrl = `?view=preview&scene=${encodeURIComponent(id)}&roofstyle=${roofStyle}`;
    history.replaceState(null, '', location.pathname + nextUrl);
    openCircleLink.href = `?screen=plaza&scene=${encodeURIComponent(id)}`;
    openRoofLink.href = `?screen=roof&scene=${encodeURIComponent(id)}&roofstyle=${roofStyle}`;
    roofMeta.textContent = FLAT_ROOF_SCENES.has(id)
      ? '3840 × 1560 · flat top-down roof view (fog-free)'
      : `3840 × 1560 · ${roofStyles[roofStyle - 1]} dome projection (fog-free)`;
  }

  function selectScene(index) {
    sceneIndex = ((index % windowScenes.length) + windowScenes.length) % windowScenes.length;
    sceneSelect.value = String(sceneIndex);
    const [id] = windowScenes[sceneIndex];
    releaseIframe(circleEntry);
    releaseIframe(roofEntry);
    circleStatus.textContent = 'Loading…';
    roofStatus.textContent = 'Loading…';
    circleCtx.fillStyle = '#000';
    circleCtx.fillRect(0, 0, SIZE, SIZE);
    syncUrlAndLinks();
    circleEntry = loadIframe(id, false);
    roofEntry = loadIframe(id, true);
  }

  function drawCircle() {
    if (!circleEntry?.ready) return;
    const win = circleEntry.iframe.contentWindow;
    win.stepVariant();
    const src = circleEntry.iframe.contentDocument.querySelector('#c');
    circleCtx.fillStyle = '#000';
    circleCtx.fillRect(0, 0, SIZE, SIZE);
    circleCtx.drawImage(src, 0, 0, SIZE, SIZE);
    const glass = win.variantGlass;
    if (glass?.behind?.width) circleCtx.drawImage(glass.behind, 0, 0, SIZE, SIZE);
    if (glass && !glass.fog.classList.contains('off')) {
      fogCtx.clearRect(0, 0, SIZE, SIZE);
      fogCtx.filter = 'blur(8px) brightness(1.07) saturate(.7)';
      fogCtx.drawImage(src, 0, 0, SIZE, SIZE);
      fogCtx.filter = 'none';
      fogCtx.fillStyle = 'rgba(166,186,200,.27)';
      fogCtx.fillRect(0, 0, SIZE, SIZE);
      fogCtx.globalCompositeOperation = 'destination-in';
      fogCtx.drawImage(glass.mask, 0, 0, SIZE, SIZE);
      fogCtx.globalCompositeOperation = 'source-over';
      circleCtx.drawImage(fogLayer, 0, 0);
    }
    if (glass?.overlay?.width) circleCtx.drawImage(glass.overlay, 0, 0, SIZE, SIZE);
  }

  function drawRoof() {
    if (!roofEntry?.ready || !band) return;
    const win = roofEntry.iframe.contentWindow;
    win.stepVariant();
    const src = roofEntry.iframe.contentDocument.querySelector('#c');
    roofCompositeCtx.fillStyle = '#000';
    roofCompositeCtx.fillRect(0, 0, SIZE, SIZE);
    roofCompositeCtx.drawImage(src, 0, 0, SIZE, SIZE);
    const glass = win.variantGlass;
    if (glass?.behind?.width) roofCompositeCtx.drawImage(glass.behind, 0, 0, SIZE, SIZE);
    if (glass?.overlay?.width) roofCompositeCtx.drawImage(glass.overlay, 0, 0, SIZE, SIZE);
    band.draw(roofComposite, FLAT_ROOF_SCENES.has(roofEntry.sceneId));
  }

  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (document.hidden || ts - lastFrameAt < 30) return;
    lastFrameAt = ts;
    drawCircle();
    drawRoof();
  }

  // Interactive wipe testing right on the circle preview
  let wiping = false;
  function sendWipe(event) {
    if (!circleEntry?.ready) return;
    const rect = circleCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const list = event.getCoalescedEvents?.() ?? [event];
    const points = [];
    for (const e of list) {
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) points.push([+x.toFixed(4), +y.toFixed(4)]);
    }
    if (points.length) {
      circleEntry.iframe.contentWindow.wipeVariant?.({ type: 'wipe', screen: 'preview-circle', points, radius: 0.08 });
    }
  }
  circleCanvas.addEventListener('pointerdown', (e) => {
    circleCanvas.setPointerCapture(e.pointerId);
    wiping = true;
    sendWipe(e);
  });
  circleCanvas.addEventListener('pointermove', (e) => { if (wiping) sendWipe(e); });
  const endWipe = (e) => {
    wiping = false;
    if (circleCanvas.hasPointerCapture(e.pointerId)) circleCanvas.releasePointerCapture(e.pointerId);
  };
  circleCanvas.addEventListener('pointerup', endWipe);
  circleCanvas.addEventListener('pointercancel', endWipe);

  sceneSelect.addEventListener('change', () => selectScene(Number(sceneSelect.value)));
  styleSelect.addEventListener('change', () => {
    roofStyle = Number(styleSelect.value);
    if (band) band.style = roofStyle;
    syncUrlAndLinks();
    if (roofEntry?.ready && !FLAT_ROOF_SCENES.has(roofEntry.sceneId)) {
      roofStatus.textContent = roofStyles[roofStyle - 1];
    }
  });
  for (const btn of root.querySelectorAll('.preview-step')) {
    btn.addEventListener('click', () => selectScene(sceneIndex + Number(btn.dataset.dir)));
  }
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') selectScene(sceneIndex - 1);
    if (e.key === 'ArrowRight') selectScene(sceneIndex + 1);
  });
  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(rafId);
    releaseIframe(circleEntry);
    releaseIframe(roofEntry);
  });

  selectScene(sceneIndex);
  rafId = requestAnimationFrame(tick);
}
