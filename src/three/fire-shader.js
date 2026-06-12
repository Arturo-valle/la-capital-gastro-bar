// src/three/fire-shader.js
// ============================================================================
// Shader de fuego procedural con Fractional Brownian Motion (FBM)
// Gradiente cromático: rojo oscuro → naranja → amarillo → blanco
// Sistema de partículas ascendentes con variación de tamaño
// ============================================================================
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Vertex Shader — Posicionamiento de partículas con movimiento ascendente
// ---------------------------------------------------------------------------
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;

  attribute float aSize;
  attribute float aLife;
  attribute float aSeed;
  attribute float aPhase;

  varying float vLife;
  varying vec2 vUv;
  varying float vSeed;

  void main() {
    float t = uTime * uSpeed;

    // Ciclo de vida continuo basado en tiempo y fase individual
    float lifeCycle = fract(aPhase + t * (0.3 + aSeed * 0.2));
    vLife = lifeCycle;
    vSeed = aSeed;

    // Posición: ascendente con dispersión lateral
    vec3 pos = position;

    // Ascenso basado en ciclo de vida
    pos.y += lifeCycle * 3.0;

    // Dispersión lateral que aumenta con la altura (el fuego se abre)
    float spread = lifeCycle * lifeCycle * 0.8;
    pos.x += sin(aSeed * 62.71 + t * 2.0) * spread;
    pos.z += cos(aSeed * 47.33 + t * 1.7) * spread * 0.5;

    // Tamaño: máximo al inicio, decrece al subir (las llamas se adelgazan)
    float sizeFactor = (1.0 - lifeCycle) * (0.8 + 0.4 * sin(aSeed * 123.4));
    float pointSize = aSize * sizeFactor;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = max(pointSize * (250.0 / -mvPosition.z), 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

// ---------------------------------------------------------------------------
// Fragment Shader — FBM para textura de fuego procedural
// ---------------------------------------------------------------------------
const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

  varying float vLife;
  varying float vSeed;

  // ======== Hash y Noise base para FBM ========
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    // Quintic interpolation (más suave que hermite)
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // ======== Fractional Brownian Motion (6 octavas) ========
  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;

    // 6 octavas para detalle fino
    for (int i = 0; i < 6; i++) {
      value += amplitude * noise(p * frequency);
      frequency *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  // ======== Gradiente de color del fuego ========
  // Mapea un valor de intensidad [0,1] al gradiente cromático del fuego
  vec3 fireGradient(float t) {
    // Rojo oscuro (base de la llama)
    vec3 c0 = vec3(0.25, 0.02, 0.0);
    // Rojo anaranjado
    vec3 c1 = vec3(0.75, 0.15, 0.0);
    // Naranja brillante
    vec3 c2 = vec3(1.0, 0.45, 0.0);
    // Amarillo intenso
    vec3 c3 = vec3(1.0, 0.80, 0.1);
    // Blanco caliente (punta de la llama)
    vec3 c4 = vec3(1.0, 0.98, 0.85);

    // Interpolación por tramos
    if (t < 0.25) return mix(c0, c1, t / 0.25);
    if (t < 0.50) return mix(c1, c2, (t - 0.25) / 0.25);
    if (t < 0.75) return mix(c2, c3, (t - 0.50) / 0.25);
    return mix(c3, c4, (t - 0.75) / 0.25);
  }

  void main() {
    // Coordenadas centradas del punto [-1, 1]
    vec2 uv = gl_PointCoord * 2.0 - 1.0;

    // Distancia radial al centro del punto
    float dist = length(uv);

    // Máscara circular suave
    float circleMask = 1.0 - smoothstep(0.3, 1.0, dist);

    // Coordenadas para el FBM con animación temporal
    float timeOffset = uTime * 1.5 + vSeed * 50.0;
    vec2 fbmCoord = uv * 3.0 + vec2(0.0, -timeOffset);

    // FBM para distorsión de la forma de la llama
    float fireNoise = fbm(fbmCoord);

    // Segunda capa de FBM para más detalle (turbulencia fina)
    float detailNoise = fbm(fbmCoord * 2.5 + vec2(timeOffset * 0.7, 0.0));

    // Combinar ruidos para intensidad de la llama
    float intensity = fireNoise * 0.7 + detailNoise * 0.3;

    // Modular con la vida de la partícula (más brillante al inicio)
    float lifeBrightness = (1.0 - vLife);
    lifeBrightness = lifeBrightness * lifeBrightness; // Curva cuadrática

    // Intensidad final
    float finalIntensity = intensity * lifeBrightness * circleMask * uIntensity;
    finalIntensity = clamp(finalIntensity, 0.0, 1.0);

    // Color basado en el gradiente del fuego
    vec3 color = fireGradient(finalIntensity);

    // Alpha: combinación de máscara circular, vida y noise
    float alpha = circleMask * lifeBrightness * (0.5 + intensity * 0.5);
    alpha = clamp(alpha, 0.0, 1.0);

    if (alpha < 0.01) discard;

    // HDR: multiplicar color por intensidad para efecto bloom
    color *= (1.0 + finalIntensity * 1.5);

    gl_FragColor = vec4(color, alpha);
  }
`;

// ---------------------------------------------------------------------------
// Opciones por defecto
// ---------------------------------------------------------------------------
const DEFAULTS = {
  particleCount: 300,
  speed: 1.0,
  intensity: 1.3,
  origin: new THREE.Vector3(0, -1.5, -1.0),
  spread: new THREE.Vector3(1.5, 0.3, 0.8),
  minSize: 30.0,
  maxSize: 90.0,
};

// ---------------------------------------------------------------------------
// Factory principal
// ---------------------------------------------------------------------------

/**
 * Crea un sistema de fuego procedural con FBM en fragment shader.
 *
 * @param {THREE.Scene} scene - Escena Three.js
 * @param {Object}      opts  - Opciones de configuración
 * @returns {{ update: (delta: number) => void, dispose: () => void, mesh: THREE.Points }}
 */
export function createFireSystem(scene, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };
  const count = cfg.particleCount;

  // ----- Atributos de geometría -----
  const positions = new Float32Array(count * 3);
  const sizes     = new Float32Array(count);
  const lifes     = new Float32Array(count);
  const seeds     = new Float32Array(count);
  const phases    = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Posición inicial en la base del fuego
    positions[i * 3]     = cfg.origin.x + (Math.random() - 0.5) * cfg.spread.x;
    positions[i * 3 + 1] = cfg.origin.y + (Math.random() - 0.5) * cfg.spread.y;
    positions[i * 3 + 2] = cfg.origin.z + (Math.random() - 0.5) * cfg.spread.z;

    sizes[i]  = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);
    lifes[i]  = Math.random();
    seeds[i]  = Math.random();
    phases[i] = Math.random(); // Desfase temporal para evitar sincronía
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize',    new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aLife',    new THREE.BufferAttribute(lifes, 1));
  geometry.setAttribute('aSeed',    new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aPhase',   new THREE.BufferAttribute(phases, 1));

  // ----- Uniforms -----
  const uniforms = {
    uTime:      { value: 0.0 },
    uSpeed:     { value: cfg.speed },
    uIntensity: { value: cfg.intensity },
  };

  // ----- ShaderMaterial -----
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // ----- Mesh de partículas -----
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  // ----- API pública -----
  return {
    mesh: points,

    /**
     * Actualiza el sistema de fuego cada frame.
     * @param {number} delta - Tiempo desde el último frame (segundos)
     */
    update(delta) {
      uniforms.uTime.value += delta;
    },

    /**
     * Libera todos los recursos WebGL del sistema.
     */
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
