/* src/three/scene-manager.js
 * ============================================================
 * Scene Manager Centralizado — La Capital Gastro Bar
 * 
 * Coordina todas las escenas 3D, el renderer compartido,
 * el pipeline de post-procesamiento y la visibilidad por scroll.
 * ============================================================
 */

import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Estado global del SceneManager
 */
let renderer = null;
let clock = null;
let isInitialized = false;
let animFrameId = null;
let isDestroyed = false;

/** Registro de escenas activas */
const scenes = new Map();

/** Registro de sistemas de partículas globales */
const globalSystems = [];

/** Observers para detección de visibilidad */
let intersectionObserver = null;

/** Performance monitoring */
let fpsHistory = [];
let lastFpsTime = 0;
let frameCount = 0;
let currentQuality = 'high'; // 'high' | 'medium' | 'low'

/**
 * Configuración de calidad adaptativa
 */
const QUALITY_PRESETS = {
  high: {
    pixelRatio: Math.min(window.devicePixelRatio, 2),
    shadowMapEnabled: true,
    antialias: true,
    particleMultiplier: 1.0,
    postProcessing: true
  },
  medium: {
    pixelRatio: Math.min(window.devicePixelRatio, 1.5),
    shadowMapEnabled: false,
    antialias: true,
    particleMultiplier: 0.6,
    postProcessing: true
  },
  low: {
    pixelRatio: 1,
    shadowMapEnabled: false,
    antialias: false,
    particleMultiplier: 0.3,
    postProcessing: false
  }
};


/**
 * Inicializar el SceneManager.
 * Crea el renderer WebGL compartido y arranca el render loop.
 * 
 * @param {Object} options
 * @param {string} [options.quality='auto'] - 'high' | 'medium' | 'low' | 'auto'
 * @returns {SceneManager}
 */
export function initSceneManager(options = {}) {
  if (isInitialized) {
    console.warn('[SceneManager] Ya está inicializado');
    return getSceneManagerAPI();
  }

  const { quality = 'auto' } = options;

  // Detección de capacidad del dispositivo
  if (quality === 'auto') {
    currentQuality = detectDeviceCapability();
  } else {
    currentQuality = quality;
  }

  const preset = QUALITY_PRESETS[currentQuality];

  // Crear renderer compartido
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: preset.antialias,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true
    });
  } catch (e) {
    console.error('[SceneManager] WebGL no soportado:', e);
    return null;
  }

  renderer.setPixelRatio(preset.pixelRatio);
  renderer.shadowMap.enabled = preset.shadowMapEnabled;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  clock = new THREE.Clock();
  isInitialized = true;
  isDestroyed = false;

  // Configurar Intersection Observer para visibilidad
  setupIntersectionObserver();

  // Iniciar render loop
  startRenderLoop();

  // Listener de resize
  window.addEventListener('resize', handleResize);

  console.log(`[SceneManager] Inicializado en calidad: ${currentQuality}`);
  return getSceneManagerAPI();
}


/**
 * Registrar una nueva escena 3D.
 * 
 * @param {Object} config
 * @param {string} config.id - Identificador único de la escena
 * @param {HTMLElement} config.container - Elemento DOM donde montar el canvas
 * @param {Function} config.setup - Función de setup que recibe (scene, camera, renderer)
 * @param {Function} [config.update] - Función de actualización por frame (delta, elapsed)
 * @param {Function} [config.dispose] - Función de limpieza
 * @param {boolean} [config.renderOnlyWhenVisible=true] - Solo renderizar cuando es visible
 */
export function registerScene(config) {
  if (!isInitialized) {
    console.error('[SceneManager] Debe inicializarse primero con initSceneManager()');
    return;
  }

  const {
    id,
    container,
    setup,
    update = null,
    dispose = null,
    renderOnlyWhenVisible = true
  } = config;

  if (!id || !container || !setup) {
    console.error('[SceneManager] registerScene requiere id, container y setup');
    return;
  }

  if (scenes.has(id)) {
    console.warn(`[SceneManager] Escena '${id}' ya registrada`);
    return;
  }

  // Crear escena y cámara
  const scene = new THREE.Scene();
  const rect = container.getBoundingClientRect();
  const aspect = rect.width / Math.max(rect.height, 1);
  const camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);

  // Crear canvas dedicado para esta escena
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:auto;';
  container.style.position = container.style.position || 'relative';
  container.appendChild(canvas);

  // Registro de escena
  const sceneEntry = {
    id,
    scene,
    camera,
    canvas,
    container,
    update,
    dispose,
    isVisible: !renderOnlyWhenVisible, // Si no depende de visibilidad, siempre visible
    renderOnlyWhenVisible,
    needsRender: true,
    postProcessing: null, // Se puede asignar después
    userData: {} // Para datos personalizados de cada escena
  };

  scenes.set(id, sceneEntry);

  // Observar visibilidad si es necesario
  if (renderOnlyWhenVisible && intersectionObserver) {
    intersectionObserver.observe(container);
    container.dataset.sceneId = id;
  }

  // Ejecutar la función de setup
  try {
    setup(scene, camera, renderer, sceneEntry.userData);
  } catch (e) {
    console.error(`[SceneManager] Error en setup de escena '${id}':`, e);
  }

  // Ajustar tamaño inicial
  resizeScene(sceneEntry);
}


/**
 * Registrar un sistema global (e.g., partículas de brasas que flotan por toda la página).
 * Estos sistemas se actualizan siempre, independientemente del scroll.
 * 
 * @param {Object} system - Debe tener métodos update(delta) y dispose()
 */
export function registerGlobalSystem(system) {
  if (system && typeof system.update === 'function') {
    globalSystems.push(system);
  }
}


/**
 * Obtener una escena registrada por su ID.
 * @param {string} id
 * @returns {Object|null}
 */
export function getScene(id) {
  return scenes.get(id) || null;
}


/**
 * Destruir el SceneManager y liberar todos los recursos.
 */
export function disposeSceneManager() {
  isDestroyed = true;

  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }

  // Destruir todas las escenas
  scenes.forEach((entry) => {
    if (entry.dispose) {
      try { entry.dispose(); } catch (e) { /* ignore */ }
    }
    if (entry.canvas && entry.canvas.parentElement) {
      entry.canvas.remove();
    }
    entry.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  });
  scenes.clear();

  // Destruir sistemas globales
  globalSystems.forEach(sys => {
    if (typeof sys.dispose === 'function') sys.dispose();
  });
  globalSystems.length = 0;

  // Destruir renderer
  if (renderer) {
    renderer.dispose();
    renderer.forceContextLoss();
    renderer = null;
  }

  // Limpiar observer
  if (intersectionObserver) {
    intersectionObserver.disconnect();
    intersectionObserver = null;
  }

  window.removeEventListener('resize', handleResize);
  isInitialized = false;
  console.log('[SceneManager] Destruido');
}


/* ====================================================
 *  RENDER LOOP
 * ==================================================== */

function startRenderLoop() {
  function render() {
    if (isDestroyed) return;

    animFrameId = requestAnimationFrame(render);
    const delta = clock.getDelta();
    const elapsed = clock.getElapsedTime();

    // Performance monitoring
    trackFPS();

    // Actualizar sistemas globales (siempre activos)
    for (let i = 0; i < globalSystems.length; i++) {
      globalSystems[i].update(delta, elapsed);
    }

    // Renderizar cada escena visible
    scenes.forEach((entry) => {
      if (!entry.isVisible && entry.renderOnlyWhenVisible) return;

      // Actualizar lógica de la escena
      if (entry.update) {
        try {
          entry.update(delta, elapsed, entry.userData);
        } catch (e) {
          console.error(`[SceneManager] Error en update '${entry.id}':`, e);
        }
      }

      // Renderizar al canvas de la escena
      const rect = entry.container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      renderer.setSize(rect.width, rect.height, false);
      renderer.setViewport(0, 0, rect.width, rect.height);

      // Copiar al canvas dedicado
      entry.canvas.width = rect.width * QUALITY_PRESETS[currentQuality].pixelRatio;
      entry.canvas.height = rect.height * QUALITY_PRESETS[currentQuality].pixelRatio;
      entry.canvas.style.width = `${rect.width}px`;
      entry.canvas.style.height = `${rect.height}px`;

      if (entry.postProcessing && QUALITY_PRESETS[currentQuality].postProcessing) {
        entry.postProcessing.render(renderer, entry.scene, entry.camera);
      } else {
        renderer.render(entry.scene, entry.camera);
      }

      // Copiar el frame al canvas de la escena
      const ctx = entry.canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(renderer.domElement, 0, 0);
      }
    });
  }

  render();
}


/* ====================================================
 *  INTERSECTION OBSERVER (Visibilidad por scroll)
 * ==================================================== */

function setupIntersectionObserver() {
  intersectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((ioEntry) => {
        const sceneId = ioEntry.target.dataset.sceneId;
        if (!sceneId) return;

        const sceneEntry = scenes.get(sceneId);
        if (sceneEntry) {
          sceneEntry.isVisible = ioEntry.isIntersecting;
        }
      });
    },
    {
      rootMargin: '100px', // Pre-cargar 100px antes de que sea visible
      threshold: 0
    }
  );
}


/* ====================================================
 *  RESIZE HANDLER
 * ==================================================== */

function handleResize() {
  scenes.forEach((entry) => resizeScene(entry));
}

function resizeScene(entry) {
  const rect = entry.container.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  entry.camera.aspect = rect.width / rect.height;
  entry.camera.updateProjectionMatrix();
}


/* ====================================================
 *  PERFORMANCE MONITORING & ADAPTIVE QUALITY
 * ==================================================== */

function trackFPS() {
  frameCount++;
  const now = performance.now();

  if (now - lastFpsTime >= 2000) { // Cada 2 segundos
    const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
    fpsHistory.push(fps);

    // Mantener historial de 5 mediciones
    if (fpsHistory.length > 5) fpsHistory.shift();

    // Calcular FPS promedio
    const avgFps = fpsHistory.reduce((a, b) => a + b, 0) / fpsHistory.length;

    // Ajuste adaptativo de calidad
    if (avgFps < 25 && currentQuality !== 'low') {
      downgradeQuality();
    } else if (avgFps < 40 && currentQuality === 'high') {
      setQuality('medium');
    }

    frameCount = 0;
    lastFpsTime = now;
  }
}

function downgradeQuality() {
  if (currentQuality === 'high') {
    setQuality('medium');
  } else if (currentQuality === 'medium') {
    setQuality('low');
  }
}

function setQuality(level) {
  if (level === currentQuality) return;
  currentQuality = level;
  const preset = QUALITY_PRESETS[level];

  if (renderer) {
    renderer.setPixelRatio(preset.pixelRatio);
    renderer.shadowMap.enabled = preset.shadowMapEnabled;
  }

  console.log(`[SceneManager] Calidad ajustada a: ${level}`);
}


/* ====================================================
 *  DETECCIÓN DE CAPACIDAD DEL DISPOSITIVO
 * ==================================================== */

function detectDeviceCapability() {
  // Verificar WebGL2
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');

  if (!gl) return 'low';

  // Verificar extensiones y capacidades
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuRenderer = debugInfo
    ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
    : '';

  // Detectar GPUs integradas/débiles
  const isWeakGPU = /intel|mesa|swiftshader|llvmpipe/i.test(gpuRenderer);
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  if (isWeakGPU || isMobile || maxTextureSize < 4096) {
    return isMobile ? 'low' : 'medium';
  }

  return 'high';
}


/* ====================================================
 *  API PÚBLICA
 * ==================================================== */

function getSceneManagerAPI() {
  return {
    registerScene,
    registerGlobalSystem,
    getScene,
    dispose: disposeSceneManager,
    get renderer() { return renderer; },
    get quality() { return currentQuality; },
    get qualityPreset() { return QUALITY_PRESETS[currentQuality]; },
    setQuality
  };
}
