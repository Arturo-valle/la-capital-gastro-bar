/* src/components/music-player.js
 * ─────────────────────────────────────────────────────
 * Reproductor de música virtual con ecualizador Canvas
 * para La Capital Gastro Bar.
 *
 * Exporta: initMusicPlayer()
 *
 * Mejoras sobre la versión original (main.js):
 *   • 32+ barras de frecuencia con rebote independiente
 *   • Gradiente fuego → dorado (--primary → --secondary)
 *   • Reflexión/espejo debajo de las barras
 *   • Glow pulsante sincronizado con la amplitud
 *   • Transiciones GSAP al cambiar de track
 *   • Controles de teclado (espacio, flechas)
 *   • Playlist enriquecida con metadatos
 * ─────────────────────────────────────────────────────
 */

import { gsap } from 'gsap';

// ─── Configuración ──────────────────────────────────
const NUM_BARS       = 36;     // Barras del ecualizador
const BAR_GAP        = 2;     // Espacio entre barras (px)
const LERP_UP        = 0.18;  // Velocidad de subida
const LERP_DOWN      = 0.08;  // Velocidad de bajada (más lenta → rebote)
const DAMPING_FACTOR = 0.92;  // Amortiguación al pausar
const MIRROR_ALPHA   = 0.25;  // Opacidad del reflejo espejo
const GLOW_MAX       = 0.55;  // Intensidad máxima del glow

// Colores extraídos de variables CSS (se resuelven en runtime)
const COLOR_PRIMARY   = { h: 15, s: 90, l: 52 };  // Rojo fuego #f14d1c
const COLOR_SECONDARY = { h: 38, s: 90, l: 55 };  // Dorado ámbar #e6aa25

// ─── Playlist con metadatos ─────────────────────────
const PLAYLIST = [
  {
    title: 'De Música Ligera',
    artist: 'Legato',
    originalArtist: 'Soda Stereo',
    album: 'Tributo Rock Argentino',
    duration: '4:32',
    durationSec: 272,
    genre: 'Rock Alternativo',
    bpm: 130,
  },
  {
    title: "Sweet Child O' Mine",
    artist: 'Legato',
    originalArtist: "Guns N' Roses",
    album: 'Hard Rock Classics',
    duration: '5:56',
    durationSec: 356,
    genre: 'Hard Rock',
    bpm: 126,
  },
  {
    title: 'Persiana Americana',
    artist: 'Legato',
    originalArtist: 'Soda Stereo',
    album: 'Tributo Rock Argentino',
    duration: '5:15',
    durationSec: 315,
    genre: 'New Wave / Rock',
    bpm: 118,
  },
  {
    title: 'Enter Sandman',
    artist: 'Legato',
    originalArtist: 'Metallica',
    album: 'Metal Tributes',
    duration: '5:32',
    durationSec: 332,
    genre: 'Thrash Metal',
    bpm: 123,
  },
  {
    title: 'Bohemian Rhapsody',
    artist: 'Legato',
    originalArtist: 'Queen',
    album: 'Clasicos del Rock',
    duration: '5:55',
    durationSec: 355,
    genre: 'Progressive Rock',
    bpm: 72,
  },
  {
    title: 'Back In Black',
    artist: 'Legato',
    originalArtist: 'AC/DC',
    album: 'Hard Rock Classics',
    duration: '4:15',
    durationSec: 255,
    genre: 'Hard Rock',
    bpm: 94,
  },
  {
    title: 'Mujer Amante',
    artist: 'Legato',
    originalArtist: 'Rata Blanca',
    album: 'Tributo Rock Argentino',
    duration: '5:41',
    durationSec: 341,
    genre: 'Power Ballad',
    bpm: 76,
  },
  {
    title: 'Smoke on the Water',
    artist: 'Legato',
    originalArtist: 'Deep Purple',
    album: 'Clasicos del Rock',
    duration: '5:40',
    durationSec: 340,
    genre: 'Hard Rock',
    bpm: 112,
  },
];

// ─── Estado interno ────────────────────────────────
let isPlaying        = false;
let currentIndex     = 0;
let trackProgress    = 35;     // Porcentaje inicial
let animationId      = null;
let progressInterval = null;
let phase            = 0;

// Alturas actuales y objetivo de cada barra (independientes)
let barHeights       = new Float32Array(NUM_BARS);
let barTargets       = new Float32Array(NUM_BARS);
let barVelocities    = new Float32Array(NUM_BARS); // Para efecto de rebote

// Referencias DOM (se asignan al inicializar)
let canvas, ctx;
let playPauseBtn, playIcon, pauseIcon;
let trackTitleEl, progressFillEl;
let nextBtn, prevBtn;

// Callback externo para notificaciones (inyectado desde main.js)
let _onNotify = null;

// ─── Utilidades ─────────────────────────────────────

/**
 * Interpola linealmente entre dos colores HSL.
 * @param {number} t - Valor 0..1
 * @returns {string} color HSL como string
 */
function lerpColor(t) {
  const h = COLOR_PRIMARY.h + (COLOR_SECONDARY.h - COLOR_PRIMARY.h) * t;
  const s = COLOR_PRIMARY.s + (COLOR_SECONDARY.s - COLOR_PRIMARY.s) * t;
  const l = COLOR_PRIMARY.l + (COLOR_SECONDARY.l - COLOR_PRIMARY.l) * t;
  return `hsl(${h}, ${s}%, ${l}%)`;
}

/**
 * Genera una altura objetivo pseudo-aleatoria para cada barra,
 * simulando un espectro de frecuencias con forma de campana.
 * Las barras centrales tienen más amplitud (graves/medios).
 */
function generateTargetSpectrum() {
  const track = PLAYLIST[currentIndex];
  const bpmFactor = (track.bpm || 120) / 120; // BPM relativo para variar intensidad

  for (let i = 0; i < NUM_BARS; i++) {
    // Distribución con forma de campana centrada ligeramente a la izquierda (graves)
    const normalizedPos = i / NUM_BARS;
    const bellCurve = Math.exp(-Math.pow((normalizedPos - 0.3) * 2.5, 2));

    // Varias ondas de frecuencia superpuestas para variación natural
    const wave1 = Math.sin(phase * 0.08 + i * 0.4) * 0.35;
    const wave2 = Math.cos(phase * 0.13 + i * 0.7) * 0.25;
    const wave3 = Math.sin(phase * 0.21 + i * 1.1) * 0.15;
    const noise = (Math.random() - 0.5) * 0.12; // Ruido para naturalidad

    const raw = bellCurve * (0.5 + wave1 + wave2 + wave3 + noise) * bpmFactor;
    barTargets[i] = Math.max(0.03, Math.min(1.0, raw));
  }
}

/**
 * Formatea el display de título del track.
 */
function formatTrackDisplay(track) {
  return `${track.artist} — ${track.title} (${track.originalArtist})`;
}

// ─── Ecualizador Canvas ─────────────────────────────

/**
 * Ajusta las dimensiones del canvas al contenedor padre.
 */
function resizeCanvas() {
  if (canvas && canvas.parentElement) {
    canvas.width  = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  }
}

/**
 * Dibuja una sola barra del ecualizador con gradiente y bordes redondeados.
 * @param {number} x      - Posición X
 * @param {number} w      - Ancho de la barra
 * @param {number} h      - Altura de la barra (0..1 normalizada)
 * @param {number} index  - Índice de la barra (para colorear)
 * @param {number} maxH   - Altura máxima disponible en px
 * @param {boolean} isMirror - Si es la reflexión espejo
 */
function drawBar(x, w, h, index, maxH, isMirror = false) {
  const barH = h * maxH;
  if (barH < 1) return;

  const t = index / NUM_BARS; // 0..1 para gradiente de color
  const baseY = canvas.height * 0.55; // Línea base (ligeramente debajo del centro)

  const y = isMirror ? baseY : baseY - barH;
  const drawH = isMirror ? barH * 0.45 : barH; // Reflejo más corto
  const radius = Math.min(w * 0.35, 3); // Esquinas redondeadas

  // Crear gradiente vertical para la barra
  const grad = ctx.createLinearGradient(x, y, x, y + drawH);

  if (isMirror) {
    // Reflejo: más transparente hacia abajo
    const color = lerpColor(t);
    grad.addColorStop(0, color.replace(')', `, ${MIRROR_ALPHA})`).replace('hsl', 'hsla'));
    grad.addColorStop(1, 'transparent');
  } else {
    // Barra principal: gradiente fuego → dorado
    grad.addColorStop(0, lerpColor(Math.min(t + 0.2, 1)));
    grad.addColorStop(0.5, lerpColor(t));
    grad.addColorStop(1, lerpColor(Math.max(t - 0.1, 0)));
  }

  ctx.fillStyle = grad;

  // Dibujar rectángulo con esquinas redondeadas superiores
  ctx.beginPath();
  if (isMirror) {
    // Reflejo: esquinas redondeadas abajo
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + drawH - radius);
    ctx.quadraticCurveTo(x + w, y + drawH, x + w - radius, y + drawH);
    ctx.lineTo(x + radius, y + drawH);
    ctx.quadraticCurveTo(x, y + drawH, x, y + drawH - radius);
  } else {
    // Barra principal: esquinas redondeadas arriba
    ctx.moveTo(x, y + drawH);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + drawH);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Dibuja el glow pulsante detrás/alrededor de las barras.
 * La intensidad se sincroniza con la amplitud promedio.
 */
function drawGlow(avgAmplitude) {
  const baseY = canvas.height * 0.55;
  const intensity = avgAmplitude * GLOW_MAX;

  // Glow radial centrado en la base de las barras
  const glowGrad = ctx.createRadialGradient(
    canvas.width * 0.5, baseY,
    canvas.width * 0.05,
    canvas.width * 0.5, baseY,
    canvas.width * 0.55
  );

  const primaryGlow = `hsla(${COLOR_PRIMARY.h}, ${COLOR_PRIMARY.s}%, ${COLOR_PRIMARY.l}%, ${intensity * 0.25})`;
  const secondaryGlow = `hsla(${COLOR_SECONDARY.h}, ${COLOR_SECONDARY.s}%, ${COLOR_SECONDARY.l}%, ${intensity * 0.15})`;

  glowGrad.addColorStop(0, primaryGlow);
  glowGrad.addColorStop(0.5, secondaryGlow);
  glowGrad.addColorStop(1, 'transparent');

  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/**
 * Bucle principal de renderizado del ecualizador.
 * Actualiza alturas con interpolación + rebote y dibuja frame.
 */
function renderEQ() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Generar espectro objetivo si está reproduciendo
  if (isPlaying) {
    generateTargetSpectrum();
    phase += 0.28;
  } else {
    // Al pausar, las barras caen suavemente con amortiguación
    for (let i = 0; i < NUM_BARS; i++) {
      barTargets[i] *= DAMPING_FACTOR;
      if (barTargets[i] < 0.02) barTargets[i] = 0.015 + Math.sin(phase * 0.02 + i) * 0.008;
    }
    phase += 0.015;
  }

  // Actualizar alturas con interpolación suave + efecto de rebote
  let totalAmplitude = 0;
  for (let i = 0; i < NUM_BARS; i++) {
    const diff = barTargets[i] - barHeights[i];
    const lerp = diff > 0 ? LERP_UP : LERP_DOWN;

    // Añadir velocidad para rebote elástico
    barVelocities[i] += diff * lerp;
    barVelocities[i] *= 0.75; // Fricción
    barHeights[i] += barVelocities[i];

    // Clamp
    barHeights[i] = Math.max(0, Math.min(1.0, barHeights[i]));
    totalAmplitude += barHeights[i];
  }

  const avgAmplitude = totalAmplitude / NUM_BARS;
  const maxBarH = canvas.height * 0.5; // Mitad superior para barras

  // Calcular dimensiones de las barras
  const totalWidth = canvas.width - BAR_GAP * 2; // Margen lateral
  const barWidth = (totalWidth - BAR_GAP * (NUM_BARS - 1)) / NUM_BARS;

  // 1. Dibujar glow de fondo
  drawGlow(avgAmplitude);

  // 2. Dibujar reflexión/espejo (debajo, primero para que quede detrás)
  for (let i = 0; i < NUM_BARS; i++) {
    const x = BAR_GAP + i * (barWidth + BAR_GAP);
    drawBar(x, barWidth, barHeights[i], i, maxBarH, true);
  }

  // 3. Dibujar barras principales
  for (let i = 0; i < NUM_BARS; i++) {
    const x = BAR_GAP + i * (barWidth + BAR_GAP);
    drawBar(x, barWidth, barHeights[i], i, maxBarH, false);
  }

  // 4. Línea base sutil
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, canvas.height * 0.55);
  ctx.lineTo(canvas.width, canvas.height * 0.55);
  ctx.stroke();

  animationId = requestAnimationFrame(renderEQ);
}

// ─── Progreso del track ─────────────────────────────

function startProgress() {
  if (progressInterval) clearInterval(progressInterval);

  progressInterval = setInterval(() => {
    if (!isPlaying) return;

    trackProgress += 0.4;
    if (trackProgress >= 100) {
      trackProgress = 0;
      nextTrack();
    }
    if (progressFillEl) progressFillEl.style.width = `${trackProgress}%`;
  }, 300);
}

function stopProgress() {
  if (progressInterval) {
    clearInterval(progressInterval);
    progressInterval = null;
  }
}

// ─── Cambio de tracks con animación GSAP ────────────

function updateTrackUI(animate = true) {
  const track = PLAYLIST[currentIndex];
  const displayText = formatTrackDisplay(track);

  if (!trackTitleEl) return;

  if (animate) {
    // Timeline GSAP: fade-out + slide → cambiar texto → fade-in + slide
    const tl = gsap.timeline();
    tl.to(trackTitleEl, {
      opacity: 0,
      x: -20,
      duration: 0.25,
      ease: 'power2.in',
      onComplete: () => {
        trackTitleEl.textContent = displayText;
      }
    })
    .fromTo(trackTitleEl,
      { opacity: 0, x: 30 },
      {
        opacity: 1,
        x: 0,
        duration: 0.4,
        ease: 'back.out(1.4)',
      }
    );

    // Animar la barra de progreso al reiniciar
    if (progressFillEl) {
      gsap.to(progressFillEl, {
        width: '0%',
        duration: 0.3,
        ease: 'power2.out',
      });
    }

    // Pulso visual en el botón de play al cambiar de track
    if (playPauseBtn) {
      gsap.fromTo(playPauseBtn, { scale: 1.2 }, {
        scale: 1,
        duration: 0.4,
        ease: 'elastic.out(1, 0.4)',
      });
    }
  } else {
    trackTitleEl.textContent = displayText;
    if (progressFillEl) progressFillEl.style.width = `${trackProgress}%`;
  }
}

function nextTrack() {
  currentIndex = (currentIndex + 1) % PLAYLIST.length;
  trackProgress = 0;
  updateTrackUI(true);
  notify(`Reproduciendo: ${PLAYLIST[currentIndex].title} — ${PLAYLIST[currentIndex].originalArtist} 🎸`);
}

function prevTrack() {
  currentIndex = (currentIndex - 1 + PLAYLIST.length) % PLAYLIST.length;
  trackProgress = 0;
  updateTrackUI(true);
  notify(`Reproduciendo: ${PLAYLIST[currentIndex].title} — ${PLAYLIST[currentIndex].originalArtist} 🎸`);
}

// ─── Play / Pause ───────────────────────────────────

function togglePlayPause() {
  isPlaying = !isPlaying;

  if (isPlaying) {
    if (playIcon) playIcon.style.display = 'none';
    if (pauseIcon) pauseIcon.style.display = 'inline';
    startProgress();
    notify('Escuchando riffs de rock... 🎸⚡');

    // Animación de activación del botón
    if (playPauseBtn) {
      gsap.fromTo(playPauseBtn, { scale: 0.85 }, {
        scale: 1,
        duration: 0.35,
        ease: 'back.out(2)',
      });
    }
  } else {
    if (playIcon) playIcon.style.display = 'inline';
    if (pauseIcon) pauseIcon.style.display = 'none';
    stopProgress();
    notify('Audio en pausa');
  }
}

// ─── Notificaciones ─────────────────────────────────

/**
 * Envía notificación. Usa callback externo si fue inyectado,
 * o fallback a console.log.
 */
function notify(message) {
  if (typeof _onNotify === 'function') {
    _onNotify(message);
  } else if (typeof window.showToast === 'function') {
    window.showToast(message);
  } else {
    console.log(`[MusicPlayer] ${message}`);
  }
}

// ─── Controles de teclado ───────────────────────────

function handleKeyboard(e) {
  // Solo responder si el foco no está en un input/textarea
  const tag = document.activeElement?.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      togglePlayPause();
      break;
    case 'ArrowRight':
      e.preventDefault();
      nextTrack();
      break;
    case 'ArrowLeft':
      e.preventDefault();
      prevTrack();
      break;
  }
}

// ─── Inicialización principal ───────────────────────

/**
 * Inicializa el reproductor de música y el ecualizador Canvas.
 *
 * @param {Object} [options]
 * @param {Function} [options.onNotify] - Callback para notificaciones (ej: showToast)
 * @param {number}   [options.startTrack=0] - Índice de track inicial
 * @param {boolean}  [options.keyboardControls=true] - Habilitar atajos de teclado
 * @returns {{ destroy: Function, play: Function, pause: Function, next: Function, prev: Function, getState: Function }}
 */
export function initMusicPlayer(options = {}) {
  // ─ Resolver referencias DOM ─
  canvas = document.getElementById('eq-canvas');
  if (!canvas) {
    console.warn('[MusicPlayer] Elemento #eq-canvas no encontrado.');
    return null;
  }

  ctx            = canvas.getContext('2d');
  playPauseBtn   = document.querySelector('.play-pause-btn');
  playIcon       = playPauseBtn?.querySelector('.play-icon');
  pauseIcon      = playPauseBtn?.querySelector('.pause-icon');
  trackTitleEl   = document.querySelector('.track-title');
  progressFillEl = document.querySelector('.progress-bar-fill');
  nextBtn        = document.querySelector('.next-track');
  prevBtn        = document.querySelector('.prev-track');

  // ─ Opciones ─
  _onNotify    = options.onNotify || null;
  currentIndex = options.startTrack || 0;
  const enableKeyboard = options.keyboardControls !== false;

  // ─ Dimensionar canvas ─
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // ─ Inicializar barras a 0 ─
  barHeights.fill(0);
  barTargets.fill(0);
  barVelocities.fill(0);

  // ─ UI inicial ─
  updateTrackUI(false);

  // ─ Eventos de botones ─
  if (playPauseBtn) playPauseBtn.addEventListener('click', togglePlayPause);
  if (nextBtn)      nextBtn.addEventListener('click', nextTrack);
  if (prevBtn)      prevBtn.addEventListener('click', prevTrack);

  // ─ Controles de teclado ─
  if (enableKeyboard) {
    document.addEventListener('keydown', handleKeyboard);
  }

  // ─ Iniciar bucle de renderizado ─
  renderEQ();

  // ─ API pública para control externo ─
  return {
    /** Limpia listeners, detiene animación e intervalos */
    destroy() {
      if (animationId) cancelAnimationFrame(animationId);
      stopProgress();
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('keydown', handleKeyboard);
      if (playPauseBtn) playPauseBtn.removeEventListener('click', togglePlayPause);
      if (nextBtn)      nextBtn.removeEventListener('click', nextTrack);
      if (prevBtn)      prevBtn.removeEventListener('click', prevTrack);
    },

    /** Fuerza reproducción */
    play() {
      if (!isPlaying) togglePlayPause();
    },

    /** Fuerza pausa */
    pause() {
      if (isPlaying) togglePlayPause();
    },

    /** Avanza al siguiente track */
    next: nextTrack,

    /** Retrocede al track anterior */
    prev: prevTrack,

    /** Devuelve el estado actual del reproductor */
    getState() {
      return {
        isPlaying,
        currentTrack: PLAYLIST[currentIndex],
        currentIndex,
        trackProgress,
        playlist: PLAYLIST,
      };
    },
  };
}
