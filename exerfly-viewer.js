/*!
 * Exerfly 3D Viewer
 * Self-hosted product viewer built on three.js. No third-party services.
 *
 * Usage (Webflow Code Embed):
 *   <div class="exf-viewer" data-src="https://.../model.glb"></div>
 *
 * Optional data attributes:
 *   data-src         GLB/GLTF url (required)
 *   data-bg          background colour, default #f5f5f5; "transparent" shows the page behind
 *   data-scrollzoom  "true" lets the plain scroll wheel zoom; by default the wheel scrolls the page
 *                    and pinch or Ctrl/Cmd + scroll zooms
 *   data-autorotate  "false" to disable the slow idle spin
 *   data-angle       starting view "azimuth,elevation" in degrees, default "-35,18"
 *   data-zoom        starting distance multiplier, default 1 (lower = closer)
 *   data-label       accessible label, e.g. "Exerfly Ultimate 3D model"
 *   data-dims        "false" hides the dimensions button
 *   data-units       dimension units: "both" (default), "in" or "mm"
 *   data-size-mm     official W,D,H in mm, e.g. "326,119,304". Overrides the measured size; the lines are
 *                    drawn to these lengths, fitted to the frame (the flywheel is left out)
 *   data-size-in     official W,D,H in inches as printed, e.g. "13,5,12"
 *   data-weight      shown with the dimensions, e.g. "17 lbs (7.7 kg)"
 *   data-colors      frame colours the model can show, e.g. "black,gray,white". The viewer follows the page's
 *                    own .color-swatch[data-color] buttons: it starts on the active one and recolours on click
 *   data-color       starting colour when the page has no active swatch, default the first in data-colors
 *   data-swatches    "true" also shows colour dots inside the viewer (off by default)
 *   data-addon       optional accessory model shown with a button, e.g. the Powerbox under the Motorized RackFly
 *   data-addon-label button name, default "Powerbox" ("Show Powerbox" / "Hide Powerbox")
 *   data-addon-pos   accessory position "x,y,z" in metres, in the main model's own (GLB) coordinates
 *   data-addon-rot   accessory rotation in degrees: "ry" (turn) or "rx,ry" (tilt about X, then turn)
 *   data-addon-weight accessory weight shown with Specifications, e.g. "25 lbs (11.3 kg)"
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const DRACO_PATH = window.EXF_DRACO_PATH ||
  'https://cdn.jsdelivr.net/npm/three@0.183.2/examples/jsm/libs/draco/gltf/';

/* ---------- styles (injected once) ---------- */
const CSS = `
.exf-viewer{position:relative;width:100%;aspect-ratio:3/2;background:var(--exf-bg,#f5f5f5);overflow:hidden;
  font-family:Outfit,system-ui,sans-serif;user-select:none;-webkit-user-select:none;border-radius:inherit}
.exf-viewer canvas{display:block;width:100%!important;height:100%!important;outline:none;cursor:grab}
.exf-viewer canvas:active{cursor:grabbing}
.exf-viewer .exf-load{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:14px;transition:opacity .4s ease;pointer-events:none}
.exf-viewer .exf-load.done{opacity:0}
.exf-viewer .exf-bar{width:160px;height:2px;background:rgba(30,30,30,.12);overflow:hidden}
.exf-viewer .exf-bar i{display:block;height:100%;width:0;background:#1e1e1e;transition:width .2s ease}
.exf-viewer .exf-txt{font-size:12px;font-weight:300;letter-spacing:.12em;text-transform:uppercase;color:#1e1e1e}
.exf-viewer{container-type:inline-size}
.exf-viewer .exf-ui{position:absolute;right:12px;bottom:12px;display:flex;gap:8px;opacity:0;transition:opacity .4s ease}
.exf-viewer.ready .exf-ui{opacity:1}
.exf-viewer .exf-btn{width:36px;height:36px;border:1px solid rgba(30,30,30,.15);background:rgba(255,255,255,.9);
  display:grid;place-items:center;cursor:pointer;padding:0;color:#1e1e1e;transition:background .2s}
.exf-viewer .exf-btn:hover{background:#fff}
.exf-viewer .exf-btn svg{width:16px;height:16px}
.exf-viewer .exf-hint{position:absolute;left:50%;top:16px;transform:translateX(-50%);font-size:12px;font-weight:300;
  letter-spacing:.01em;color:#1e1e1e;background:rgba(255,255,255,.85);padding:6px 12px;opacity:0;transition:opacity .5s;
  pointer-events:none;white-space:nowrap}
.exf-viewer.ready .exf-hint{opacity:1}
.exf-viewer.touched .exf-hint{opacity:0}
.exf-viewer .exf-err{position:absolute;inset:0;display:grid;place-items:center;font-size:14px;font-weight:300;color:#1e1e1e}
.exf-viewer:fullscreen{aspect-ratio:auto}
.exf-viewer .exf-sw{position:absolute;left:12px;bottom:12px;display:flex;gap:8px;opacity:0;transition:opacity .4s ease}
.exf-viewer.ready .exf-sw{opacity:1}
.exf-viewer .exf-sw button{width:26px;height:26px;border-radius:50%;border:1px solid rgba(30,30,30,.25);padding:0;cursor:pointer;
  box-shadow:0 0 0 2px transparent;transition:box-shadow .2s}
.exf-viewer .exf-sw button.on{box-shadow:0 0 0 2px #fff,0 0 0 3.5px #1e1e1e}
.exf-viewer .exf-txtbtn{width:auto;white-space:nowrap;padding:0 14px;font:500 12px Outfit,system-ui,sans-serif;letter-spacing:.01em;color:#1e1e1e}
.exf-viewer .exf-btn.on{background:#1e1e1e;color:#fff;border-color:#1e1e1e}
.exf-viewer .exf-dims{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s}
.exf-viewer .exf-dims.on{opacity:1}
.exf-viewer .exf-dims svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.exf-viewer .exf-dims line{stroke:#1e1e1e;stroke-width:1.25}
.exf-viewer .exf-dims line.ext{stroke-width:1;stroke-dasharray:3 3;opacity:.6}
.exf-viewer .exf-dims circle{fill:#1e1e1e}
.exf-viewer .exf-dl{position:absolute;transform:translate(-50%,-50%);background:rgba(255,255,255,.62);border:1px solid rgba(30,30,30,.08);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#1e1e1e;font-size:11px;
  font-weight:400;letter-spacing:.04em;padding:4px 8px;white-space:nowrap;line-height:1}
.exf-viewer .exf-dl b{font-weight:600;margin-right:6px;opacity:.6}
.exf-viewer .exf-dl2{background:rgba(255,255,255,.42);color:#555}
.exf-viewer .exf-wt{position:absolute;left:12px;bottom:12px;background:rgba(255,255,255,.62);border:1px solid rgba(30,30,30,.08);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#1e1e1e;font-size:11px;line-height:1.6!important;
  letter-spacing:.04em;padding:8px 10px;line-height:1}
.exf-viewer .exf-wt b{font-weight:600;margin-right:6px;opacity:.6}
@container (max-width:560px){
  .exf-viewer .exf-ui{right:8px;bottom:8px;gap:6px}
  .exf-viewer .exf-btn{width:32px;height:32px}
  .exf-viewer .exf-txtbtn{width:auto;padding:0 10px;font-size:11px}
  .exf-viewer .exf-wt{top:8px;right:8px;left:auto;bottom:auto;padding:6px 8px;font-size:10px}
}
`;
function injectCSS() {
  if (document.getElementById('exf-viewer-css')) return;
  const s = document.createElement('style'); s.id = 'exf-viewer-css'; s.textContent = CSS;
  document.head.appendChild(s);
}

// frame powdercoat colours (match the swatches on exerflysport.com)
const FRAME_COLORS = { black: null, gray: '#383e42', grey: '#383e42', white: '#95938e' };
// per-colour lighting: light frames get less fill and a deeper shadow so they stand off a light page
const FRAME_LIGHT = { white: { env: 1.0, key: 1.25, shadow: 0.24 } };
const SWATCH_CSS = { black: '#0a0c10', gray: '#383e42', grey: '#383e42', white: '#f9f6ee' };


const ICONS = {
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
  spin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 17.4C4.5 16.6 2 15 2 13c0-2.8 4.5-5 10-5s10 2.2 10 5c0 2.4-3.3 4.4-7.8 4.9"/><path d="M16.6 15.5 14.2 17.9 16.6 20.3"/></svg>',
  dims: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="8" width="19" height="8" rx="1"/><path d="M6.5 8v3M10.5 8v4M14.5 8v3M18.5 8v4"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
};

/* ---------- shared loaders ---------- */
let dracoLoader;
function getLoader() {
  if (!dracoLoader) { dracoLoader = new DRACOLoader(); dracoLoader.setDecoderPath(DRACO_PATH);
    if (window.EXF_DRACO_JS) dracoLoader.setDecoderConfig({ type: 'js' }); }
  const l = new GLTFLoader(); l.setDRACOLoader(dracoLoader); return l;
}

/* ---------- viewer ---------- */
class ExfViewer {
  constructor(el) {
    this.el = el;
    this.src = el.dataset.src;
    this.bg = el.dataset.bg || '#f5f5f5';
    this.autoRotate = el.dataset.autorotate !== 'false';
    const [az, elv] = (el.dataset.angle || '-35,18').split(',').map(Number);
    this.startAz = THREE.MathUtils.degToRad(az); this.startEl = THREE.MathUtils.degToRad(elv);
    this.zoom = parseFloat(el.dataset.zoom || '1');
    this.visible = false; this.needsRender = true;
    el.style.setProperty('--exf-bg', this.bg);
    this.scrollZoom = el.dataset.scrollzoom === 'true';
    this.showDimsBtn = el.dataset.dims !== 'false';
    this.units = el.dataset.units || 'both';
    const nums = (v) => (v ? v.split(/[,x×]/).map((n) => parseFloat(n)) : null);
    this.specMM = nums(el.dataset.sizeMm);
    this.specIn = el.dataset.sizeIn ? el.dataset.sizeIn.split(/[,x×]/).map((n) => n.trim()) : null;
    // "17 lbs · 7.7 kg" → "17 lbs (7.7 kg)"
    this.addonSrc = el.dataset.addon || '';
    this.addonLabel = el.dataset.addonLabel || 'Powerbox';
    this.addonWeight = (el.dataset.addonWeight || '').replace(/^\s*(.+?)\s*[·|\/]\s*(.+?)\s*$/, '$1 ($2)');
    this.addonPos = (el.dataset.addonPos || '0,0,0').split(',').map(Number);
    // "ry" or "rx,ry" in degrees (tilt about X first, then turn about the vertical)
    const ar = (el.dataset.addonRot || '0').split(',').map((v) => THREE.MathUtils.degToRad(parseFloat(v)));
    this.addonRot = ar.length > 1 ? ar : [0, ar[0]];
    this.weight = (el.dataset.weight || '').replace(/^\s*(.+?)\s*[·|\/]\s*(.+?)\s*$/, '$1 ($2)');
    this.colors = el.dataset.colors ? el.dataset.colors.split(',').map((c) => c.trim().toLowerCase()).filter((c) => c in FRAME_COLORS) : [];
    const active = document.querySelector('.color-swatch.active[data-color]');
    this.color = ((active && active.dataset.color) || el.dataset.color || this.colors[0] || 'black').toLowerCase();
    el.exf = this;
    el.querySelectorAll(':scope > .exf-spot').forEach((n) => n.remove());   // old feature callouts, no longer used
    this.dimsOn = false;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', el.dataset.label || '3D product model. Drag to rotate, scroll or pinch to zoom.');
    this.buildDOM(); this.buildScene(); this.load();
  }

  hintText() {
    if (window.matchMedia && matchMedia('(pointer:coarse)').matches) return 'Drag to rotate · Pinch to zoom';
    if (this.scrollZoom) return 'Drag to rotate · Scroll to zoom';
    return 'Drag to rotate · ' + (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl') + ' + scroll to zoom';
  }

  buildDOM() {
    const el = this.el;
    el.insertAdjacentHTML('beforeend', `
      <div class="exf-load"><div class="exf-bar"><i></i></div><div class="exf-txt">Loading 3D model</div></div>
      <div class="exf-hint">${this.hintText()}</div>
      <div class="exf-dims"><svg></svg></div>
      ${this.colors.length > 1 && el.dataset.swatches === 'true' ? `<div class="exf-sw" role="group" aria-label="Frame colour">${this.colors.map((c) =>
        `<button type="button" data-c="${c}" aria-label="${c[0].toUpperCase() + c.slice(1)}" title="${c[0].toUpperCase() + c.slice(1)}" style="background:${SWATCH_CSS[c]}"></button>`).join('')}</div>` : ''}
      <div class="exf-ui">
        ${this.addonSrc ? `<button class="exf-btn exf-txtbtn" data-a="addon" aria-pressed="false">Show ${this.addonLabel}</button>` : ''}
        ${this.showDimsBtn ? `<button class="exf-btn exf-txtbtn" data-a="dims" aria-pressed="false">Specs</button>` : ''}
        <button class="exf-btn" data-a="spin" aria-label="Toggle auto-rotate" title="Auto-rotate">${ICONS.spin}</button>
        <button class="exf-btn" data-a="reset" aria-label="Reset view" title="Reset view">${ICONS.reset}</button>
      </div>`);
    this.loadEl = el.querySelector('.exf-load');
    this.barEl = el.querySelector('.exf-bar i');
    this.dimsEl = el.querySelector('.exf-dims');
    this.dimsSvg = this.dimsEl.querySelector('svg');
    const sw = el.querySelector('.exf-sw');
    if (sw) sw.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.setColor(b.dataset.c); });
    if (this.colors.length) {
      // follow the product page's own colour swatches
      document.addEventListener('click', (e) => {
        const b = e.target.closest('.color-swatch[data-color]');
        if (b && b.closest('.exf-viewer') !== el && this.colors.includes(b.dataset.color.toLowerCase())) this.setColor(b.dataset.color);
      });
    }
    el.querySelector('.exf-ui').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'reset') this.resetView(true);
      if (b.dataset.a === 'dims') this.toggleDims(b);
      if (b.dataset.a === 'addon') this.toggleAddon(b);
      if (b.dataset.a === 'spin') { this.controls.autoRotate = !this.controls.autoRotate; this.needsRender = true; }
      if (b.dataset.a === 'full') {
        if (document.fullscreenElement) document.exitFullscreen();
        else el.requestFullscreen?.() || el.webkitRequestFullscreen?.();
      }
    });
  }

  buildScene() {
    const transparent = this.bg === 'transparent';
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparent, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    if (transparent) r.setClearColor(0x000000, 0); else r.setClearColor(this.bg);
    this.el.prepend(r.domElement);
    if (!this.scrollZoom) {
      r.domElement.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey) return;          // pinch-zoom and Ctrl/Cmd + scroll still zoom
        e.stopImmediatePropagation();                // plain wheel scrolls the page
      }, { capture: true });
    }

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 1.0;

    this.key = new THREE.DirectionalLight(0xffffff, 1.25);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 6; this.key.shadow.bias = -0.0005; this.key.shadow.normalBias = 0.02;
    this.scene.add(this.key, this.key.target);

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, {
      enableDamping: true, dampingFactor: 0.08, enablePan: false,
      autoRotate: this.autoRotate, autoRotateSpeed: 0.6,
      maxPolarAngle: THREE.MathUtils.degToRad(88), rotateSpeed: 0.8, zoomSpeed: 0.8,
    });
    this.controls.addEventListener('change', () => { this.needsRender = true; });
    this.controls.addEventListener('start', () => { this.el.classList.add('touched'); this.controls.autoRotate = false; });

    new ResizeObserver(() => this.resize()).observe(this.el);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.needsRender = true; })
      .observe(this.el);
    this.resize();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  load() {
    const onLoad = (gltf) => {
      const model = gltf.scene;
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m.map) m.map.anisotropy = this.renderer.capabilities.getMaxAnisotropy(); });
        }
      });
      // centre on the floor
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(centre.x, box.min.y, centre.z));
      this.scene.add(model); this.model = model;
      this.size = size; this.radius = size.length() / 2;
      this.buildDims(model);
      this.frameMats = [];
      model.traverse((o) => {
        if (!o.isMesh) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
          if (/powdercoat/i.test(m.name || '') && !/flywheel/i.test(m.name) && !this.frameMats.includes(m)) {
            m.userData.baseColor = m.color.clone(); this.frameMats.push(m);
          }
        });
      });
      this.setColor(this.color);

      // ground shadow
      const g = new THREE.Mesh(new THREE.PlaneGeometry(this.radius * 8, this.radius * 8),
        new THREE.ShadowMaterial({ opacity: 0.18 }));
      g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g); this.ground = g;
      // soft grey floor pool, faded in for light frames so they stand off a light page
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const cx = cv.getContext('2d'), gr = cx.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(cv);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.0005; pool.scale.set(size.x * 2.2, size.z * 2.6, 1);
      this.scene.add(pool); this.pool = pool;

      const R = this.radius;
      this.key.position.set(R * 1.2, R * 3, R * 1.6);
      this.key.target.position.set(0, size.y / 2, 0);
      const sc = this.key.shadow.camera;
      sc.left = sc.bottom = -R * 1.6; sc.right = sc.top = R * 1.6; sc.near = 0.01; sc.far = R * 10;
      sc.updateProjectionMatrix();

      this.controls.target.set(0, size.y * 0.45, 0);
      this.controls.minDistance = R * 0.9;
      this.controls.maxDistance = R * 8;
      this.camera.near = R / 100; this.camera.far = R * 50; this.camera.updateProjectionMatrix();
      this.resetView(false);

      this.loadEl.classList.add('done');
      this.el.classList.add('ready');
      this.needsRender = true;
      this.el.dispatchEvent(new CustomEvent('exf:loaded', { bubbles: true }));
    };
    const onProgress = (p) => {
      if (p.total) this.barEl.style.width = `${Math.round((p.loaded / p.total) * 100)}%`;
    };
    const onError = (err) => {
      console.error('[exf-viewer]', err);
      this.loadEl.remove();
      this.el.insertAdjacentHTML('beforeend', '<div class="exf-err">3D model could not be loaded.</div>');
    };
    // "#name" loads a model already in memory: window.EXF_MODELS = { name: ArrayBuffer }
    if (this.src && this.src.startsWith('#')) {
      const buf = (window.EXF_MODELS || {})[this.src.slice(1)];
      if (!buf) return onError(new Error('No in-memory model ' + this.src));
      this.barEl.style.width = '100%';
      getLoader().parse(buf, '', onLoad, onError);
    } else {
      getLoader().load(this.src, onLoad, onProgress, onError);
    }
  }

  /* ---------- optional accessory (e.g. Powerbox) ---------- */
  isAddon(o) { for (let p = o; p; p = p.parent) if (p === this.addon) return true; return false; }

  toggleAddon(btn) {
    if (this.addonBusy || !this.model) return;
    const on = !this.addonOn;
    const apply = () => {
      this.addonOn = on;
      if (on) this.model.add(this.addon); else this.model.remove(this.addon);
      btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on));
      btn.textContent = `${on ? 'Hide' : 'Show'} ${this.addonLabel}`;
      this.controls.autoRotate = false; this.el.classList.add('touched');
      this.layout(true);
    };
    if (this.addon) return apply();
    this.addonBusy = true; btn.textContent = 'Loading…';
    const done = (gltf) => {
      const a = gltf.scene;
      a.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      a.position.set(...this.addonPos); a.rotation.order = 'YXZ'; a.rotation.set(this.addonRot[0], this.addonRot[1], 0);
      this.addon = a; this.addonBusy = false; apply();
    };
    const fail = (e) => { console.error('[exf-viewer]', e); this.addonBusy = false; btn.textContent = `Show ${this.addonLabel}`; };
    if (this.addonSrc.startsWith('#')) {
      const buf = (window.EXF_MODELS || {})[this.addonSrc.slice(1)];
      if (!buf) return fail(new Error('No in-memory model ' + this.addonSrc));
      getLoader().parse(buf, '', done, fail);
    } else getLoader().load(this.addonSrc, done, undefined, fail);
  }

  // re-seat everything on the floor and refit lights, shadow and camera (after the accessory is added or removed)
  layout(animate) {
    const m = this.model;
    let box = new THREE.Box3().setFromObject(m);
    m.position.y -= box.min.y;
    box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    this.size = size; this.radius = size.length() / 2;
    const R = this.radius;
    this.key.position.set(c.x + R * 1.2, R * 3, c.z + R * 1.6); this.key.target.position.set(c.x, size.y / 2, c.z);
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -R * 1.6; sc.right = sc.top = R * 1.6; sc.far = R * 10; sc.updateProjectionMatrix();
    this.controls.minDistance = R * 0.9; this.controls.maxDistance = R * 8;
    this.camera.near = R / 100; this.camera.far = R * 50; this.camera.updateProjectionMatrix();
    const oldT = this.controls.target.clone(), dir = this.camera.position.clone().sub(oldT).normalize();
    this.controls.target.set(c.x, size.y * 0.5, c.z);
    this.buildDims(m);
    const to = this.controls.target.clone().add(dir.multiplyScalar(this.fitDistance() * (this.dimsOn ? 1.4 : 1) * (this.addonOn ? 1.38 : 1)));
    if (animate) this.flyTo(to); else { this.camera.position.copy(to); this.controls.update(); }
    this.needsRender = true;
  }

  setColor(name) {
    name = (name || '').toLowerCase();
    if (!(name in FRAME_COLORS)) return;
    this.color = name;
    this.el.querySelectorAll('.exf-sw button').forEach((b) => b.classList.toggle('on', b.dataset.c === name));
    if (!this.frameMats) return;
    this.frameMats.forEach((m) => {
      if (FRAME_COLORS[name]) m.color.setStyle(FRAME_COLORS[name]); else m.color.copy(m.userData.baseColor);
    });
    const L = FRAME_LIGHT[name] || { env: 1.0, key: 1.25, shadow: 0.18 };
    this.key.intensity = L.key;
    this.scene.environmentIntensity = L.env;
    if (this.ground) this.ground.material.opacity = L.shadow;
    if (this.pool) this.pool.material.opacity = L.pool || 0;
    this.needsRender = true;
  }

  /* ---------- dimensions overlay ---------- */
  fmt(m, inchText, mmText) {
    const mm = mmText ? Number(mmText).toLocaleString() : Math.round(m * 1000).toLocaleString(), inch = inchText ? inchText.replace(/["”]/g, '') : (m / 0.0254).toFixed(1);
    if (this.units === 'mm') return `${mm} mm`;
    if (this.units === 'in') return `${inch}"`;
    return `${inch}" (${mm} mm)`;
  }

  // slide a window of length L along one axis and keep the spot that holds the most frame vertices
  fitWindow(vals, L, lo, hi) {
    if (L >= hi - lo || !vals.length) return [(lo + hi - L) / 2, (lo + hi + L) / 2];
    let best = -1, at = lo, j = 0;
    for (let i = 0; i < vals.length && vals[i] <= hi - L; i++) {   // windows that start on a vertex
      while (j < vals.length && vals[j] <= vals[i] + L) j++;
      if (j - i > best) { best = j - i; at = Math.max(vals[i], lo); }
    }
    let k = vals.length; while (k > 0 && vals[k - 1] >= hi - L) k--;  // window flush with the far end
    if (vals.length - k > best) at = hi - L;
    return [at, at + L];
  }

  buildDims(model) {
    // measure the unit itself: loose accessories (power cord, its connector) are left out
    const EXCL = /cord|connector|coupling|clamp|boot/i;
    const box = new THREE.Box3(); model.updateMatrixWorld(true);
    model.traverse((o) => { if (o.isMesh && !this.isAddon(o) && !EXCL.test(`${o.name} ${o.parent ? o.parent.name : ''}`)) box.expandByObject(o); });
    if (box.isEmpty()) box.setFromObject(model);
    const s = box.getSize(new THREE.Vector3());
    // frame box: x/z extents, y from the floor
    this.fb = { x: [box.min.x, box.max.x], z: [box.min.z, box.max.z], h: box.max.y - box.min.y, y0: box.min.y };
    let vals = [s.x, s.z, s.y], inch = [null, null, null], mmt = [null, null, null];
    let keys = s.x >= s.z ? ['W', 'D', 'H'] : ['D', 'W', 'H'];
    if (this.specMM && this.specMM.length === 3) {
      const [W, D, H] = this.specMM.map((v) => v / 1000);
      const xLong = s.x >= s.z;
      // the longer of W/D goes on the longer footprint axis
      const wIsLong = W >= D;
      const onX = xLong === wIsLong ? 0 : 1;            // index of the spec value laid on x
      const sx = onX === 0 ? W : D, sz = onX === 0 ? D : W;
      keys = onX === 0 ? ['W', 'D', 'H'] : ['D', 'W', 'H'];
      const si = this.specIn || [];
      inch = onX === 0 ? [si[0], si[1], si[2]] : [si[1], si[0], si[2]];
      const sm = this.specMM;
      mmt = onX === 0 ? [sm[0], sm[1], sm[2]] : [sm[1], sm[0], sm[2]];
      // frame vertices, without the flywheel and its end cap
      const xs = [], zs = [], v = new THREE.Vector3(), fly = new THREE.Box3();
      model.updateMatrixWorld(true);
      model.traverse((o) => {
        if (!o.isMesh || this.isAddon(o)) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some((m) => /flywheel|end ?cap/i.test(m.name || ''))) { fly.expandByObject(o); return; }
        const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 20000));
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); xs.push(v.x); zs.push(v.z);
        }
      });
      xs.sort((a, b) => a - b); zs.sort((a, b) => a - b);
      // the flywheel sits on the front or side: measure from the opposite face (the back of the frame)
      const fit = (vals, L, lo, hi, f0, f1) => {
        if (vals.length) { lo = vals[0]; hi = vals[vals.length - 1]; }
        if (L >= hi - lo) return [(lo + hi - L) / 2, (lo + hi + L) / 2];
        if (!fly.isEmpty()) {
          const c = (f0 + f1) / 2, q = (hi - lo) * 0.25;
          if (c > hi - q) return [lo, lo + L];
          if (c < lo + q) return [hi - L, hi];
        }
        return this.fitWindow(vals, L, lo, hi);
      };
      this.fb = { x: fit(xs, sx, box.min.x, box.max.x, fly.min.x, fly.max.x),
                  z: fit(zs, sz, box.min.z, box.max.z, fly.min.z, fly.max.z), h: H, y0: box.min.y };
      vals = [sx, sz, H];
    }
    this.dimsEl.querySelectorAll('.exf-dl,.exf-wt').forEach((n) => n.remove());
    this.dimLabels = keys.map((k, i) => {
      const d = document.createElement('div'); d.className = 'exf-dl';
      d.innerHTML = `<b>${k}</b>${this.fmt(vals[i], inch[i], mmt[i])}`;
      this.dimsEl.appendChild(d); return d;
    });
    const wl = [];
    if (this.weight) wl.push(`<b>Weight</b>${this.weight}`);
    // accessory (e.g. Powerbox) shown: its own dimension lines, measured without its cord
    this.addonFb = null;
    if (this.addonOn && this.addon) {
      const EXC = /cord|connector|coupling|clamp|boot/i, ab = new THREE.Box3();
      this.addon.traverse((o) => { if (o.isMesh && !EXC.test(`${o.name} ${o.parent ? o.parent.name : ''}`)) ab.expandByObject(o); });
      if (!ab.isEmpty()) {
        const as = ab.getSize(new THREE.Vector3());
        this.addonFb = { x: [ab.min.x, ab.max.x], z: [ab.min.z, ab.max.z], h: as.y, y0: ab.min.y };
        this.addonLabels = [as.x, as.z, as.y].map((v) => {
          const d = document.createElement('div'); d.className = 'exf-dl exf-dl2';
          d.innerHTML = this.fmt(v); this.dimsEl.appendChild(d); return d;
        });
        if (this.addonWeight) wl.push(`<b>${this.addonLabel}</b>${this.addonWeight}`);
      }
    }
    if (wl.length) this.dimsEl.insertAdjacentHTML('beforeend', `<div class="exf-wt">${wl.join('<br>')}</div>`);
  }

  toggleDims(btn) {
    this.dimsOn = !this.dimsOn;
    this.dimsEl.classList.toggle('on', this.dimsOn);
    this.el.classList.toggle('dims-on', this.dimsOn);
    if (btn) { btn.classList.toggle('on', this.dimsOn); btn.setAttribute('aria-pressed', this.dimsOn); }
    if (this.dimsOn) {
      this.controls.autoRotate = false; this.el.classList.add('touched');
      // pull back so the dimension lines fit in frame
      const t = this.controls.target, dir = this.camera.position.clone().sub(t);
      const want = this.fitDistance() * 1.4;
      if (dir.length() < want) this.flyTo(t.clone().add(dir.setLength(want)));
      this.updateDims();
    }
    this.needsRender = true;
  }

  updateDims() {
    if (!this.dimsOn || !this.size) return;
    let svg = this.dimSet(this.fb, this.dimLabels, this.radius * 0.08);
    if (this.addonFb) svg += this.dimSet(this.addonFb, this.addonLabels, this.radius * 0.11);
    this.dimsSvg.innerHTML = svg;
  }

  // one set of W / D / H lines around a box {x:[x0,x1], z:[z0,z1], y0, h}; labels are positioned in place
  dimSet(fb, labels, off) {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const [x0, x1] = fb.x, [z0, z1] = fb.z, y0 = fb.y0 || 0, H = y0 + fb.h;
    const cam = this.camera.position;
    const sx = cam.x >= (x0 + x1) / 2 ? 1 : -1, sz = cam.z >= (z0 + z1) / 2 ? 1 : -1;   // sides facing the camera
    const xn = sx > 0 ? x1 : x0, xf = sx > 0 ? x0 : x1, zn = sz > 0 ? z1 : z0;
    const v = new THREE.Vector3();
    const P = (x, y, z) => { v.set(x, y, z).project(this.camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    const dims = [
      { a: [x0, y0, zn + sz * off], b: [x1, y0, zn + sz * off], ea: [x0, y0, zn], eb: [x1, y0, zn] },     // along the front edge
      { a: [xn + sx * off, y0, z0], b: [xn + sx * off, y0, z1], ea: [xn, y0, z0], eb: [xn, y0, z1] },     // along the side edge
      { a: [xf - sx * off, y0, zn], b: [xf - sx * off, H, zn], ea: [xf, y0, zn], eb: [xf, H, zn] },        // up the far front corner
    ];
    let svg = '';
    dims.forEach((d, i) => {
      const a = P(...d.a), b = P(...d.b), ea = P(...d.ea), eb = P(...d.eb);
      svg += `<line class="ext" x1="${ea[0]}" y1="${ea[1]}" x2="${a[0]}" y2="${a[1]}"/>`
           + `<line class="ext" x1="${eb[0]}" y1="${eb[1]}" x2="${b[0]}" y2="${b[1]}"/>`
           + `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`
           + `<circle cx="${a[0]}" cy="${a[1]}" r="2.5"/><circle cx="${b[0]}" cy="${b[1]}" r="2.5"/>`;
      const lb = labels[i].style;
      lb.left = `${(a[0] + b[0]) / 2}px`; lb.top = `${(a[1] + b[1]) / 2}px`;
    });
    return svg;
  }

  fitDistance() {
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const fitH = this.radius / Math.sin(fov / 2);
    const fitW = fitH / Math.min(this.camera.aspect, 1);
    return Math.max(fitH, fitW) * 0.82 * this.zoom;
  }

  resetView(animate) {
    if (!this.radius) return;
    const d = this.fitDistance() * (this.dimsOn ? 1.4 : 1) * (this.addonOn ? 1.38 : 1), t = this.controls.target;
    const to = new THREE.Vector3(
      t.x + d * Math.cos(this.startEl) * Math.sin(this.startAz),
      t.y + d * Math.sin(this.startEl),
      t.z + d * Math.cos(this.startEl) * Math.cos(this.startAz));
    if (!animate) { this.camera.position.copy(to); this.controls.update(); this.needsRender = true; return; }
    this.flyTo(to);
  }

  flyTo(to) {
    const from = this.camera.position.clone(), t0 = performance.now();
    this.anim = (now) => {
      const k = Math.min((now - t0) / 700, 1), e = 1 - Math.pow(1 - k, 3);
      this.camera.position.lerpVectors(from, to, e);
      if (k === 1) this.anim = null;
      this.needsRender = true;
    };
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.needsRender = true;
  }

  tick() {
    if (!this.visible) return;
    if (this.anim) this.anim(performance.now());
    const moved = this.controls.update();
    if (moved || this.needsRender || this.controls.autoRotate) {
      this.renderer.render(this.scene, this.camera);
      this.updateDims();
      this.needsRender = false;
    }
  }
}

/* ---------- boot: lazy-load each viewer as it nears the viewport ---------- */
function boot() {
  injectCSS();
  const els = document.querySelectorAll('.exf-viewer:not([data-exf-init])');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      try { new ExfViewer(e.target); } catch (err) { console.error('[exf-viewer]', err); }
    });
  }, { rootMargin: '300px' });
  els.forEach((el) => { el.dataset.exfInit = '1'; io.observe(el); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.ExfViewer = { boot };
