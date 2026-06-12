/* src/components/menu-cards.js */
import { gsap } from 'gsap';

export function initMenuCards() {
  const cards = document.querySelectorAll('.menu-card');

  if (cards.length === 0) return;

  cards.forEach(card => {
    const imgContainer = card.querySelector('.card-img-container');
    const imgPlaceholder = card.querySelector('.card-img-placeholder');

    // Efecto Tilt 3D
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left; // posición x del mouse en la tarjeta
      const y = e.clientY - rect.top;  // posición y del mouse en la tarjeta

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      // Calcular grados de rotación (límite máximo: 12deg)
      const rotateX = ((centerY - y) / centerY) * 12;
      const rotateY = ((x - centerX) / centerX) * 12;

      // Aplicar transformación 3D
      gsap.to(card, {
        rotateX: rotateX,
        rotateY: rotateY,
        transformPerspective: 1000,
        ease: 'power2.out',
        duration: 0.3
      });

      // Efecto sutil de desplazamiento de la imagen
      if (imgPlaceholder) {
        const moveX = ((x - centerX) / centerX) * 15;
        const moveY = ((y - centerY) / centerY) * 15;
        gsap.to(imgPlaceholder, {
          x: moveX,
          y: moveY,
          duration: 0.35,
          ease: 'power2.out'
        });
      }

      // Efecto de brillo de luz dinámico
      let shine = card.querySelector('.card-shine');
      if (!shine) {
        shine = document.createElement('div');
        shine.className = 'card-shine';
        shine.style.position = 'absolute';
        shine.style.top = '0';
        shine.style.left = '0';
        shine.style.width = '100%';
        shine.style.height = '100%';
        shine.style.pointerEvents = 'none';
        shine.style.zIndex = '3';
        shine.style.borderRadius = 'inherit';
        shine.style.background = 'radial-gradient(circle at 0% 0%, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 80%)';
        card.appendChild(shine);
      }

      // Mover el punto focal del brillo
      const pctX = (x / rect.width) * 100;
      const pctY = (y / rect.height) * 100;
      shine.style.background = `radial-gradient(circle at ${pctX}% ${pctY}%, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 65%)`;
    });

    // Resetear transformaciones cuando el mouse sale
    card.addEventListener('mouseleave', () => {
      gsap.to(card, {
        rotateX: 0,
        rotateY: 0,
        scale: 1,
        ease: 'power3.out',
        duration: 0.6
      });

      if (imgPlaceholder) {
        gsap.to(imgPlaceholder, {
          x: 0,
          y: 0,
          duration: 0.5,
          ease: 'power3.out'
        });
      }

      const shine = card.querySelector('.card-shine');
      if (shine) {
        gsap.to(shine, {
          opacity: 0,
          duration: 0.5,
          onComplete: () => shine.remove()
        });
      }
    });

    card.addEventListener('mouseenter', () => {
      const shine = card.querySelector('.card-shine');
      if (shine) {
        shine.style.opacity = '1';
      }
    });
  });

  // Integrar filtros de categoría del menú interactivo si existen
  initMenuFilters();
}

function initMenuFilters() {
  const filterBtns = document.querySelectorAll('.menu-filter-btn');
  const cards = document.querySelectorAll('.menu-card');

  if (filterBtns.length === 0 || cards.length === 0) return;

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      // Activar clase activa en botón
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.dataset.filter;

      // Animación de barajado (shuffle) con GSAP
      const timeline = gsap.timeline();

      cards.forEach(card => {
        const isMatch = filter === 'all' || card.dataset.category === filter;

        if (isMatch) {
          card.style.display = 'flex';
          timeline.fromTo(card, 
            { opacity: 0, scale: 0.9, y: 20 },
            { 
              opacity: 1, 
              scale: 1, 
              y: 0, 
              duration: 0.5, 
              stagger: 0.08,
              ease: 'power3.out'
            },
            '-=0.45'
          );
        } else {
          gsap.to(card, {
            opacity: 0,
            scale: 0.9,
            y: -20,
            duration: 0.3,
            ease: 'power2.in',
            onComplete: () => {
              card.style.display = 'none';
            }
          });
        }
      });
    });
  });
}
