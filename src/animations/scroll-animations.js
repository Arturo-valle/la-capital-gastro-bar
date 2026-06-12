/* src/animations/scroll-animations.js
 * ============================================================
 * Animaciones Premium de Scroll — La Capital Gastro Bar
 * 
 * Animaciones avanzadas ScrollTrigger con parallax, reveals 
 * cinemáticos y transiciones de fondo sincronizadas.
 * Complementa las animaciones básicas de main.js.
 * ============================================================
 */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Inicializar todas las animaciones avanzadas de scroll.
 * Debe llamarse después del DOMContentLoaded.
 */
export function initScrollAnimations() {
  // Horizontal parallax en las marquesinas (complemento a initDynamicMarquees)
  initMarqueeParallax();
  
  // Reveal cinemático para las tarjetas de eventos
  initEventCardsReveal();
  
  // Parallax en la sección hero
  initHeroParallax();
  
  // Sticky section transitions (transiciones pegajosas entre secciones)
  initSectionTransitions();
  
  // Animación de la sección de historia con scroll scrubbing
  initHistoryScrollScrub();
  
  // Reveal de los badges/features con rotación 3D
  initFeatureBadges3DReveal();
  
  // Footer reveal cinemático
  initFooterReveal();
}


/* ====================================================
 *  HERO PARALLAX
 * ==================================================== */
function initHeroParallax() {
  const heroSection = document.getElementById('hero');
  const heroContent = document.querySelector('.hero-content');
  const heroCanvas = document.getElementById('hero-canvas-container');
  const scrollIndicator = document.querySelector('.scroll-indicator');

  if (!heroSection) return;

  // Parallax: el contenido se mueve más lento que el scroll
  if (heroContent) {
    gsap.to(heroContent, {
      scrollTrigger: {
        trigger: heroSection,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.8,
      },
      y: -120,
      opacity: 0.2,
      scale: 0.92,
      ease: 'none'
    });
  }

  // Canvas 3D se aleja al hacer scroll
  if (heroCanvas) {
    gsap.to(heroCanvas, {
      scrollTrigger: {
        trigger: heroSection,
        start: 'top top',
        end: '80% top',
        scrub: 1,
      },
      y: 80,
      scale: 0.85,
      rotateX: 8,
      opacity: 0.4,
      ease: 'none'
    });
  }

  // Scroll indicator desaparece rápido
  if (scrollIndicator) {
    gsap.to(scrollIndicator, {
      scrollTrigger: {
        trigger: heroSection,
        start: '10% top',
        end: '25% top',
        scrub: true,
      },
      y: 30,
      opacity: 0,
      ease: 'none'
    });
  }
}


/* ====================================================
 *  MARQUEE PARALLAX (rotación 3D al pasar)
 * ==================================================== */
function initMarqueeParallax() {
  const marqueeSection = document.querySelector('.marquees-section');
  if (!marqueeSection) return;

  // Efecto de rotación perspectiva 3D al entrar/salir
  gsap.fromTo(marqueeSection, 
    {
      rotateX: 4,
      transformPerspective: 800,
      opacity: 0.6
    },
    {
      scrollTrigger: {
        trigger: marqueeSection,
        start: 'top 90%',
        end: 'bottom 10%',
        scrub: 1.5,
      },
      rotateX: -2,
      opacity: 1,
      ease: 'none'
    }
  );
}


/* ====================================================
 *  EVENT CARDS REVEAL (Sección Cartelera)
 * ==================================================== */
function initEventCardsReveal() {
  const eventCards = document.querySelectorAll('.event-card');
  if (eventCards.length === 0) return;

  eventCards.forEach((card, index) => {
    // Cada carta entra con un delay escalonado
    gsap.fromTo(card,
      {
        opacity: 0,
        y: 80,
        rotateY: index % 2 === 0 ? -8 : 8,
        scale: 0.9,
        transformPerspective: 1200
      },
      {
        scrollTrigger: {
          trigger: card,
          start: 'top 88%',
          end: 'top 60%',
          scrub: false,
          toggleActions: 'play none none none'
        },
        opacity: 1,
        y: 0,
        rotateY: 0,
        scale: 1,
        duration: 1.0,
        delay: index * 0.15,
        ease: 'power3.out',
      }
    );

    // Glow al pasar al centro del viewport
    const dateEl = card.querySelector('.event-date');
    if (dateEl) {
      gsap.fromTo(dateEl,
        { scale: 0.6, opacity: 0 },
        {
          scrollTrigger: {
            trigger: card,
            start: 'top 85%',
            toggleActions: 'play none none none'
          },
          scale: 1,
          opacity: 1,
          duration: 0.6,
          delay: index * 0.15 + 0.3,
          ease: 'back.out(2.5)',
        }
      );
    }
  });
}


/* ====================================================
 *  SECTION TRANSITIONS (Fondo dinámico + separadores)
 * ==================================================== */
function initSectionTransitions() {
  // Crear separadores visuales entre secciones (línea de fuego)
  const sections = document.querySelectorAll('section');
  
  sections.forEach((section) => {
    const header = section.querySelector('.section-header');
    if (!header) return;

    // El tag de la sección aparece con un efecto de "typewriter"
    const tag = header.querySelector('.section-tag');
    if (tag) {
      gsap.fromTo(tag,
        { 
          opacity: 0, 
          x: -30, 
          clipPath: 'inset(0 100% 0 0)' 
        },
        {
          scrollTrigger: {
            trigger: tag,
            start: 'top 88%',
            toggleActions: 'play none none none'
          },
          opacity: 1,
          x: 0,
          clipPath: 'inset(0 0% 0 0)',
          duration: 0.8,
          ease: 'power3.out'
        }
      );
    }

    // El subtítulo aparece con fade + slide sutil
    const subtitle = header.querySelector('.section-subtitle');
    if (subtitle) {
      gsap.fromTo(subtitle,
        { opacity: 0, y: 20 },
        {
          scrollTrigger: {
            trigger: subtitle,
            start: 'top 90%',
            toggleActions: 'play none none none'
          },
          opacity: 1,
          y: 0,
          duration: 0.7,
          delay: 0.3,
          ease: 'power2.out'
        }
      );
    }
  });
}


/* ====================================================
 *  HISTORY SCROLL SCRUB (Revelado progresivo de texto)
 * ==================================================== */
function initHistoryScrollScrub() {
  const historySection = document.getElementById('history');
  if (!historySection) return;

  const paragraphs = historySection.querySelectorAll('.history-p');
  
  paragraphs.forEach((p, i) => {
    // Cada párrafo se revela progresivamente al hacer scroll
    gsap.fromTo(p,
      {
        opacity: 0.15,
        y: 30,
        filter: 'blur(3px)'
      },
      {
        scrollTrigger: {
          trigger: p,
          start: 'top 80%',
          end: 'top 50%',
          scrub: 0.5,
        },
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        ease: 'none'
      }
    );
  });
}


/* ====================================================
 *  FEATURE BADGES 3D REVEAL
 * ==================================================== */
function initFeatureBadges3DReveal() {
  const badges = document.querySelectorAll('.feature-badge');
  if (badges.length === 0) return;

  badges.forEach((badge, i) => {
    // Rotación 3D con desvanecimiento al entrar en viewport
    gsap.fromTo(badge,
      {
        opacity: 0,
        rotateX: 45,
        rotateY: i % 2 === 0 ? -15 : 15,
        z: -80,
        transformPerspective: 1000,
        scale: 0.7
      },
      {
        scrollTrigger: {
          trigger: badge,
          start: 'top 88%',
          toggleActions: 'play none none none'
        },
        opacity: 1,
        rotateX: 0,
        rotateY: 0,
        z: 0,
        scale: 1,
        duration: 0.9,
        delay: i * 0.12,
        ease: 'back.out(1.4)',
      }
    );

    // Icono del badge con efecto de rebote
    const icon = badge.querySelector('.badge-icon');
    if (icon) {
      gsap.fromTo(icon,
        { scale: 0, rotate: -45 },
        {
          scrollTrigger: {
            trigger: badge,
            start: 'top 85%',
            toggleActions: 'play none none none'
          },
          scale: 1,
          rotate: 0,
          duration: 0.7,
          delay: i * 0.12 + 0.3,
          ease: 'elastic.out(1, 0.5)',
        }
      );
    }
  });
}


/* ====================================================
 *  FOOTER REVEAL CINEMÁTICO
 * ==================================================== */
function initFooterReveal() {
  const footer = document.getElementById('main-footer');
  if (!footer) return;

  const footerCols = footer.querySelectorAll('.footer-col');
  const footerBottom = footer.querySelector('.footer-bottom');

  // Columnas del footer entran en stagger
  if (footerCols.length > 0) {
    gsap.fromTo(footerCols,
      { opacity: 0, y: 40 },
      {
        scrollTrigger: {
          trigger: footer,
          start: 'top 85%',
          toggleActions: 'play none none none'
        },
        opacity: 1,
        y: 0,
        duration: 0.8,
        stagger: 0.15,
        ease: 'power3.out'
      }
    );
  }

  // Footer bottom con línea separadora animada
  if (footerBottom) {
    gsap.fromTo(footerBottom,
      { opacity: 0, y: 20 },
      {
        scrollTrigger: {
          trigger: footerBottom,
          start: 'top 95%',
          toggleActions: 'play none none none'
        },
        opacity: 1,
        y: 0,
        duration: 0.6,
        delay: 0.5,
        ease: 'power2.out'
      }
    );
  }
}
