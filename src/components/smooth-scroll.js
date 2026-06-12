/* src/components/smooth-scroll.js */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let lenisInstance = null;

export function initSmoothScroll() {
  // Evitar inicializar múltiples veces
  if (lenisInstance) return lenisInstance;

  // Detección de preferencia de movimiento reducido del sistema
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    console.log('Movimiento reducido detectado. Smooth scroll desactivado.');
    return null;
  }

  // Inicializar Lenis
  lenisInstance = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // exp easing
    direction: 'vertical',
    gestureDirection: 'vertical',
    smoothParagraphs: true,
    smoothTouch: false, // Desactivado para móviles para rendimiento y control nativo
    touchMultiplier: 2,
    infinite: false,
  });

  // Conectar Lenis a ScrollTrigger de GSAP
  lenisInstance.on('scroll', ScrollTrigger.update);

  // Integración con el Ticker de GSAP
  gsap.ticker.add((time) => {
    lenisInstance.raf(time * 1000);
  });

  // Configurar lag smoothing en GSAP
  gsap.ticker.lagSmoothing(0);

  // Manejar clicks en anchor links locales para transiciones suaves
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      
      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        // En mobile cerramos el nav primero (si existe una clase)
        const mobileMenu = document.querySelector('.nav-menu-mobile');
        if (mobileMenu && mobileMenu.classList.contains('open')) {
          const menuToggle = document.getElementById('menu-toggle');
          if (menuToggle) menuToggle.click();
        }
        
        // Hacer scroll con Lenis
        lenisInstance.scrollTo(targetElement, {
          offset: -80, // Compensar el header fijo
          duration: 1.5,
          immediate: false
        });
      }
    });
  });

  return lenisInstance;
}

export function getLenis() {
  return lenisInstance;
}
