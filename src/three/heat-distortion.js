/* src/three/heat-distortion.js
 * ============================================================
 * Post-processing de distorsión por calor (Heat Haze)
 * Simula el efecto visual de ondulación del aire caliente
 * que sube desde una parrilla o fuego.
 * ============================================================
 */

import * as THREE from 'three';

/**
 * Vertex shader genérico de pantalla completa
 */
const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

/**
 * Fragment shader de distorsión por calor
 * Usa Perlin noise animado para deformar las coordenadas UV
 */
const HEAT_DISTORTION_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSpeed;
  uniform vec2 uResolution;
  uniform float uHeatSourceY;   // Posición Y normalizada de la fuente de calor
  uniform float uHeatRadius;    // Radio de influencia vertical
  
  varying vec2 vUv;

  // Simplex-like noise functions
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187,  // (3.0-sqrt(3.0))/6.0
                        0.366025403784439,  // 0.5*(sqrt(3.0)-1.0)
                       -0.577350269189626,  // -1.0 + 2.0 * C.x
                        0.024390243902439); // 1.0 / 41.0
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    
    vec2 i1;
    i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    
    return 130.0 * dot(m, g);
  }

  void main() {
    vec2 uv = vUv;
    
    // Calcular la distancia vertical desde la fuente de calor
    float distFromHeat = abs(uv.y - uHeatSourceY);
    
    // Atenuación: más fuerte cerca de la fuente, desvanece con la distancia
    // El calor sube, así que solo afecta arriba de la fuente
    float verticalFade = smoothstep(uHeatRadius, 0.0, distFromHeat);
    float upwardBias = smoothstep(uHeatSourceY - 0.05, uHeatSourceY + uHeatRadius, uv.y);
    float heatMask = verticalFade * upwardBias;
    
    // Ruido a múltiples escalas para movimiento orgánico
    float noise1 = snoise(vec2(uv.x * 4.0, uv.y * 2.0 - uTime * uSpeed));
    float noise2 = snoise(vec2(uv.x * 8.0, uv.y * 4.0 - uTime * uSpeed * 1.5));
    float noise3 = snoise(vec2(uv.x * 16.0, uv.y * 8.0 - uTime * uSpeed * 2.0));
    
    // Combinar octavas con peso decreciente
    float combinedNoise = noise1 * 0.5 + noise2 * 0.3 + noise3 * 0.2;
    
    // Aplicar distorsión solo donde hay calor
    float distortionStrength = uIntensity * heatMask;
    
    vec2 distortedUV = uv + vec2(
      combinedNoise * distortionStrength * 0.015,
      combinedNoise * distortionStrength * 0.008
    );
    
    // Clampar UVs para evitar artefactos en los bordes
    distortedUV = clamp(distortedUV, 0.001, 0.999);
    
    // Color final con distorsión
    vec4 color = texture2D(tDiffuse, distortedUV);
    
    // Sutil tinte cálido en la zona de calor
    color.r += heatMask * 0.03;
    color.g += heatMask * 0.01;
    
    gl_FragColor = color;
  }
`;

/**
 * Crea un pass de distorsión por calor.
 * Se aplica como quad de pantalla completa sobre la escena renderizada.
 * 
 * @param {Object} options
 * @param {number} [options.intensity=1.0] - Intensidad de la distorsión (0-2)
 * @param {number} [options.speed=0.6] - Velocidad de la animación
 * @param {number} [options.heatSourceY=0.3] - Posición Y normalizada de la fuente (0=abajo, 1=arriba)
 * @param {number} [options.heatRadius=0.5] - Radio vertical de influencia
 * @returns {HeatDistortionPass}
 */
export function createHeatDistortion(options = {}) {
  const {
    intensity = 1.0,
    speed = 0.6,
    heatSourceY = 0.3,
    heatRadius = 0.5,
    width = window.innerWidth,
    height = window.innerHeight
  } = options;

  // Material del pass de pantalla completa
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uSpeed: { value: speed },
      uResolution: { value: new THREE.Vector2(width, height) },
      uHeatSourceY: { value: heatSourceY },
      uHeatRadius: { value: heatRadius }
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: HEAT_DISTORTION_FRAG,
    depthTest: false,
    depthWrite: false
  });

  // Quad de pantalla completa
  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);

  // Escena y cámara para el pass
  const passScene = new THREE.Scene();
  passScene.add(mesh);
  const passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // Render target para captura de la escena principal
  let renderTarget = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType
  });

  let clock = new THREE.Clock();
  let isEnabled = true;

  return {
    /**
     * Renderizar la escena principal con distorsión de calor.
     * @param {THREE.WebGLRenderer} renderer
     * @param {THREE.Scene} scene
     * @param {THREE.Camera} camera
     */
    render(renderer, scene, camera) {
      if (!isEnabled) {
        renderer.render(scene, camera);
        return;
      }

      // 1. Renderizar la escena al render target
      renderer.setRenderTarget(renderTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);

      // 2. Aplicar distorsión
      material.uniforms.tDiffuse.value = renderTarget.texture;
      material.uniforms.uTime.value = clock.getElapsedTime();

      // 3. Renderizar el pass de distorsión a la pantalla
      renderer.render(passScene, passCamera);
    },

    /** Actualizar resolución */
    setSize(w, h) {
      renderTarget.setSize(w, h);
      material.uniforms.uResolution.value.set(w, h);
    },

    /** Ajustar intensidad en tiempo real */
    setIntensity(val) {
      material.uniforms.uIntensity.value = val;
    },

    /** Ajustar velocidad */
    setSpeed(val) {
      material.uniforms.uSpeed.value = val;
    },

    /** Activar/desactivar */
    set enabled(val) { isEnabled = val; },
    get enabled() { return isEnabled; },

    /** Acceso directo al material para tweaks avanzados */
    get material() { return material; },

    /** Destruir recursos */
    dispose() {
      geometry.dispose();
      material.dispose();
      renderTarget.dispose();
      passScene.clear();
    }
  };
}
