// src/three/ember-particles.js
// ============================================================================
// Sistema de partículas de brasas (chispas incandescentes)
// Partículas pequeñas con glow aditivo, fade in/out y colores cálidos
// 200–500 partículas activas simultáneamente
// ============================================================================
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Textura procedural de brasa con glow
// ---------------------------------------------------------------------------
function createEmberTexture(resolution = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = resolution;
  const ctx = canvas.getContext('2d');
  const half = resolution / 2;

  // Núcleo blanco brillante → halo naranja → transparente
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0,  'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.08, 'rgba(255, 240, 200, 0.95)');
  grad.addColorStop(0.2,  'rgba(255, 180, 50, 0.7)');
  grad.addColorStop(0.45, 'rgba(255, 100, 0, 0.3)');
  grad.addColorStop(0.7,  'rgba(200, 40, 0, 0.08)');
  grad.addColorStop(1.0,  'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, resolution, resolution);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// ---------------------------------------------------------------------------
// Vertex Shader — Posición, tamaño y alpha por partícula
// ---------------------------------------------------------------------------
const vertexShader = /* glsl */ `
  uniform float uTime;

  attribute float aSize;
  attribute float aLife;       // Ciclo de vida actual [0, 1]
  attribute float aLifeSpeed;  // Velocidad de envejecimiento
  attribute float aSeed;
  attribute vec3  aVelocity;   // Velocidad individual (x, y ascendente, z)

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    // Calcular posición animada
    vec3 pos = position;

    // Movimiento basado en velocidad individual
    float t = uTime;
    pos += aVelocity * t;

    // Ondulación lateral suave (drift sinusoidal)
    float driftFreq = 1.5 + aSeed * 2.0;
    float driftAmp = 0.3 + aSeed * 0.4;
    pos.x += sin(t * driftFreq + aSeed * 47.3) * driftAmp;
    pos.z += cos(t * driftFreq * 0.8 + aSeed * 91.7) * driftAmp * 0.4;

    // Ciclo de vida: fade in al inicio, fade out al final
    // Smooth bell curve: sube rápido, baja gradualmente
    float fadeIn  = smoothstep(0.0, 0.15, aLife);
    float fadeOut = 1.0 - smoothstep(0.6, 1.0, aLife);
    vAlpha = fadeIn * fadeOut;

    // Parpadeo aleatorio (simula brillo intermitente de brasa)
    float flicker = 0.7 + 0.3 * sin(t * (8.0 + aSeed * 12.0) + aSeed * 100.0);
    vAlpha *= flicker;

    // Color con variación: base naranja-dorado con ligeras desviaciones
    float colorShift = aSeed;
    // Interpolación entre tonos cálidos
    vec3 colorWarm   = vec3(1.0, 0.65, 0.15);  // Naranja dorado
    vec3 colorHot    = vec3(1.0, 0.35, 0.05);  // Naranja rojizo
    vec3 colorBright = vec3(1.0, 0.88, 0.45);  // Amarillo dorado
    
    // Selección de color basada en la semilla
    if (colorShift < 0.33) {
      vColor = mix(colorWarm, colorHot, colorShift * 3.0);
    } else if (colorShift < 0.66) {
      vColor = mix(colorHot, colorBright, (colorShift - 0.33) * 3.0);
    } else {
      vColor = mix(colorBright, colorWarm, (colorShift - 0.66) * 3.0);
    }

    // Tamaño con ligera pulsación
    float sizePulse = 1.0 + 0.15 * sin(t * 6.0 + aSeed * 200.0);
    float pointSize = aSize * sizePulse * vAlpha;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = max(pointSize * (200.0 / -mvPosition.z), 0.5);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

// ---------------------------------------------------------------------------
// Fragment Shader — Glow aditivo con textura de brasa
// ---------------------------------------------------------------------------
const fragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uGlowIntensity;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 texColor = texture2D(uTexture, gl_PointCoord);

    // Color final = color de la brasa × textura
    vec3 finalColor = vColor * texColor.rgb;

    // Intensificar para efecto HDR/bloom
    finalColor *= uGlowIntensity;

    // Alpha: textura × fade del ciclo de vida
    float alpha = texColor.a * vAlpha;

    if (alpha < 0.003) discard;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

// ---------------------------------------------------------------------------
// Opciones por defecto
// ---------------------------------------------------------------------------
const DEFAULTS = {
  particleCount: 350,
  glowIntensity: 2.0,
  spawnArea: new THREE.Vector3(6.0, 1.0, 3.0),
  spawnOrigin: new THREE.Vector3(0, -2.0, -1.0),
  minSize: 4.0,
  maxSize: 18.0,
  minSpeedY: 0.3,
  maxSpeedY: 1.2,
  minLifeSpeed: 0.08,
  maxLifeSpeed: 0.25,
};

// ---------------------------------------------------------------------------
// Factory principal
// ---------------------------------------------------------------------------

/**
 * Crea un sistema de partículas de brasas/chispas incandescentes.
 *
 * @param {THREE.Scene} scene - Escena Three.js
 * @param {Object}      opts  - Opciones de configuración
 * @returns {{ update: (delta: number) => void, dispose: () => void, mesh: THREE.Points }}
 */
export function createEmberSystem(scene, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };
  const count = cfg.particleCount;

  // ----- Atributos de geometría -----
  const positions  = new Float32Array(count * 3);
  const sizes      = new Float32Array(count);
  const lifes      = new Float32Array(count);
  const lifeSpeeds = new Float32Array(count);
  const seeds      = new Float32Array(count);
  const velocities = new Float32Array(count * 3);

  /** Inicializa una partícula en el índice dado */
  function resetParticle(i) {
    positions[i * 3]     = cfg.spawnOrigin.x + (Math.random() - 0.5) * cfg.spawnArea.x;
    positions[i * 3 + 1] = cfg.spawnOrigin.y + (Math.random() - 0.5) * cfg.spawnArea.y;
    positions[i * 3 + 2] = cfg.spawnOrigin.z + (Math.random() - 0.5) * cfg.spawnArea.z;

    sizes[i]      = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);
    lifes[i]      = 0.0; // Recién nacida
    lifeSpeeds[i] = cfg.minLifeSpeed + Math.random() * (cfg.maxLifeSpeed - cfg.minLifeSpeed);
    seeds[i]      = Math.random();

    // Velocidad ascendente con ligera componente lateral
    velocities[i * 3]     = (Math.random() - 0.5) * 0.15; // X drift
    velocities[i * 3 + 1] = cfg.minSpeedY + Math.random() * (cfg.maxSpeedY - cfg.minSpeedY); // Y up
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.1;  // Z drift
  }

  // Inicializar todas las partículas con fases escalonadas
  for (let i = 0; i < count; i++) {
    resetParticle(i);
    lifes[i] = Math.random(); // Escalonar para que no nazcan todas juntas
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',   new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize',      new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aLife',      new THREE.BufferAttribute(lifes, 1));
  geometry.setAttribute('aLifeSpeed', new THREE.BufferAttribute(lifeSpeeds, 1));
  geometry.setAttribute('aSeed',      new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aVelocity',  new THREE.BufferAttribute(velocities, 3));

  // ----- Textura procedural -----
  const emberTexture = createEmberTexture(64);

  // ----- Uniforms -----
  const uniforms = {
    uTime:          { value: 0.0 },
    uTexture:       { value: emberTexture },
    uGlowIntensity: { value: cfg.glowIntensity },
  };

  // ----- ShaderMaterial con blending aditivo -----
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
     * Actualiza el sistema de brasas cada frame.
     * @param {number} delta - Tiempo desde el último frame (segundos)
     */
    update(delta) {
      uniforms.uTime.value += delta;

      const lifeAttr = geometry.attributes.aLife;
      const posAttr  = geometry.attributes.position;
      const velAttr  = geometry.attributes.aVelocity;

      let needsPosUpdate = false;

      for (let i = 0; i < count; i++) {
        lifeAttr.array[i] += lifeSpeeds[i] * delta;

        // Actualizar posición CPU-side (para reciclaje correcto)
        posAttr.array[i * 3]     += velAttr.array[i * 3]     * delta;
        posAttr.array[i * 3 + 1] += velAttr.array[i * 3 + 1] * delta;
        posAttr.array[i * 3 + 2] += velAttr.array[i * 3 + 2] * delta;

        // Reciclar partículas que completan su ciclo de vida
        if (lifeAttr.array[i] >= 1.0) {
          resetParticle(i);
          needsPosUpdate = true;
        }
      }

      lifeAttr.needsUpdate = true;
      posAttr.needsUpdate = true;

      if (needsPosUpdate) {
        velAttr.needsUpdate = true;
        geometry.attributes.aSize.needsUpdate = true;
        geometry.attributes.aSeed.needsUpdate = true;
      }
    },

    /**
     * Libera todos los recursos WebGL del sistema.
     */
    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
      emberTexture.dispose();
    },
  };
}
