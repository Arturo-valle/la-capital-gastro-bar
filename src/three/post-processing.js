// src/three/post-processing.js
// ============================================================================
// Pipeline de post-procesamiento manual (sin examples/jsm)
// Implementa: UnrealBloom, Vignette y Film Grain cinematográfico
// Todas las importaciones desde 'three' (paquete principal)
// ============================================================================
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Utilidades compartidas
// ---------------------------------------------------------------------------

/** Crea un triángulo de pantalla completa (fullscreen triangle) */
function createFullscreenQuad(material) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { geometry, mesh };
}

/** Crea un RenderTarget con las opciones estándar */
function createRT(width, height) {
  return new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
  });
}

// ===========================================================================
// PASS 1 — Extracción de brillo (Brightness Threshold)
// ===========================================================================
const brightnessVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const brightnessFragmentShader = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  uniform float uSmoothing;

  varying vec2 vUv;

  void main() {
    vec4 color = texture2D(tDiffuse, vUv);
    // Luminancia percibida (ITU-R BT.709)
    float brightness = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
    // Extracción suave del brillo por encima del umbral
    float contrib = smoothstep(uThreshold - uSmoothing, uThreshold + uSmoothing, brightness);
    gl_FragColor = vec4(color.rgb * contrib, 1.0);
  }
`;

// ===========================================================================
// PASS 2 — Gaussian Blur separable (horizontal / vertical)
// ===========================================================================
const blurVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const blurFragmentShader = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection;  // (1/w, 0) para horizontal, (0, 1/h) para vertical
  uniform float uRadius;

  varying vec2 vUv;

  // Pesos gaussianos precalculados para kernel de 9 muestras
  // σ ≈ 3.0 → pesos normalizados
  const float weights[5] = float[5](
    0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216
  );

  void main() {
    vec3 result = texture2D(tDiffuse, vUv).rgb * weights[0];

    for (int i = 1; i < 5; i++) {
      vec2 offset = uDirection * float(i) * uRadius;
      result += texture2D(tDiffuse, vUv + offset).rgb * weights[i];
      result += texture2D(tDiffuse, vUv - offset).rgb * weights[i];
    }

    gl_FragColor = vec4(result, 1.0);
  }
`;

// ===========================================================================
// PASS 3 — Composición final (Bloom + Vignette + Film Grain)
// ===========================================================================
const compositeVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const compositeFragmentShader = /* glsl */ `
  uniform sampler2D tScene;      // Escena original
  uniform sampler2D tBloom;      // Textura del bloom

  // Bloom
  uniform float uBloomStrength;

  // Vignette
  uniform float uVignetteIntensity;
  uniform float uVignetteSmoothness;

  // Film Grain
  uniform float uGrainIntensity;
  uniform float uTime;

  varying vec2 vUv;

  // ======== Film grain pseudo-random ========
  float random(vec2 co) {
    return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453123);
  }

  void main() {
    // --- Escena base ---
    vec3 sceneColor = texture2D(tScene, vUv).rgb;

    // --- Bloom: composición aditiva ---
    vec3 bloomColor = texture2D(tBloom, vUv).rgb;
    vec3 color = sceneColor + bloomColor * uBloomStrength;

    // --- Vignette: oscurecimiento radial ---
    vec2 vigUv = vUv * 2.0 - 1.0;
    float vigDist = length(vigUv);
    float vignette = 1.0 - smoothstep(
      1.0 - uVignetteSmoothness,
      1.0 + uVignetteSmoothness * 0.5,
      vigDist
    );
    vignette = mix(1.0, vignette, uVignetteIntensity);
    color *= vignette;

    // --- Film Grain sutil ---
    float grain = random(vUv + fract(uTime * 0.1)) * 2.0 - 1.0;
    // Grain más visible en sombras (cinematográfico)
    float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float grainMask = 1.0 - luminance * 0.5; // Más grano en zonas oscuras
    color += grain * uGrainIntensity * grainMask;

    // Clamping final para evitar artefactos
    color = clamp(color, 0.0, 1.0);

    gl_FragColor = vec4(color, 1.0);
  }
`;

// ---------------------------------------------------------------------------
// Opciones por defecto
// ---------------------------------------------------------------------------
const DEFAULTS = {
  // Bloom
  bloomThreshold: 0.6,
  bloomSmoothing: 0.3,
  bloomStrength: 0.8,
  bloomRadius: 1.5,
  bloomIterations: 5, // Pasadas de blur (más = más difuso)

  // Vignette
  vignetteIntensity: 0.35,
  vignetteSmoothness: 0.5,

  // Film Grain
  grainIntensity: 0.04,
};

// ---------------------------------------------------------------------------
// Factory principal
// ---------------------------------------------------------------------------

/**
 * Configura el pipeline de post-procesamiento completo.
 *
 * @param {THREE.WebGLRenderer} renderer - Renderer de Three.js
 * @param {THREE.Scene}         scene    - Escena principal
 * @param {THREE.Camera}        camera   - Cámara principal
 * @param {Object}              opts     - Opciones de configuración
 * @returns {{ render: () => void, resize: (w: number, h: number) => void, dispose: () => void, uniforms: Object }}
 */
export function setupPostProcessing(renderer, scene, camera, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };

  // Dimensiones iniciales
  let width  = renderer.domElement.width;
  let height = renderer.domElement.height;

  // ===== Render Targets =====
  // RT de la escena completa
  let sceneRT = createRT(width, height);

  // RT para extracción de brillo
  let brightRT = createRT(Math.floor(width / 2), Math.floor(height / 2));

  // RTs para blur ping-pong (a resolución reducida para performance)
  const blurRTs = [];
  for (let i = 0; i < cfg.bloomIterations; i++) {
    const scale = Math.pow(2, i + 1);
    const w = Math.max(Math.floor(width / scale), 1);
    const h = Math.max(Math.floor(height / scale), 1);
    blurRTs.push({
      h: createRT(w, h), // Horizontal
      v: createRT(w, h), // Vertical
      width: w,
      height: h,
    });
  }

  // ===== Escena auxiliar para fullscreen passes =====
  const orthoScene  = new THREE.Scene();
  const orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // ===== Pass: Extracción de brillo =====
  const brightMat = new THREE.ShaderMaterial({
    vertexShader: brightnessVertexShader,
    fragmentShader: brightnessFragmentShader,
    uniforms: {
      tDiffuse:    { value: null },
      uThreshold:  { value: cfg.bloomThreshold },
      uSmoothing:  { value: cfg.bloomSmoothing },
    },
  });
  const brightQuad = createFullscreenQuad(brightMat);

  // ===== Pass: Blur gaussiano separable =====
  const blurMat = new THREE.ShaderMaterial({
    vertexShader: blurVertexShader,
    fragmentShader: blurFragmentShader,
    uniforms: {
      tDiffuse:   { value: null },
      uDirection: { value: new THREE.Vector2(1, 0) },
      uRadius:    { value: cfg.bloomRadius },
    },
  });
  const blurQuad = createFullscreenQuad(blurMat);

  // ===== Pass: Composición final =====
  const compositeMat = new THREE.ShaderMaterial({
    vertexShader: compositeVertexShader,
    fragmentShader: compositeFragmentShader,
    uniforms: {
      tScene:              { value: null },
      tBloom:              { value: null },
      uBloomStrength:      { value: cfg.bloomStrength },
      uVignetteIntensity:  { value: cfg.vignetteIntensity },
      uVignetteSmoothness: { value: cfg.vignetteSmoothness },
      uGrainIntensity:     { value: cfg.grainIntensity },
      uTime:               { value: 0.0 },
    },
  });
  const compositeQuad = createFullscreenQuad(compositeMat);

  // Reloj interno
  const clock = new THREE.Clock();

  // ===== Función auxiliar: renderizar un pass fullscreen =====
  function renderPass(quad, target) {
    // Añadir al escenario ortográfico temporal
    orthoScene.children.length = 0;
    orthoScene.add(quad.mesh);

    if (target) {
      renderer.setRenderTarget(target);
    } else {
      renderer.setRenderTarget(null);
    }
    renderer.render(orthoScene, orthoCamera);
  }

  // ===== API pública =====
  return {
    /** Acceso directo a uniforms para ajuste en tiempo real */
    uniforms: {
      bloom: brightMat.uniforms,
      composite: compositeMat.uniforms,
    },

    /**
     * Renderiza la escena con todo el pipeline de post-procesamiento.
     */
    render() {
      const delta = clock.getDelta();
      compositeMat.uniforms.uTime.value += delta;

      // 1. Renderizar la escena al RT
      renderer.setRenderTarget(sceneRT);
      renderer.clear();
      renderer.render(scene, camera);

      // 2. Extracción de brillo
      brightMat.uniforms.tDiffuse.value = sceneRT.texture;
      renderPass(brightQuad, brightRT);

      // 3. Cadena de blur gaussiano (ping-pong, multi-resolución)
      let inputTexture = brightRT.texture;

      for (let i = 0; i < blurRTs.length; i++) {
        const rt = blurRTs[i];

        // Horizontal
        blurMat.uniforms.tDiffuse.value = inputTexture;
        blurMat.uniforms.uDirection.value.set(1.0 / rt.width, 0.0);
        renderPass(blurQuad, rt.h);

        // Vertical
        blurMat.uniforms.tDiffuse.value = rt.h.texture;
        blurMat.uniforms.uDirection.value.set(0.0, 1.0 / rt.height);
        renderPass(blurQuad, rt.v);

        inputTexture = rt.v.texture;
      }

      // 4. Composición final → pantalla
      compositeMat.uniforms.tScene.value = sceneRT.texture;
      compositeMat.uniforms.tBloom.value = inputTexture;
      renderPass(compositeQuad, null);
    },

    /**
     * Actualiza las dimensiones de todos los render targets.
     * @param {number} w - Nuevo ancho en píxeles
     * @param {number} h - Nuevo alto en píxeles
     */
    resize(w, h) {
      width = w;
      height = h;

      sceneRT.setSize(w, h);
      brightRT.setSize(Math.floor(w / 2), Math.floor(h / 2));

      for (let i = 0; i < blurRTs.length; i++) {
        const scale = Math.pow(2, i + 1);
        const bw = Math.max(Math.floor(w / scale), 1);
        const bh = Math.max(Math.floor(h / scale), 1);
        blurRTs[i].h.setSize(bw, bh);
        blurRTs[i].v.setSize(bw, bh);
        blurRTs[i].width  = bw;
        blurRTs[i].height = bh;
      }
    },

    /**
     * Libera todos los recursos WebGL del pipeline.
     */
    dispose() {
      // Render targets
      sceneRT.dispose();
      brightRT.dispose();
      blurRTs.forEach(rt => {
        rt.h.dispose();
        rt.v.dispose();
      });

      // Materiales y geometrías
      brightMat.dispose();
      brightQuad.geometry.dispose();

      blurMat.dispose();
      blurQuad.geometry.dispose();

      compositeMat.dispose();
      compositeQuad.geometry.dispose();
    },
  };
}
