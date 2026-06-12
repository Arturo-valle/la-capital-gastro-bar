/* src/components/custom-cursor.js */
import { gsap } from 'gsap';

export function initCustomCursor() {
  const cursor = document.getElementById('custom-cursor');
  const glow = document.getElementById('cursor-glow');
  const feTurbulence = document.querySelector('#flame-distortion feTurbulence');

  if (!cursor || !glow) {
    console.warn('Elementos del cursor personalizado no encontrados en el DOM.');
    return;
  }

  // Desactivar en mobile
  if (window.innerWidth <= 1024) {
    cursor.style.display = 'none';
    glow.style.display = 'none';
    return;
  }

  let mouseX = 0;
  let mouseY = 0;
  let cursorX = 0;
  let cursorY = 0;
  let glowX = 0;
  let glowY = 0;

  // Variables de velocidad y estiramiento
  let lastMouseX = 0;
  let lastMouseY = 0;
  let speed = 0;
  let angle = 0;
  let scaleX = 1;
  let scaleY = 1;
  let seed = 0;

  // Escuchar posición del mouse
  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    
    // Mostrar en el primer movimiento
    cursor.style.opacity = '1';
    glow.style.opacity = '1';
  });

  // Salir/entrar de la ventana
  document.addEventListener('mouseleave', () => {
    cursor.style.opacity = '0';
    glow.style.opacity = '0';
  });

  document.addEventListener('mouseenter', () => {
    cursor.style.opacity = '1';
    glow.style.opacity = '1';
  });

  // Animación del cursor en el ticker
  function updateCursor() {
    // Calcular velocidad
    const dx = mouseX - lastMouseX;
    const dy = mouseY - lastMouseY;
    speed = Math.sqrt(dx * dx + dy * dy);
    
    // Calcular ángulo de movimiento para el estiramiento (flama con viento)
    if (speed > 1) {
      angle = Math.atan2(dy, dx) * (180 / Math.PI);
    }

    lastMouseX = mouseX;
    lastMouseY = mouseY;

    // Lerp rápido para el punto central
    cursorX += (mouseX - cursorX) * 0.25;
    cursorY += (mouseY - cursorY) * 0.25;
    cursor.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;

    // Resorte/Spring sutil para el glow (flama)
    if (glow.classList.contains('hover-magnetic')) {
      // El magnetismo controla su posición desde la lógica de eventos
    } else {
      glowX += (mouseX - glowX) * 0.1;
      glowY += (mouseY - glowY) * 0.1;

      // Estirar según velocidad
      const maxStretch = 1.4;
      const stretchFactor = Math.min(speed * 0.035, maxStretch);
      scaleX = 1 + stretchFactor;
      scaleY = 1 - stretchFactor * 0.45;

      glow.style.transform = `translate3d(${glowX}px, ${glowY}px, 0) rotate(${angle}deg) scale(${scaleX}, ${scaleY})`;
    }

    // Variar semilla del filtro de distorsión SVG para que la llama fluctúe de forma orgánica
    seed += (speed * 0.05 + 0.65);
    if (feTurbulence) {
      feTurbulence.setAttribute('seed', Math.floor(seed) % 100);
    }

    requestAnimationFrame(updateCursor);
  }
  
  updateCursor();

  // Crear chispas de brasa al hacer click
  window.addEventListener('click', (e) => {
    createClickParticles(e.clientX, e.clientY);
  });

  // Lógica de chispas
  function createClickParticles(x, y) {
    const particleCount = 8;
    const container = document.body;
    
    for (let i = 0; i < particleCount; i++) {
      const p = document.createElement('div');
      p.className = 'click-spark';
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.position = 'fixed';
      p.style.pointerEvents = 'none';
      p.style.zIndex = '999997';
      p.style.width = `${gsap.utils.random(4, 8)}px`;
      p.style.height = p.style.width;
      p.style.borderRadius = '50%';
      p.style.background = 'linear-gradient(135deg, #f14d1c, #e6aa25)';
      p.style.boxShadow = '0 0 8px rgba(241, 77, 28, 0.8)';
      
      container.appendChild(p);

      // Física de caída con GSAP
      const angleRad = gsap.utils.random(0, Math.PI * 2);
      const velocity = gsap.utils.random(50, 150);
      const targetX = Math.cos(angleRad) * velocity;
      const targetY = Math.sin(angleRad) * velocity + 100; // sumamos caída por gravedad

      gsap.to(p, {
        x: targetX,
        y: targetY,
        opacity: 0,
        scale: 0.1,
        duration: gsap.utils.random(0.6, 1.2),
        ease: 'power2.out',
        onComplete: () => p.remove()
      });
    }
  }

  // Orquestación del magnetismo para elementos interactivos
  const addHoverListeners = () => {
    const interactiveElements = document.querySelectorAll(
      'a, button, .topping-btn, .menu-card, .size-btn, .tab-btn, .event-rsvp-btn, .event-remind-btn, .close-btn, .delete-item-btn'
    );
    
    interactiveElements.forEach(el => {
      if (el.dataset.hasCursorListener) return;
      el.dataset.hasCursorListener = 'true';

      el.addEventListener('mouseenter', () => {
        cursor.classList.add('hover');
        glow.classList.add('hover');

        const isCTA = el.classList.contains('cta-btn') || 
                      el.classList.contains('primary-btn') || 
                      el.classList.contains('tab-btn') || 
                      el.classList.contains('submit-order-btn') ||
                      el.classList.contains('checkout-btn') ||
                      el.classList.contains('event-rsvp-btn') ||
                      el.classList.contains('event-remind-btn') ||
                      el.classList.contains('icon-btn');

        if (isCTA) {
          glow.classList.add('hover-magnetic');
          const rect = el.getBoundingClientRect();
          const borderR = window.getComputedStyle(el).borderRadius;

          gsap.to(glow, {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
            width: rect.width + 12,
            height: rect.height + 12,
            borderRadius: borderR,
            borderColor: 'var(--primary)',
            background: 'rgba(241, 77, 28, 0.05)',
            duration: 0.35,
            ease: 'power3.out'
          });

          // Un pequeño efecto magnético sobre el botón real
          gsap.to(el, {
            scale: 1.03,
            duration: 0.25,
            ease: 'power2.out'
          });
        }
      });

      el.addEventListener('mouseleave', () => {
        cursor.classList.remove('hover');
        glow.classList.remove('hover');
        
        const isCTA = el.classList.contains('cta-btn') || 
                      el.classList.contains('primary-btn') || 
                      el.classList.contains('tab-btn') || 
                      el.classList.contains('submit-order-btn') ||
                      el.classList.contains('checkout-btn') ||
                      el.classList.contains('event-rsvp-btn') ||
                      el.classList.contains('event-remind-btn') ||
                      el.classList.contains('icon-btn');

        if (isCTA) {
          glow.classList.remove('hover-magnetic');
          gsap.to(glow, {
            width: 36,
            height: 36,
            borderRadius: '50%',
            borderColor: 'var(--secondary)',
            background: 'radial-gradient(circle, rgba(229, 169, 59, 0.18) 0%, rgba(230, 48, 20, 0.05) 50%, rgba(0,0,0,0) 100%)',
            duration: 0.35,
            ease: 'power3.out'
          });

          gsap.to(el, {
            scale: 1,
            x: 0,
            y: 0,
            duration: 0.35,
            ease: 'power3.out'
          });
        }
      });

      // Efecto magnético sutil al moverse sobre elementos CTA
      el.addEventListener('mousemove', (e) => {
        const isCTA = el.classList.contains('cta-btn') || 
                      el.classList.contains('primary-btn') || 
                      el.classList.contains('tab-btn') || 
                      el.classList.contains('submit-order-btn') ||
                      el.classList.contains('checkout-btn') ||
                      el.classList.contains('icon-btn');

        if (isCTA) {
          const rect = el.getBoundingClientRect();
          const elCenterX = rect.left + rect.width / 2;
          const elCenterY = rect.top + rect.height / 2;
          
          // Calcular offset
          const pullX = (e.clientX - elCenterX) * 0.25;
          const pullY = (e.clientY - elCenterY) * 0.25;

          gsap.to(el, {
            x: pullX,
            y: pullY,
            duration: 0.2,
            ease: 'power2.out'
          });

          gsap.to(glow, {
            x: elCenterX + pullX * 1.5,
            y: elCenterY + pullY * 1.5,
            duration: 0.25,
            ease: 'power2.out'
          });
        }
      });
    });
  };

  addHoverListeners();

  // Exponer para relanzar si se añaden nuevos elementos interactivos de forma dinámica (ej. al actualizar carrito)
  window.refreshCursorListeners = addHoverListeners;
}
