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
.exf-viewer .exf-ui{position:absolute;right:12px;bottom:12px;display:flex;gap:8px;opacity:0;transition:opacity .4s ease}
.exf-viewer.ready .exf-ui{opacity:1}
.exf-viewer .exf-btn{width:36px;height:36px;border:1px solid rgba(30,30,30,.15);background:rgba(255,255,255,.9);
  display:grid;place-items:center;cursor:pointer;padding:0;color:#1e1e1e;transition:background .2s}
.exf-viewer .exf-btn:hover{background:#fff}
.exf-viewer .exf-btn svg{width:16px;height:16px}
.exf-viewer .exf-hint{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);font-size:12px;font-weight:300;
  letter-spacing:.08em;color:#1e1e1e;background:rgba(255,255,255,.85);padding:6px 12px;opacity:0;transition:opacity .5s;
  pointer-events:none;white-space:nowrap}
.exf-viewer.ready .exf-hint{opacity:1}
.exf-viewer.touched .exf-hint{opacity:0}
.exf-viewer .exf-err{position:absolute;inset:0;display:grid;place-items:center;font-size:14px;font-weight:300;color:#1e1e1e}
.exf-viewer:fullscreen{aspect-ratio:auto}
`;
function injectCSS() {
  if (document.getElementById('exf-viewer-css')) return;
  const s = document.createElement('style'); s.id = 'exf-viewer-css'; s.textContent = CSS;
  document.head.appendChild(s);
}

const ICONS = {
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
  spin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>',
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
      <div class="exf-ui">
        <button class="exf-btn" data-a="spin" aria-label="Toggle auto-rotate" title="Auto-rotate">${ICONS.spin}</button>
        <button class="exf-btn" data-a="reset" aria-label="Reset view" title="Reset view">${ICONS.reset}</button>
        <button class="exf-btn" data-a="full" aria-label="Fullscreen" title="Fullscreen">${ICONS.full}</button>
      </div>`);
    this.loadEl = el.querySelector('.exf-load');
    this.barEl = el.querySelector('.exf-bar i');
    el.querySelector('.exf-ui').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'reset') this.resetView(true);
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
      this.scene.add(model);
      this.size = size; this.radius = size.length() / 2;

      // ground shadow
      const g = new THREE.Mesh(new THREE.PlaneGeometry(this.radius * 8, this.radius * 8),
        new THREE.ShadowMaterial({ opacity: 0.18 }));
      g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.scene.add(g);

      const R = this.radius;
      this.key.position.set(R * 1.2, R * 3, R * 1.6);
      this.key.target.position.set(0, size.y / 2, 0);
      const sc = this.key.shadow.camera;
      sc.left = sc.bottom = -R * 1.6; sc.right = sc.top = R * 1.6; sc.near = 0.01; sc.far = R * 10;
      sc.updateProjectionMatrix();

      this.controls.target.set(0, size.y * 0.45, 0);
      this.controls.minDistance = R * 0.9;
      this.controls.maxDistance = R * 6;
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

  fitDistance() {
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const fitH = this.radius / Math.sin(fov / 2);
    const fitW = fitH / Math.min(this.camera.aspect, 1);
    return Math.max(fitH, fitW) * 0.82 * this.zoom;
  }

  resetView(animate) {
    if (!this.radius) return;
    const d = this.fitDistance(), t = this.controls.target;
    const to = new THREE.Vector3(
      t.x + d * Math.cos(this.startEl) * Math.sin(this.startAz),
      t.y + d * Math.sin(this.startEl),
      t.z + d * Math.cos(this.startEl) * Math.cos(this.startAz));
    if (!animate) { this.camera.position.copy(to); this.controls.update(); this.needsRender = true; return; }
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
