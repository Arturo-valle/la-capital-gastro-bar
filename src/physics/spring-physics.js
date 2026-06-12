/* src/physics/spring-physics.js
 * ============================================================
 * Motor de Físicas de Resorte (Spring-Damper System)
 * Para animaciones realistas de rebote y elasticidad en la UI.
 * Utilizado por el Burger Builder, cursor magnético y cards 3D.
 * ============================================================
 */

/**
 * Crea un valor animado con física de resorte (spring dynamics).
 * 
 * @param {Object} config - Configuración del resorte
 * @param {number} [config.stiffness=180] - Rigidez del resorte (k). Mayor = más rápido.
 * @param {number} [config.damping=12] - Amortiguamiento (c). Mayor = menos oscilación.
 * @param {number} [config.mass=1] - Masa del objeto. Mayor = más lento e inercial.
 * @param {number} [config.initialValue=0] - Valor inicial
 * @param {number} [config.precision=0.01] - Umbral de reposo para detener la simulación
 * @returns {SpringValue}
 */
export function createSpring(config = {}) {
  const {
    stiffness = 180,
    damping = 12,
    mass = 1,
    initialValue = 0,
    precision = 0.01,
  } = config;

  let current = initialValue;
  let velocity = 0;
  let target = initialValue;
  let isAtRest = true;
  let animFrameId = null;
  let lastTime = 0;
  let onUpdateCallback = null;
  let onRestCallback = null;

  /**
   * Paso de simulación RK4 (Runge-Kutta 4to orden) 
   * para integración más estable que Euler.
   */
  function step(dt) {
    // Limitar dt para estabilidad (máx 33ms = ~30fps mínimo)
    dt = Math.min(dt, 0.033);

    // Fuerza del resorte: F = -k * (x - target) - c * v
    const displacement = current - target;

    // Velocidades y aceleraciones para RK4
    const k1v = (-stiffness * displacement - damping * velocity) / mass;
    const k1x = velocity;

    const k2v = (-stiffness * (displacement + k1x * dt * 0.5) - damping * (velocity + k1v * dt * 0.5)) / mass;
    const k2x = velocity + k1v * dt * 0.5;

    const k3v = (-stiffness * (displacement + k2x * dt * 0.5) - damping * (velocity + k2v * dt * 0.5)) / mass;
    const k3x = velocity + k2v * dt * 0.5;

    const k4v = (-stiffness * (displacement + k3x * dt) - damping * (velocity + k3v * dt)) / mass;
    const k4x = velocity + k3v * dt;

    // Integrar
    velocity += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    current += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);

    // Comprobar reposo
    if (Math.abs(velocity) < precision && Math.abs(current - target) < precision) {
      current = target;
      velocity = 0;
      isAtRest = true;
    }
  }

  function tick(time) {
    if (isAtRest) {
      animFrameId = null;
      if (onRestCallback) onRestCallback(current);
      return;
    }

    const dt = lastTime > 0 ? (time - lastTime) / 1000 : 0.016;
    lastTime = time;

    step(dt);

    if (onUpdateCallback) {
      onUpdateCallback(current, velocity);
    }

    animFrameId = requestAnimationFrame(tick);
  }

  function startAnimation() {
    isAtRest = false;
    lastTime = 0;
    if (!animFrameId) {
      animFrameId = requestAnimationFrame(tick);
    }
  }

  return {
    /** Establecer nuevo objetivo con animación de resorte */
    set(newTarget) {
      target = newTarget;
      startAnimation();
    },

    /** Forzar valor inmediatamente sin animación */
    snap(value) {
      current = value;
      target = value;
      velocity = 0;
      isAtRest = true;
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      if (onUpdateCallback) onUpdateCallback(current, 0);
    },

    /** Aplicar impulso de velocidad */
    impulse(force) {
      velocity += force / mass;
      startAnimation();
    },

    /** Obtener valor actual */
    get value() { return current; },

    /** Obtener velocidad actual */
    get vel() { return velocity; },

    /** Verificar si está en reposo */
    get atRest() { return isAtRest; },

    /** Callback en cada frame de actualización */
    onUpdate(cb) { onUpdateCallback = cb; return this; },

    /** Callback cuando llega al reposo */
    onRest(cb) { onRestCallback = cb; return this; },

    /** Destruir y limpiar */
    dispose() {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      onUpdateCallback = null;
      onRestCallback = null;
    }
  };
}


/**
 * Crea un vector 2D animado con resorte (para posición XY).
 * 
 * @param {Object} config - Configuración del resorte
 * @returns {SpringVector2D}
 */
export function createSpringVector2D(config = {}) {
  const springX = createSpring({ ...config, initialValue: config.initialX || 0 });
  const springY = createSpring({ ...config, initialValue: config.initialY || 0 });

  let onUpdateVecCallback = null;

  springX.onUpdate(() => {
    if (onUpdateVecCallback) {
      onUpdateVecCallback(springX.value, springY.value, springX.vel, springY.vel);
    }
  });
  springY.onUpdate(() => {
    if (onUpdateVecCallback) {
      onUpdateVecCallback(springX.value, springY.value, springX.vel, springY.vel);
    }
  });

  return {
    set(x, y) {
      springX.set(x);
      springY.set(y);
    },
    snap(x, y) {
      springX.snap(x);
      springY.snap(y);
    },
    impulse(fx, fy) {
      springX.impulse(fx);
      springY.impulse(fy);
    },
    get x() { return springX.value; },
    get y() { return springY.value; },
    get vx() { return springX.vel; },
    get vy() { return springY.vel; },
    get atRest() { return springX.atRest && springY.atRest; },
    onUpdate(cb) { onUpdateVecCallback = cb; return this; },
    dispose() {
      springX.dispose();
      springY.dispose();
      onUpdateVecCallback = null;
    }
  };
}


/**
 * Crea un vector 3D animado con resorte (para posición XYZ en Three.js).
 * 
 * @param {Object} config - Configuración del resorte
 * @returns {SpringVector3D}
 */
export function createSpringVector3D(config = {}) {
  const springX = createSpring({ ...config, initialValue: config.initialX || 0 });
  const springY = createSpring({ ...config, initialValue: config.initialY || 0 });
  const springZ = createSpring({ ...config, initialValue: config.initialZ || 0 });

  let onUpdateVecCallback = null;

  const notifyUpdate = () => {
    if (onUpdateVecCallback) {
      onUpdateVecCallback(springX.value, springY.value, springZ.value);
    }
  };

  springX.onUpdate(notifyUpdate);
  springY.onUpdate(notifyUpdate);
  springZ.onUpdate(notifyUpdate);

  return {
    set(x, y, z) {
      springX.set(x);
      springY.set(y);
      springZ.set(z);
    },
    snap(x, y, z) {
      springX.snap(x);
      springY.snap(y);
      springZ.snap(z);
    },
    impulse(fx, fy, fz) {
      springX.impulse(fx);
      springY.impulse(fy);
      springZ.impulse(fz);
    },
    get x() { return springX.value; },
    get y() { return springY.value; },
    get z() { return springZ.value; },
    get atRest() { return springX.atRest && springY.atRest && springZ.atRest; },
    onUpdate(cb) { onUpdateVecCallback = cb; return this; },
    dispose() {
      springX.dispose();
      springY.dispose();
      springZ.dispose();
      onUpdateVecCallback = null;
    }
  };
}
