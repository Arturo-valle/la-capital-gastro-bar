// src/three/smoke-shader.js
// ============================================================================
// Sistema de humo volumétrico con Perlin Noise 3D
// Utiliza ShaderMaterial con vertex/fragment shaders GLSL inline
// Genera textura de nube suave proceduralmente con Canvas 2D
// ============================================================================
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Textura procedural de nube suave (radial gradient gaussiano)
// ---------------------------------------------------------------------------
function createCloudTexture(resolution = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = resolution;
  const ctx = canvas.getContext('2d');
  const half = resolution / 2;

  // Múltiples capas de gradiente radial para suavidad orgánica
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.15, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.02)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, resolution, resolution);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// ---------------------------------------------------------------------------
// Vertex Shader — Perlin Noise 3D para desplazamiento orgánico
// ---------------------------------------------------------------------------
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uTurbulence;

  attribute float aSize;
  attribute float aLife;
  attribute float aSeed;

  varying float vAlpha;
  varying float vLife;

  // ======== Perlin Noise 3D (implementación clásica optimizada) ========
  // Basado en la formulación de Stefan Gustavson / Ashima Arts
  vec4 permute(vec4 x) {
    return mod(((x * 34.0) + 1.0) * x, 289.0);
  }

  vec4 taylorInvSqrt(vec4 r) {
    return 1.79284291400159 - 0.85373472095314 * r;
  }

  vec3 fade(vec3 t) {
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  float cnoise(vec3 P) {
    vec3 Pi0 = floor(P);
    vec3 Pi1 = Pi0 + vec3(1.0);
    Pi0 = mod(Pi0, 289.0);
    Pi1 = mod(Pi1, 289.0);
    vec3 Pf0 = fract(P);
    vec3 Pf1 = Pf0 - vec3(1.0);

    vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
    vec4 iy = vec4(Pi0.yy, Pi1.yy);
    vec4 iz0 = Pi0.zzzz;
    vec4 iz1 = Pi1.zzzz;

    vec4 ixy  = permute(permute(ix) + iy);
    vec4 ixy0 = permute(ixy + iz0);
    vec4 ixy1 = permute(ixy + iz1);

    vec4 gx0 = ixy0 / 7.0;
    vec4 gy0 = fract(floor(gx0) / 7.0) - 0.5;
    gx0 = fract(gx0);
    vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
    vec4 sz0 = step(gz0, vec4(0.0));
    gx0 -= sz0 * (step(0.0, gx0) - 0.5);
    gy0 -= sz0 * (step(0.0, gy0) - 0.5);

    vec4 gx1 = ixy1 / 7.0;
    vec4 gy1 = fract(floor(gx1) / 7.0) - 0.5;
    gx1 = fract(gx1);
    vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
    vec4 sz1 = step(gz1, vec4(0.0));
    gx1 -= sz1 * (step(0.0, gx1) - 0.5);
    gy1 -= sz1 * (step(0.0, gy1) - 0.5);

    vec3 g000 = vec3(gx0.x, gy0.x, gz0.x);
    vec3 g100 = vec3(gx0.y, gy0.y, gz0.y);
    vec3 g010 = vec3(gx0.z, gy0.z, gz0.z);
    vec3 g110 = vec3(gx0.w, gy0.w, gz0.w);
    vec3 g001 = vec3(gx1.x, gy1.x, gz1.x);
    vec3 g101 = vec3(gx1.y, gy1.y, gz1.y);
    vec3 g011 = vec3(gx1.z, gy1.z, gz1.z);
    vec3 g111 = vec3(gx1.w, gy1.w, gz1.w);

    vec4 norm0 = taylorInvSqrt(vec4(
      dot(g000, g000), dot(g010, g010),
      dot(g100, g100), dot(g110, g110)
    ));
    g000 *= norm0.x; g010 *= norm0.y;
    g100 *= norm0.z; g110 *= norm0.w;

    vec4 norm1 = taylorInvSqrt(vec4(
      dot(g001, g001), dot(g011, g011),
      dot(g101, g101), dot(g111, g111)
    ));
    g001 *= norm1.x; g011 *= norm1.y;
    g101 *= norm1.z; g111 *= norm1.w;

    float n000 = dot(g000, Pf0);
    float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
    float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
    float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
    float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
    float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
    float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
    float n111 = dot(g111, Pf1);

    vec3 fade_xyz = fade(Pf0);
    vec4 n_z = mix(
      vec4(n000, n100, n010, n110),
      vec4(n001, n101, n011, n111),
      fade_xyz.z
    );
    vec2 n_yz = mix(n_z.xy, n_z.zw, fade_xyz.y);
    float n_xyz = mix(n_yz.x, n_yz.y, fade_xyz.x);
    return 2.2 * n_xyz;
  }

  void main() {
    // Tiempo escalado por la semilla individual de cada partícula
    float t = uTime * uSpeed + aSeed * 100.0;

    // Posición base + desplazamiento por Perlin noise 3D
    vec3 pos = position;

    // Turbulencia en X y Z (movimiento lateral orgánico)
    float noiseX = cnoise(vec3(pos.x * 0.8, pos.y * 0.5 + t * 0.3, aSeed * 10.0));
    float noiseZ = cnoise(vec3(aSeed * 20.0, pos.y * 0.5 + t * 0.2, pos.z * 0.8));

    pos.x += noiseX * uTurbulence;
    pos.z += noiseZ * uTurbulence * 0.6;

    // Ascenso lento del humo
    pos.y += t * 0.4;

    // Ciclo de vida: calcular alpha basado en posición vertical normalizada
    // El humo se desvanece al subir
    float lifeFactor = smoothstep(0.0, 0.3, aLife) * (1.0 - smoothstep(0.7, 1.0, aLife));
    float heightFade = 1.0 - smoothstep(2.0, 5.0, pos.y);
    vAlpha = lifeFactor * heightFade;
    vLife = aLife;

    // Tamaño variable: crece al subir (el humo se expande)
    float expandFactor = 1.0 + pos.y * 0.15;
    float pointSize = aSize * expandFactor;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = pointSize * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

// ---------------------------------------------------------------------------
// Fragment Shader — Colorización y composición del humo
// ---------------------------------------------------------------------------
const fragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec3 uColor;
  uniform float uOpacity;

  varying float vAlpha;
  varying float vLife;

  void main() {
    // Muestrear textura de nube suave
    vec4 texColor = texture2D(uTexture, gl_PointCoord);

    // Color con ligera variación basada en el lifecycle
    vec3 color = uColor;
    // Tinte dorado sutil en la fase intermedia del humo
    color += vec3(0.08, 0.05, 0.0) * (1.0 - abs(vLife - 0.5) * 2.0);

    // Alpha final: textura × ciclo de vida × opacidad global
    float alpha = texColor.a * vAlpha * uOpacity;

    // Descarte de fragmentos casi invisibles (optimización)
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(color, alpha);
  }
`;

// ---------------------------------------------------------------------------
// Opciones por defecto
// ---------------------------------------------------------------------------
const DEFAULTS = {
  particleCount: 250,
  speed: 0.35,
  opacity: 0.3,
  turbulence: 1.2,
  color: new THREE.Color(200 / 255, 180 / 255, 160 / 255), // Gris cálido
  spawnArea: new THREE.Vector3(4.0, 0.5, 2.0),   // Área de generación (ancho, alto, profundidad)
  spawnOrigin: new THREE.Vector3(0, -1.0, -1.5),  // Centro de generación
  minSize: 40.0,
  maxSize: 120.0,
};

// ---------------------------------------------------------------------------
// Factory principal
// ---------------------------------------------------------------------------

/**
 * Crea un sistema de humo volumétrico con shaders GLSL y Perlin noise 3D.
 *
 * @param {THREE.Scene} scene - Escena Three.js donde agregar el humo
 * @param {Object}      opts  - Opciones de configuración (parciales, se fusionan con DEFAULTS)
 * @returns {{ update: (delta: number) => void, dispose: () => void, mesh: THREE.Points }}
 */
export function createSmokeSystem(scene, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };
  if (opts.color && !(opts.color instanceof THREE.Color)) {
    cfg.color = new THREE.Color(opts.color);
  }

  const count = cfg.particleCount;

  // ----- Atributos de geometría -----
  const positions = new Float32Array(count * 3);
  const sizes     = new Float32Array(count);
  const lifes     = new Float32Array(count);
  const seeds     = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Posición inicial dispersa en el área de spawn
    positions[i * 3]     = cfg.spawnOrigin.x + (Math.random() - 0.5) * cfg.spawnArea.x;
    positions[i * 3 + 1] = cfg.spawnOrigin.y + (Math.random() - 0.5) * cfg.spawnArea.y;
    positions[i * 3 + 2] = cfg.spawnOrigin.z + (Math.random() - 0.5) * cfg.spawnArea.z;

    sizes[i] = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);
    lifes[i] = Math.random(); // Fase del ciclo de vida [0, 1]
    seeds[i] = Math.random(); // Semilla única para el noise
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize',    new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aLife',    new THREE.BufferAttribute(lifes, 1));
  geometry.setAttribute('aSeed',    new THREE.BufferAttribute(seeds, 1));

  // ----- Textura procedural -----
  const cloudTexture = createCloudTexture(128);

  // ----- ShaderMaterial -----
  const uniforms = {
    uTime:       { value: 0.0 },
    uSpeed:      { value: cfg.speed },
    uTurbulence: { value: cfg.turbulence },
    uTexture:    { value: cloudTexture },
    uColor:      { value: cfg.color },
    uOpacity:    { value: cfg.opacity },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  // ----- Mesh de partículas -----
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; // Siempre visible (optimización de cull desactivada)
  scene.add(points);

  // ----- Estado interno del ciclo de vida -----
  const lifeSpeed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    lifeSpeed[i] = 0.08 + Math.random() * 0.12; // Velocidad de envejecimiento
  }

  // ----- API pública -----
  return {
    /** Referencia al objeto Points por si se necesita posicionar externamente */
    mesh: points,

    /**
     * Actualiza el sistema de humo cada frame.
     * @param {number} delta - Tiempo desde el último frame (segundos)
     */
    update(delta) {
      uniforms.uTime.value += delta;

      // Avanzar ciclo de vida de cada partícula y reciclar las muertas
      const lifeAttr = geometry.attributes.aLife;
      const posAttr  = geometry.attributes.position;

      for (let i = 0; i < count; i++) {
        lifeAttr.array[i] += lifeSpeed[i] * delta;

        // Reciclar partícula cuando su vida llega a 1.0
        if (lifeAttr.array[i] >= 1.0) {
          lifeAttr.array[i] = 0.0;

          // Reposicionar en el área de spawn
          posAttr.array[i * 3]     = cfg.spawnOrigin.x + (Math.random() - 0.5) * cfg.spawnArea.x;
          posAttr.array[i * 3 + 1] = cfg.spawnOrigin.y + (Math.random() - 0.5) * cfg.spawnArea.y;
          posAttr.array[i * 3 + 2] = cfg.spawnOrigin.z + (Math.random() - 0.5) * cfg.spawnArea.z;

          posAttr.needsUpdate = true;
        }
      }
      lifeAttr.needsUpdate = true;
    },

    /**
     * Libera todos los recursos WebGL del sistema.
     */
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
      cloudTexture.dispose();
    },
  };
}
