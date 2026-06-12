/* src/components/event-billboard.js
 * ─────────────────────────────────────────────────────────
 * Cartelera interactiva de eventos – La Capital Gastro Bar
 *
 * • Tabs con transición GSAP premium (clipPath reveal + stagger)
 * • Countdown dinámico hasta el próximo jueves / viernes / sábado
 * • Auto-play cada 8 s con pausa al interactuar
 * • Botón RSVP → WhatsApp  |  Botón Recordar → Toast
 * ─────────────────────────────────────────────────────────*/
import { gsap } from 'gsap';

/* ─── Constantes ────────────────────────────────────── */
const WHATSAPP_NUMBER = '50583959307';
const AUTOPLAY_INTERVAL = 8000;         // ms
const COUNTDOWN_TICK     = 1000;        // ms

/** Mapea data-event → día de la semana (0 = domingo … 6 = sábado) */
const DAY_MAP = {
  jueves:  4,
  viernes: 5,
  sabado:  6,
};

/* ─── Estado interno del módulo ─────────────────────── */
let autoplayTimer  = null;
let countdownTimer = null;
let currentIndex   = 0;
let isAnimating    = false;
let tabs           = [];
let panels         = [];

/* ====================================================
 *  FUNCIÓN PRINCIPAL — Exportada
 * ==================================================== */
export function initEventsBillboard() {
  const container = document.querySelector('.billboard-container');
  if (!container) return;

  tabs   = [...container.querySelectorAll('.tab-btn')];
  panels = [...container.querySelectorAll('.event-panel')];

  if (tabs.length === 0 || panels.length === 0) return;

  // Índice inicial: el tab con clase .active o el primero
  currentIndex = Math.max(0, tabs.findIndex(t => t.classList.contains('active')));

  /* ── Inyectar slots de countdown en cada panel ── */
  panels.forEach(panel => injectCountdownSlot(panel));

  /* ── Listeners de tabs ── */
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      if (isAnimating || i === currentIndex) return;
      switchToPanel(i);
      resetAutoplay();
    });
  });

  /* ── Botones RSVP & Recordar ── */
  container.querySelectorAll('.event-rsvp-btn').forEach(btn => {
    btn.addEventListener('click', () => openWhatsApp(btn.dataset.event));
  });

  container.querySelectorAll('.event-remind-btn').forEach(btn => {
    btn.addEventListener('click', () => showRemindToast(btn.dataset.event));
  });

  /* ── Pausar autoplay al hover / focus ── */
  container.addEventListener('mouseenter', () => clearAutoplay());
  container.addEventListener('mouseleave', () => startAutoplay());
  container.addEventListener('focusin',    () => clearAutoplay());
  container.addEventListener('focusout',   () => startAutoplay());

  /* ── Arrancar countdown y autoplay ── */
  updateAllCountdowns();
  countdownTimer = setInterval(updateAllCountdowns, COUNTDOWN_TICK);
  startAutoplay();

  /* ── Animación inicial del panel visible ── */
  animatePanelIn(panels[currentIndex]);
}

/* ====================================================
 *  CAMBIO DE PANEL
 * ==================================================== */
function switchToPanel(nextIndex) {
  if (nextIndex === currentIndex || isAnimating) return;
  isAnimating = true;

  const outPanel = panels[currentIndex];
  const inPanel  = panels[nextIndex];

  // Actualizar tabs
  tabs[currentIndex].classList.remove('active');
  tabs[nextIndex].classList.add('active');

  // Tab indicator – animación del subrayado activo
  animateTabIndicator(tabs[nextIndex]);

  // Timeline de salida → entrada
  const tl = gsap.timeline({
    onComplete: () => {
      currentIndex = nextIndex;
      isAnimating  = false;
    },
  });

  // — Salida del panel actual
  tl.to(outPanel, {
    opacity: 0,
    y: -20,
    scale: 0.97,
    duration: 0.35,
    ease: 'power3.in',
    onComplete: () => {
      outPanel.style.display = '';
      outPanel.classList.remove('active-panel');
      // Resetear estilos inline de GSAP
      gsap.set(outPanel, { clearProps: 'all' });
      outPanel.style.display = 'none';
    },
  });

  // — Entrada del nuevo panel
  tl.call(() => {
    inPanel.style.display = '';
    inPanel.classList.add('active-panel');
  });

  tl.fromTo(
    inPanel,
    { opacity: 0, y: 30, scale: 0.95 },
    { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' },
  );

  // Sub-animaciones del contenido interior
  tl.add(buildPanelRevealTimeline(inPanel), '-=0.25');
}

/* ====================================================
 *  ANIMACIONES PREMIUM DEL PANEL
 * ==================================================== */

/** Crea la timeline de reveal interno para un panel */
function buildPanelRevealTimeline(panel) {
  const tl = gsap.timeline();

  const image   = panel.querySelector('.event-image-placeholder');
  const date    = panel.querySelector('.event-date');
  const name    = panel.querySelector('.event-name');
  const desc    = panel.querySelector('.event-desc');
  const actions = panel.querySelector('.event-actions');
  const countdown = panel.querySelector('.event-countdown');

  /* 1. Imagen — clipPath reveal desde la izquierda */
  if (image) {
    tl.fromTo(
      image,
      { clipPath: 'inset(0 100% 0 0)', opacity: 0.3, scale: 1.08 },
      {
        clipPath: 'inset(0 0% 0 0)',
        opacity: 1,
        scale: 1,
        duration: 0.7,
        ease: 'power4.out',
      },
      0,
    );
  }

  /* 2. Fecha — fade + slide */
  if (date) {
    tl.fromTo(
      date,
      { opacity: 0, y: 12, x: -10 },
      { opacity: 1, y: 0, x: 0, duration: 0.4, ease: 'power2.out' },
      0.2,
    );
  }

  /* 3. Nombre — stagger por carácter */
  if (name) {
    animateTextStagger(name, tl, 0.3);
  }

  /* 4. Descripción — fade + slide sutil */
  if (desc) {
    tl.fromTo(
      desc,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' },
      0.45,
    );
  }

  /* 5. Countdown — fade */
  if (countdown) {
    tl.fromTo(
      countdown,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' },
      0.5,
    );
  }

  /* 6. Botones — scale + opacity con stagger */
  if (actions) {
    const buttons = actions.querySelectorAll('button');
    if (buttons.length) {
      tl.fromTo(
        buttons,
        { opacity: 0, scale: 0.7, y: 10 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.1,
          ease: 'back.out(1.4)',
        },
        0.55,
      );
    }
  }

  return tl;
}

/** Animación inicial cuando el componente se monta */
function animatePanelIn(panel) {
  if (!panel) return;
  panel.style.display = '';
  panel.classList.add('active-panel');
  gsap.set(panel, { opacity: 1, y: 0, scale: 1 });
  buildPanelRevealTimeline(panel);
}

/* ─── Stagger de texto carácter a carácter ──────────── */
function animateTextStagger(el, parentTl, startTime) {
  const originalText = el.textContent;
  if (!originalText) return;

  // Envolver cada carácter en un <span>
  el.innerHTML = originalText
    .split('')
    .map(ch => {
      const safe = ch === ' ' ? '&nbsp;' : ch;
      return `<span class="char-anim" style="display:inline-block;opacity:0">${safe}</span>`;
    })
    .join('');

  const chars = el.querySelectorAll('.char-anim');

  parentTl.fromTo(
    chars,
    { opacity: 0, y: 20, rotateX: -40 },
    {
      opacity: 1,
      y: 0,
      rotateX: 0,
      duration: 0.35,
      stagger: 0.018,
      ease: 'power3.out',
    },
    startTime,
  );
}

/* ─── Animación del indicador del tab ───────────────── */
function animateTabIndicator(activeTab) {
  if (!activeTab) return;

  // Pulso sutil en el tab activo
  gsap.fromTo(
    activeTab,
    { scale: 0.95 },
    { scale: 1, duration: 0.35, ease: 'back.out(2)' },
  );
}

/* ====================================================
 *  COUNTDOWN — Cuenta regresiva dinámica
 * ==================================================== */

/** Calcula la fecha del próximo día objetivo (jueves=4, viernes=5, sábado=6) */
function getNextEventDate(targetDay) {
  const now   = new Date();
  const today = now.getDay(); // 0-6

  let daysUntil = targetDay - today;
  if (daysUntil < 0) daysUntil += 7;
  if (daysUntil === 0) {
    // Si es hoy pero ya pasó la hora del evento, ir a la próxima semana
    // Usamos las 18:00 (6 PM) como hora por defecto de inicio
    const eventHour = targetDay === 4 ? 18 : targetDay === 5 ? 20 : 21;
    if (now.getHours() >= eventHour + 4) {
      // Si ya pasaron 4 horas del inicio, asumir que terminó
      daysUntil = 7;
    }
  }

  const next = new Date(now);
  next.setDate(now.getDate() + daysUntil);
  // Hora de inicio según evento
  const eventHour = targetDay === 4 ? 18 : targetDay === 5 ? 20 : 21;
  next.setHours(eventHour, 0, 0, 0);

  return next;
}

/** Formatea la diferencia de tiempo en un string legible */
function formatCountdown(target) {
  const now  = Date.now();
  const diff = target.getTime() - now;

  if (diff <= 0) return '¡Es hoy! 🎉';

  const days  = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins  = Math.floor((diff / (1000 * 60)) % 60);
  const secs  = Math.floor((diff / 1000) % 60);

  const parts = [];
  if (days > 0)  parts.push(`${days}d`);
  parts.push(`${String(hours).padStart(2, '0')}h`);
  parts.push(`${String(mins).padStart(2, '0')}m`);
  parts.push(`${String(secs).padStart(2, '0')}s`);

  return parts.join(' : ');
}

/** Inyecta el elemento de countdown si no existe */
function injectCountdownSlot(panel) {
  if (!panel || panel.querySelector('.event-countdown')) return;

  const details = panel.querySelector('.event-details');
  if (!details) return;

  const slot = document.createElement('div');
  slot.className = 'event-countdown';
  slot.setAttribute('aria-live', 'polite');

  // Estilo inline mínimo (el resto lo maneja CSS del proyecto)
  Object.assign(slot.style, {
    display:       'flex',
    gap:           '2px',
    alignItems:    'center',
    fontSize:      '0.85rem',
    fontWeight:    '600',
    letterSpacing: '0.06em',
    color:         'var(--accent, #f5a623)',
    marginTop:     '0.5rem',
    fontFamily:    'monospace',
  });

  // Insertar antes de .event-actions
  const actions = details.querySelector('.event-actions');
  if (actions) {
    details.insertBefore(slot, actions);
  } else {
    details.appendChild(slot);
  }
}

/** Actualiza todos los countdowns visibles */
function updateAllCountdowns() {
  panels.forEach(panel => {
    const id  = panel.id; // event-jueves | event-viernes | event-sabado
    const key = id?.replace('event-', '');
    const day = DAY_MAP[key];
    if (day === undefined) return;

    const slot = panel.querySelector('.event-countdown');
    if (!slot) return;

    const target = getNextEventDate(day);
    const text   = formatCountdown(target);

    // Icono + texto
    slot.textContent = '';
    const icon = document.createElement('span');
    icon.textContent  = '⏳ ';
    icon.style.marginRight = '4px';
    slot.appendChild(icon);
    slot.appendChild(document.createTextNode(text));
  });
}

/* ====================================================
 *  AUTOPLAY
 * ==================================================== */
function startAutoplay() {
  clearAutoplay();
  autoplayTimer = setInterval(() => {
    if (isAnimating) return;
    const next = (currentIndex + 1) % tabs.length;
    switchToPanel(next);
  }, AUTOPLAY_INTERVAL);
}

function clearAutoplay() {
  if (autoplayTimer) {
    clearInterval(autoplayTimer);
    autoplayTimer = null;
  }
}

function resetAutoplay() {
  clearAutoplay();
  startAutoplay();
}

/* ====================================================
 *  ACCIONES DE BOTONES
 * ==================================================== */

/** Abre WhatsApp con mensaje pre-formateado */
function openWhatsApp(eventName) {
  const msg = encodeURIComponent(
    `¡Hola! 🍔🎶 Me gustaría reservar una mesa para el evento *${eventName || 'esta semana'}* en La Capital Gastro Bar. ¿Tienen disponibilidad?`,
  );
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Muestra un toast de confirmación */
function showRemindToast(eventName) {
  // Eliminar toast previo si existe
  const existing = document.querySelector('.billboard-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'billboard-toast';
  toast.textContent = `🔔 ¡Te recordaremos el evento "${eventName || 'próximo'}"!`;

  // Estilos del toast
  Object.assign(toast.style, {
    position:      'fixed',
    bottom:        '2rem',
    left:          '50%',
    transform:     'translateX(-50%) translateY(20px)',
    background:    'linear-gradient(135deg, rgba(30,30,30,0.95), rgba(50,50,50,0.95))',
    color:         '#fff',
    padding:       '0.9rem 1.8rem',
    borderRadius:  '12px',
    fontSize:      '0.95rem',
    fontWeight:    '500',
    boxShadow:     '0 8px 32px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.08)',
    backdropFilter:'blur(12px)',
    zIndex:        '9999',
    pointerEvents: 'none',
    opacity:       '0',
    border:        '1px solid rgba(245,166,35,0.3)',
  });

  document.body.appendChild(toast);

  // Animación de entrada y salida
  gsap.timeline()
    .to(toast, {
      opacity: 1,
      y: 0,
      duration: 0.45,
      ease: 'back.out(1.6)',
    })
    .to(toast, {
      opacity: 0,
      y: -15,
      duration: 0.35,
      ease: 'power2.in',
      delay: 2.8,
      onComplete: () => toast.remove(),
    });
}
