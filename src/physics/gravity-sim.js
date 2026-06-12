/* src/physics/gravity-sim.js
 * ============================================================
 * Simulador de Gravedad para el Burger Builder
 * Maneja la caída realista de ingredientes con rebote y fricción.
 * ============================================================
 */

/**
 * Constantes físicas por defecto
 */
const DEFAULTS = {
  gravity: 9.81,        // m/s² — aceleración gravitacional
  bounceFactor: 0.35,   // Coeficiente de restitución (1 = rebote perfecto)
  friction: 0.92,       // Factor de fricción lateral por frame
  airResistance: 0.998, // Resistencia del aire
  groundY: 0,           // Posición Y del suelo
  maxBounces: 3,        // Máximo de rebotes antes de asentar
  settleThreshold: 0.05 // Velocidad mínima para considerar "asentado"
};

/**
 * Crea un cuerpo rígido simplificado con gravedad.
 * Para simular la caída de ingredientes del burger builder.
 * 
 * @param {Object} config
 * @param {number} config.x - Posición X inicial
 * @param {number} config.y - Posición Y inicial (desde donde cae)
 * @param {number} config.z - Posición Z inicial
 * @param {number} config.targetY - Posición Y donde debe asentarse
 * @param {number} [config.mass=1] - Masa del objeto
 * @param {Object} [config.physics] - Override de constantes físicas
 * @returns {GravityBody}
 */
export function createGravityBody(config = {}) {
  const {
    x = 0,
    y = 5,
    z = 0,
    targetY = 0,
    mass = 1,
    physics = {}
  } = config;

  const cfg = { ...DEFAULTS, ...physics };

  // Estado
  const state = {
    // Posición
    px: x,
    py: y,
    pz: z,
    // Velocidad
    vx: (Math.random() - 0.5) * 0.3, // Pequeña variación lateral
    vy: 0,
    vz: (Math.random() - 0.5) * 0.3,
    // Rotación (para giro al caer)
    rx: (Math.random() - 0.5) * 0.2,
    ry: (Math.random() - 0.5) * 0.2,
    rz: (Math.random() - 0.5) * 0.2,
    rvx: (Math.random() - 0.5) * 3, // velocidad angular
    rvy: (Math.random() - 0.5) * 3,
    rvz: (Math.random() - 0.5) * 1,
    // Control
    bounceCount: 0,
    isSettled: false,
    isActive: true
  };

  let onUpdateCallback = null;
  let onSettleCallback = null;
  let animFrameId = null;
  let lastTime = 0;

  function step(dt) {
    if (state.isSettled || !state.isActive) return;

    // Clamp dt para estabilidad
    dt = Math.min(dt, 0.05);

    // Aplicar gravedad
    state.vy -= cfg.gravity * dt * mass;

    // Aplicar resistencia del aire
    state.vx *= cfg.airResistance;
    state.vy *= cfg.airResistance;
    state.vz *= cfg.airResistance;

    // Integrar posición
    state.px += state.vx * dt;
    state.py += state.vy * dt;
    state.pz += state.vz * dt;

    // Integrar rotación
    state.rx += state.rvx * dt;
    state.ry += state.rvy * dt;
    state.rz += state.rvz * dt;

    // Detección de colisión con el "suelo" (targetY)
    if (state.py <= targetY) {
      state.py = targetY;
      state.bounceCount++;

      if (state.bounceCount >= cfg.maxBounces || Math.abs(state.vy) < cfg.settleThreshold) {
        // Asentar
        state.vy = 0;
        state.vx = 0;
        state.vz = 0;
        state.rvx = 0;
        state.rvy = 0;
        state.rvz = 0;
        state.py = targetY;
        state.isSettled = true;

        // Corregir rotación al asentarse (enderezar al ingrediente)
        state.rx = 0;
        state.ry = state.ry; // Mantener rotación Y (orientación)
        state.rz = 0;

        if (onSettleCallback) {
          onSettleCallback({
            x: state.px,
            y: state.py,
            z: state.pz,
            rotationY: state.ry
          });
        }
      } else {
        // Rebote
        state.vy = -state.vy * cfg.bounceFactor;
        state.vx *= cfg.friction;
        state.vz *= cfg.friction;

        // Reducir velocidad angular en rebote
        state.rvx *= 0.5;
        state.rvy *= 0.7;
        state.rvz *= 0.5;
      }
    }

    if (onUpdateCallback) {
      onUpdateCallback({
        x: state.px,
        y: state.py,
        z: state.pz,
        rx: state.rx,
        ry: state.ry,
        rz: state.rz,
        vx: state.vx,
        vy: state.vy,
        vz: state.vz,
        isSettled: state.isSettled
      });
    }
  }

  function tick(time) {
    if (state.isSettled || !state.isActive) {
      animFrameId = null;
      return;
    }

    const dt = lastTime > 0 ? (time - lastTime) / 1000 : 0.016;
    lastTime = time;

    step(dt);

    animFrameId = requestAnimationFrame(tick);
  }

  return {
    /** Iniciar la simulación de caída */
    drop() {
      state.isSettled = false;
      state.bounceCount = 0;
      lastTime = 0;
      if (!animFrameId) {
        animFrameId = requestAnimationFrame(tick);
      }
    },

    /** Actualizar manualmente (para sincronizar con otro loop de render) */
    update(dt) {
      step(dt);
    },

    /** Forzar posición inmediatamente */
    setPosition(nx, ny, nz) {
      state.px = nx;
      state.py = ny;
      state.pz = nz;
    },

    /** Aplicar fuerza (impulso) */
    applyForce(fx, fy, fz) {
      state.vx += fx / mass;
      state.vy += fy / mass;
      state.vz += fz / mass;
      if (state.isSettled) {
        state.isSettled = false;
        state.bounceCount = 0;
        if (!animFrameId) {
          animFrameId = requestAnimationFrame(tick);
        }
      }
    },

    /** Obtener estado actual */
    get position() {
      return { x: state.px, y: state.py, z: state.pz };
    },
    get rotation() {
      return { x: state.rx, y: state.ry, z: state.rz };
    },
    get velocity() {
      return { x: state.vx, y: state.vy, z: state.vz };
    },
    get settled() {
      return state.isSettled;
    },

    /** Callback en cada frame */
    onUpdate(cb) { onUpdateCallback = cb; return this; },

    /** Callback cuando se asienta */
    onSettle(cb) { onSettleCallback = cb; return this; },

    /** Destruir */
    dispose() {
      state.isActive = false;
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      onUpdateCallback = null;
      onSettleCallback = null;
    }
  };
}


/**
 * Gestor de gravedad para múltiples ingredientes apilados.
 * Coordina la caída secuencial con delay entre cada ingrediente.
 * 
 * @param {Object} config
 * @param {number} [config.stackDelay=120] - Delay en ms entre cada caída
 * @param {number} [config.stackHeight=0.25] - Altura de cada ingrediente apilado
 */
export function createIngredientStack(config = {}) {
  const {
    stackDelay = 120,
    stackHeight = 0.25,
    dropHeight = 4,
    physics = {}
  } = config;

  const bodies = [];
  let onAllSettledCallback = null;

  return {
    /**
     * Agregar un ingrediente al stack y dejarlo caer.
     * @param {Object} ingredient - Datos del ingrediente
     * @param {THREE.Mesh} ingredient.mesh - Mesh de Three.js del ingrediente
     * @param {string} ingredient.id - Identificador del ingrediente
     * @returns {GravityBody}
     */
    addIngredient(ingredient) {
      const index = bodies.length;
      const targetY = index * stackHeight;

      const body = createGravityBody({
        x: 0,
        y: dropHeight + Math.random() * 0.5,
        z: 0,
        targetY,
        mass: 0.8 + Math.random() * 0.4,
        physics
      });

      // Sincronizar la posición del mesh con la física
      if (ingredient.mesh) {
        body.onUpdate((state) => {
          ingredient.mesh.position.set(state.x, state.y, state.z);
          ingredient.mesh.rotation.set(state.rx, state.ry, state.rz);
        });

        body.onSettle((finalPos) => {
          ingredient.mesh.position.set(finalPos.x, finalPos.y, finalPos.z);
          ingredient.mesh.rotation.x = 0;
          ingredient.mesh.rotation.z = 0;

          // Comprobar si todos se asentaron
          if (bodies.every(b => b.settled)) {
            if (onAllSettledCallback) onAllSettledCallback();
          }
        });
      }

      bodies.push({ body, ingredient });

      // Delay de caída secuencial
      setTimeout(() => {
        body.drop();
      }, index * stackDelay);

      return body;
    },

    /** Remover el último ingrediente con animación de "saltar" */
    removeLastIngredient() {
      if (bodies.length === 0) return null;
      const last = bodies.pop();
      // Impulsar hacia arriba antes de destruir
      last.body.applyForce(
        (Math.random() - 0.5) * 3,
        8 + Math.random() * 4,
        (Math.random() - 0.5) * 3
      );
      
      // Destruir después de la animación
      setTimeout(() => {
        last.body.dispose();
      }, 1200);

      return last.ingredient;
    },

    /** Resetear toda la pila */
    reset() {
      bodies.forEach(({ body }) => body.dispose());
      bodies.length = 0;
    },

    /** Callback cuando todos están asentados */
    onAllSettled(cb) { onAllSettledCallback = cb; return this; },

    /** Obtener número de ingredientes */
    get count() { return bodies.length; },

    /** Destruir todo */
    dispose() {
      bodies.forEach(({ body }) => body.dispose());
      bodies.length = 0;
      onAllSettledCallback = null;
    }
  };
}
