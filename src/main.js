// src/main.js — Orquestador Principal
import './style.css';

// ══════════════════════════════════════════
// IMPORTACIONES DE MÓDULOS
// ══════════════════════════════════════════

// Three.js e inicializadores de escenas 3D
import { initBurgerHero } from './three/burger-hero.js';
import { initBurgerBuilder } from './three/burger-builder.js';

// Componentes de UI modulares
import { initPreloader } from './components/preloader.js';
import { initSmoothScroll } from './components/smooth-scroll.js';
import { initCustomCursor } from './components/custom-cursor.js';
import { initMenuCards } from './components/menu-cards.js';
import { initEventsBillboard } from './components/event-billboard.js';
import { initMusicPlayer } from './components/music-player.js';

// Animaciones avanzadas de scroll
import { initScrollAnimations } from './animations/scroll-animations.js';

// Lógica del Carrito y del Constructor
import {
  addToCart,
  removeFromCart,
  updateQuantity,
  getCart,
  getCartTotal,
  getCartCount,
  onCartChange,
  formatCurrency,
  clearCart
} from './logic/cart.js';

import {
  setSize,
  toggleTopping,
  getState,
  getBurgerPrice,
  resetBuilder,
  onBuilderChange
} from './logic/builder-state.js';

// GSAP y ScrollTrigger
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Instancias activas de Three.js para limpieza si es necesario
let heroSceneInstance = null;
let builderSceneInstance = null;

// ==========================================
// 1. INICIALIZACIÓN DE ESCENAS 3D (WebGL)
// ==========================================
function setup3DScenes() {
  try {
    heroSceneInstance = initBurgerHero();
    builderSceneInstance = initBurgerBuilder();
  } catch (error) {
    console.error('Error al inicializar las escenas 3D de Three.js:', error);
  }
}

// ==========================================
// 2. CONTROL DEL DRAWER DEL CARRITO
// ==========================================
const cartDrawer = document.getElementById('cart-drawer');
const cartToggleBtn = document.getElementById('cart-toggle-btn');
const cartCloseBtn = document.getElementById('cart-close-btn');
const cartDrawerOverlay = document.getElementById('cart-drawer-overlay');

function openCart() {
  if (cartDrawer) {
    cartDrawer.classList.add('open');
  }
}

function closeCart() {
  if (cartDrawer) {
    cartDrawer.classList.remove('open');
  }
}

if (cartToggleBtn) cartToggleBtn.addEventListener('click', openCart);
if (cartCloseBtn) cartCloseBtn.addEventListener('click', closeCart);
if (cartDrawerOverlay) cartDrawerOverlay.addEventListener('click', closeCart);

// ==========================================
// 3. RENDERIZADO DEL CARRITO EN LA UI
// ==========================================
const cartItemsContainer = document.getElementById('cart-items-container');
const cartBadge = document.getElementById('cart-badge');
const cartSubtotalDisplay = document.getElementById('cart-subtotal-display');
const checkoutBtn = document.getElementById('checkout-btn');

// Diccionario para mostrar nombres legibles de toppings en el carrito
const TOPPING_NAMES = {
  cheddar: 'Queso Cheddar Fundido',
  tocino: 'Tocino Crujiente Premium',
  bacon: 'Tocino Crujiente Premium',
  'cebolla caramelizada': 'Cebolla Caramelizada',
  cebolla: 'Cebolla Caramelizada',
  pepinillos: 'Pepinillos en Encurtido',
  pickles: 'Pepinillos en Encurtido',
  jalapenos: 'Jalapeños en Rodajas',
  'jalapeños': 'Jalapeños en Rodajas',
  'huevo frito': 'Huevo Frito de Corral',
  huevo: 'Huevo Frito de Corral'
};

function renderCart(cartList) {
  // 1. Actualizar el Badge del Header
  const totalCount = getCartCount();
  if (cartBadge) {
    cartBadge.textContent = totalCount;
    if (totalCount > 0) {
      cartBadge.classList.add('pop');
      setTimeout(() => cartBadge.classList.remove('pop'), 300);
    }
  }

  // 2. Actualizar el Subtotal
  const subtotal = getCartTotal();
  if (cartSubtotalDisplay) {
    cartSubtotalDisplay.textContent = formatCurrency(subtotal);
  }

  // 3. Habilitar/Deshabilitar botón de finalizar
  if (checkoutBtn) {
    if (totalCount > 0) {
      checkoutBtn.removeAttribute('disabled');
    } else {
      checkoutBtn.setAttribute('disabled', 'true');
    }
  }

  // 4. Renderizar productos del carrito
  if (!cartItemsContainer) return;

  if (cartList.length === 0) {
    cartItemsContainer.innerHTML = `
      <div class="cart-empty-message">
        <p>Tu carrito está vacío.</p>
        <p class="sub">¡Prueba a crear tu propia burger en nuestro Laboratorio!</p>
      </div>
    `;
    return;
  }

  let htmlContent = '<div class="cart-items-list">';
  cartList.forEach((item, index) => {
    // Si es una hamburguesa personalizada, mostrar su lista de ingredientes
    let toppingsListHtml = '';
    if (item.type === 'custom' && item.toppings && item.toppings.length > 0) {
      const ingredientNames = item.toppings.map(t => TOPPING_NAMES[t] || t).join(', ');
      toppingsListHtml = `<p class="cart-item-toppings">Ingredientes: ${ingredientNames}</p>`;
    } else if (item.type === 'custom') {
      toppingsListHtml = `<p class="cart-item-toppings">Ingredientes: Sólo pan y carne base</p>`;
    }

    const itemPriceTotal = item.price * item.quantity;

    htmlContent += `
      <div class="cart-item">
        <div class="cart-item-info">
          <h4 class="cart-item-name">${item.name}</h4>
          ${toppingsListHtml}
          <div class="cart-item-price-unit">${formatCurrency(item.price)} c/u</div>
        </div>
        <div class="cart-item-actions">
          <div class="quantity-controller">
            <button class="qty-btn minus" data-index="${index}">-</button>
            <span class="qty-number">${item.quantity}</span>
            <button class="qty-btn plus" data-index="${index}">+</button>
          </div>
          <div class="cart-item-total-price">${formatCurrency(itemPriceTotal)}</div>
          <button class="delete-item-btn" data-index="${index}" aria-label="Eliminar elemento">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        </div>
      </div>
    `;
  });
  htmlContent += '</div>';

  cartItemsContainer.innerHTML = htmlContent;

  // Añadir eventos a los botones generados
  const minusButtons = cartItemsContainer.querySelectorAll('.qty-btn.minus');
  const plusButtons = cartItemsContainer.querySelectorAll('.qty-btn.plus');
  const deleteButtons = cartItemsContainer.querySelectorAll('.delete-item-btn');

  minusButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const currentBtn = e.currentTarget;
      const idx = parseInt(currentBtn.dataset.index);
      const controller = currentBtn.closest('.quantity-controller');
      const qtyNum = controller ? controller.querySelector('.qty-number') : null;
      
      // Animar encogimiento y rebote elástico en el número
      if (qtyNum) {
        gsap.timeline()
          .to(qtyNum, { scale: 0.7, duration: 0.1, ease: 'power2.out' })
          .to(qtyNum, { scale: 1, duration: 0.2, ease: 'elastic.out(1.2, 0.5)' });
      }
      
      // Si la cantidad es 1, al reducir a 0 el artículo desaparecerá, animamos la salida primero
      const currentQty = parseInt(qtyNum ? qtyNum.textContent : '1');
      if (currentQty === 1) {
        const cartItem = currentBtn.closest('.cart-item');
        if (cartItem) {
          gsap.to(cartItem, {
            x: -120,
            opacity: 0,
            height: 0,
            paddingTop: 0,
            paddingBottom: 0,
            marginTop: 0,
            marginBottom: 0,
            duration: 0.35,
            ease: 'power3.inOut',
            onComplete: () => {
              updateQuantity(idx, -1);
            }
          });
          return;
        }
      }
      
      updateQuantity(idx, -1);
    });
  });

  plusButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const currentBtn = e.currentTarget;
      const idx = parseInt(currentBtn.dataset.index);
      const controller = currentBtn.closest('.quantity-controller');
      const qtyNum = controller ? controller.querySelector('.qty-number') : null;
      
      // Animar expansión y rebote elástico en el número
      if (qtyNum) {
        gsap.timeline()
          .to(qtyNum, { scale: 1.35, duration: 0.1, ease: 'power2.out' })
          .to(qtyNum, { scale: 1, duration: 0.2, ease: 'elastic.out(1.2, 0.5)' });
      }
      
      updateQuantity(idx, 1);
    });
  });

  deleteButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const currentBtn = e.currentTarget;
      const idx = parseInt(currentBtn.dataset.index);
      const cartItem = currentBtn.closest('.cart-item');
      
      if (cartItem) {
        // Deslizar suavemente a la derecha, encoger altura y desvanecer antes de borrar del estado
        gsap.to(cartItem, {
          x: 120,
          opacity: 0,
          height: 0,
          paddingTop: 0,
          paddingBottom: 0,
          marginTop: 0,
          marginBottom: 0,
          duration: 0.35,
          ease: 'power3.inOut',
          onComplete: () => {
            removeFromCart(idx);
          }
        });
      } else {
        removeFromCart(idx);
      }
    });
  });
}

// Suscribirse a cambios del carrito
onCartChange(renderCart);

// ==========================================
// 4. CONTROLADORES DEL MENÚ DE HAMBURGUESAS ESTÁTICO (Con Delegación de Eventos)
// ==========================================
document.addEventListener('click', (e) => {
  const btnEl = e.target.closest('.menu-add');
  if (btnEl) {
    const id = btnEl.dataset.id;
    const name = btnEl.dataset.name;
    const price = parseFloat(btnEl.dataset.price);

    addToCart({
      type: 'menu',
      id: id,
      name: name,
      price: price,
      quantity: 1
    });

    // Mostrar feedback visual en el botón y animar con GSAP
    const originalText = btnEl.innerHTML;
    btnEl.innerHTML = '¡Añadido! 🔥';
    btnEl.classList.add('added');

    gsap.timeline()
      .to(btnEl, { scale: 0.9, duration: 0.08, ease: 'power2.out' })
      .to(btnEl, { scale: 1.05, duration: 0.12, ease: 'power2.out' })
      .to(btnEl, { scale: 1, duration: 0.25, ease: 'elastic.out(1.2, 0.5)' });

    setTimeout(() => {
      btnEl.innerHTML = originalText;
      btnEl.classList.remove('added');
    }, 1200);
  }
});

// ==========================================
// 5. CONTROLADORES DEL CREADOR DE HAMBURGUESAS (LABORATORIO)
// ==========================================
const sizeButtons = document.querySelectorAll('.size-btn');
const toppingButtons = document.querySelectorAll('.topping-btn');
const builderPriceDisplay = document.getElementById('builder-price-display');
const builderAddToCartBtn = document.getElementById('builder-add-to-cart');

// Manejar cambios de tamaño en el builder
sizeButtons.forEach(btn => {
  btn.addEventListener('click', (e) => {
    const currentBtn = e.currentTarget;
    const size = currentBtn.dataset.size;
    
    // Cambiar en el estado lógico (el 3D se actualizará automáticamente mediante la suscripción)
    setSize(size);
  });
});

// Manejar ingredientes en el builder
toppingButtons.forEach(btn => {
  btn.addEventListener('click', (e) => {
    const currentBtn = e.currentTarget;
    const topping = currentBtn.dataset.topping;
    
    // Cambiar en el estado lógico (el 3D manejará las físicas en su suscripción)
    toggleTopping(topping);
  });
});

// Sincronizar el estado del constructor con la interfaz de usuario
onBuilderChange((builderState) => {
  // 1. Actualizar Botones de Tamaño
  sizeButtons.forEach(btn => {
    if (btn.dataset.size === builderState.size) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // 2. Actualizar Botones de Ingredientes
  toppingButtons.forEach(btn => {
    const toppingId = btn.dataset.topping;
    if (builderState.toppings.includes(toppingId)) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // 3. Actualizar Visualización de Precio
  const currentPrice = getBurgerPrice();
  if (builderPriceDisplay) {
    builderPriceDisplay.textContent = formatCurrency(currentPrice);
  }
});

// Botón de Añadir hamburguesa personalizada al Carrito
if (builderAddToCartBtn) {
  builderAddToCartBtn.addEventListener('click', () => {
    const currentState = getState();
    const finalPrice = getBurgerPrice();
    
    // Mapeo legible del tamaño para el nombre
    const sizeLabels = { S: 'Sencilla', M: 'Doble', L: 'Triple' };
    const sizeLabel = sizeLabels[currentState.size] || currentState.size;

    addToCart({
      type: 'custom',
      name: `Burger Personalizada (${sizeLabel})`,
      size: currentState.size,
      toppings: [...currentState.toppings],
      price: finalPrice,
      quantity: 1
    });

    // Animar el botón
    const btnSpan = builderAddToCartBtn.querySelector('span');
    const originalText = btnSpan.textContent;
    btnSpan.textContent = '¡PREPARANDO EN PARRILLA! 🔥';
    builderAddToCartBtn.classList.add('success-add');
    
    setTimeout(() => {
      btnSpan.textContent = originalText;
      builderAddToCartBtn.classList.remove('success-add');
      
      // Reiniciar configurador y abrir el carrito
      resetBuilder();
      openCart();
    }, 1500);
  });
}

// Botón de checkout final
if (checkoutBtn) {
  checkoutBtn.addEventListener('click', () => {
    const cartList = getCart();
    if (cartList.length === 0) return;

    // Crear un efecto visual de éxito ficticio
    const checkoutBtnText = checkoutBtn.textContent;
    checkoutBtn.textContent = 'PROCESANDO ORDEN...';
    checkoutBtn.setAttribute('disabled', 'true');

    setTimeout(() => {
      // Vaciar el carrito reactivamente
      clearCart();
      
      // Cerrar el drawer lateral con animación
      closeCart();

      // Mostrar toast de éxito
      showToast('¡Tu pedido ha sido enviado con éxito a la cocina de La Capital! 🔥🍔');
      
      // Restaurar el botón para futuras compras
      checkoutBtn.textContent = checkoutBtnText;
    }, 1500);
  });
}

// Función auxiliar para notificaciones rápidas (Toast)
function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'success-toast glass-panel';
  toast.style.position = 'fixed';
  toast.style.bottom = '30px';
  toast.style.left = '50%';
  toast.style.transform = 'translateX(-50%) translateY(100px)';
  toast.style.opacity = '0';
  toast.style.transition = 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
  toast.style.zIndex = '99999999';
  toast.style.padding = '16px 28px';
  toast.style.border = '1px solid var(--secondary)';
  toast.style.color = 'var(--text-light)';
  toast.style.boxShadow = 'var(--shadow-glow)';
  toast.style.borderRadius = '50px';
  toast.innerHTML = `<span style="margin-right: 10px;">🎉</span> ${message}`;
  
  document.body.appendChild(toast);
  
  // Forzar reflow
  toast.offsetHeight;
  
  // Animar entrada
  toast.style.transform = 'translateX(-50%) translateY(0)';
  toast.style.opacity = '1';
  
  // Salida
  setTimeout(() => {
    toast.style.transform = 'translateX(-50%) translateY(100px)';
    toast.style.opacity = '0';
    setTimeout(() => {
      toast.remove();
    }, 500);
  }, 4500);
}

// ==========================================
// 6. ANIMACIONES DE CARGA Y SCROLL (GSAP)
// ==========================================
function setupGSAPAnimations() {
  // A. Animaciones de entrada inicial (Carga de página)
  const tl = gsap.timeline();
  
  tl.from('#main-header', {
    y: -100,
    opacity: 0,
    duration: 1.2,
    ease: 'power4.out'
  });

  tl.from('.hero-title', {
    x: -100,
    opacity: 0,
    duration: 1.0,
    ease: 'power3.out'
  }, '-=0.8');

  tl.from('.hero-description', {
    y: 50,
    opacity: 0,
    duration: 1.0,
    ease: 'power3.out'
  }, '-=0.7');

  tl.from('.hero-actions', {
    y: 50,
    opacity: 0,
    duration: 0.8,
    ease: 'power3.out'
  }, '-=0.6');

  tl.from('#hero-canvas-container', {
    opacity: 0,
    scale: 0.8,
    duration: 1.5,
    ease: 'elastic.out(1, 0.75)'
  }, '-=0.8');

  tl.from('.scroll-indicator', {
    opacity: 0,
    y: -20,
    repeat: -1,
    yoyo: true,
    duration: 0.8
  }, '-=0.3');

  // B. Scroll Reveals (ScrollTrigger)
  
  // B1. Título de la sección del menú
  gsap.from('#menu .section-header', {
    scrollTrigger: {
      trigger: '#menu',
      start: 'top 80%',
      toggleActions: 'play none none none'
    },
    y: 50,
    opacity: 0,
    duration: 0.8,
    ease: 'power2.out'
  });

  // B2. Cartas del Menú Estático (Entrada en cascada / Stagger)
  gsap.from('.menu-card', {
    scrollTrigger: {
      trigger: '.menu-grid',
      start: 'top 85%',
      toggleActions: 'play none none none'
    },
    y: 100,
    opacity: 0,
    duration: 1.0,
    stagger: 0.18,
    ease: 'power3.out'
  });

  // B3. Título del Laboratorio interactivo
  gsap.from('#builder .section-header', {
    scrollTrigger: {
      trigger: '#builder',
      start: 'top 80%',
      toggleActions: 'play none none none'
    },
    y: 50,
    opacity: 0,
    duration: 0.8,
    ease: 'power2.out'
  });

  // B4. Elementos del Laboratorio (El Canvas y los Controles deslizándose)
  gsap.from('.builder-visual', {
    scrollTrigger: {
      trigger: '.builder-grid',
      start: 'top 80%',
      toggleActions: 'play none none none'
    },
    x: -80,
    opacity: 0,
    duration: 1.2,
    ease: 'power3.out'
  });

  // gsap.from('.builder-controls', {
  gsap.from('.builder-controls', {
    scrollTrigger: {
      trigger: '.builder-grid',
      start: 'top 80%',
      toggleActions: 'play none none none'
    },
    x: 80,
    opacity: 0,
    duration: 1.2,
    ease: 'power3.out'
  });

  // B5. Sección de Historia / Filosofía
  gsap.from('#history .history-content', {
    scrollTrigger: {
      trigger: '#history',
      start: 'top 75%',
      toggleActions: 'play none none none'
    },
    x: -60,
    opacity: 0,
    duration: 1.0,
    ease: 'power2.out'
  });

  gsap.from('.feature-badge', {
    scrollTrigger: {
      trigger: '.feature-badges-grid',
      start: 'top 85%',
      toggleActions: 'play none none none'
    },
    scale: 0.8,
    opacity: 0,
    duration: 0.8,
    stagger: 0.12,
    ease: 'back.out(1.7)'
  });

  // B6. Transiciones de Fondo Fluidas y Continuas (ScrollTrigger con interpolación progresiva)
  // El color del fondo cambia paulatinamente al desplazar la pantalla con scrub amortiguado
  gsap.to('body', {
    scrollTrigger: {
      trigger: '#menu',
      start: 'top bottom',
      end: 'top center',
      scrub: 1.2,
    },
    backgroundColor: '#140f0c', // Tono brasa cálido
    ease: 'none'
  });

  gsap.to('body', {
    scrollTrigger: {
      trigger: '#builder',
      start: 'top bottom',
      end: 'top center',
      scrub: 1.2,
    },
    backgroundColor: '#0a0d14', // Carbón metalizado
    ease: 'none'
  });

  gsap.to('body', {
    scrollTrigger: {
      trigger: '#live',
      start: 'top bottom',
      end: 'top center',
      scrub: 1.2,
    },
    backgroundColor: '#080808', // Negro profundo
    ease: 'none'
  });

  gsap.to('body', {
    scrollTrigger: {
      trigger: '#history',
      start: 'top bottom',
      end: 'top center',
      scrub: 1.2,
    },
    backgroundColor: '#0b0b0c', // Retorno al carbón por defecto
    ease: 'none'
  });

  // B7. Revelaciones adicionales de texto (ScrollTrigger)
  // Título e info de Live Sports & Rock
  gsap.from('#live .section-header', {
    scrollTrigger: {
      trigger: '#live',
      start: 'top 80%',
      toggleActions: 'play none none none'
    },
    y: 40,
    opacity: 0,
    duration: 0.8,
    ease: 'power2.out'
  });

  gsap.from('.live-card', {
    scrollTrigger: {
      trigger: '.live-grid',
      start: 'top 80%',
      toggleActions: 'play none none none'
    },
    y: 50,
    opacity: 0,
    duration: 1.0,
    stagger: 0.2,
    ease: 'power3.out'
  });

  // Párrafos de Historia secuenciales (Stagger)
  gsap.from('.history-p', {
    scrollTrigger: {
      trigger: '.history-content',
      start: 'top 80%',
      toggleActions: 'play none none none'
    },
    y: 30,
    opacity: 0,
    duration: 0.8,
    stagger: 0.15,
    ease: 'power2.out'
  });
}

// ==========================================
// 7. INICIALIZADOR GENERAL DOM
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  // Inicializar Three.js e interacciones 3D
  setup3DScenes();
  
  // Configurar las animaciones y reveals de GSAP
  setupGSAPAnimations();

  // Lógica del Cursor Personalizado y Rastro de Calor con Distorsión de Llama Interactiva
  const cursor = document.getElementById('custom-cursor');
  const glow = document.getElementById('cursor-glow');
  const feTurbulence = document.querySelector('#flame-distortion feTurbulence');
  
  if (cursor && glow) {
    let mouseX = 0;
    let mouseY = 0;
    let cursorX = 0;
    let cursorY = 0;
    let glowX = 0;
    let glowY = 0;
    
    // Variables para velocidad y deformación
    let lastMouseX = 0;
    let lastMouseY = 0;
    let speed = 0;
    let angle = 0;
    let scaleX = 1;
    let scaleY = 1;
    let seed = 0;
    
    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      
      // Mostrar cursor en el primer movimiento
      cursor.style.opacity = '1';
      glow.style.opacity = '1';
    });
    
    function updateCursor() {
      // Lerp para el cursor principal (rápido)
      cursorX += (mouseX - cursorX) * 0.25;
      cursorY += (mouseY - cursorY) * 0.25;
      cursor.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;
      
      // Calcular velocidad del ratón en cada frame
      const dx = mouseX - lastMouseX;
      const dy = mouseY - lastMouseY;
      const rawSpeed = Math.sqrt(dx * dx + dy * dy);
      
      // Suavizar la velocidad (lerp)
      speed += (rawSpeed - speed) * 0.15;
      
      // Guardar posición anterior
      lastMouseX = mouseX;
      lastMouseY = mouseY;
      
      // Calcular ángulo del movimiento para orientar la "llama"
      if (rawSpeed > 0.5) {
        angle = Math.atan2(dy, dx) * (180 / Math.PI);
      }
      
      // Lerp más lento para el rastro de calor (glow)
      glowX += (mouseX - glowX) * 0.1;
      glowY += (mouseY - glowY) * 0.1;
      
      // Estirar el resplandor según la velocidad (efecto flama con viento)
      const maxStretch = 1.4;
      const stretchFactor = Math.min(speed * 0.03, maxStretch);
      scaleX = 1 + stretchFactor;
      scaleY = 1 - stretchFactor * 0.45;
      
      // Aplicar transformación con inclinación (rotación en el ángulo de movimiento)
      // Si el glow está en hover de un botón magnético, evitamos deformarlo
      if (glow.classList.contains('hover-magnetic')) {
        // El magnetismo controla su posición
      } else {
        glow.style.transform = `translate3d(${glowX}px, ${glowY}px, 0) rotate(${angle}deg) scale(${scaleX}, ${scaleY})`;
      }
      
      // Simulación de oscilación de la flama cambiando la semilla del filtro SVG
      seed += (speed * 0.06 + 0.65); // más velocidad hace que la llama fluctúe más rápido
      if (feTurbulence) {
        feTurbulence.setAttribute('seed', Math.floor(seed) % 100);
      }
      
      requestAnimationFrame(updateCursor);
    }
    updateCursor();
    
    // Agregar efectos en hover para todos los elementos interactivos e imán para el cursor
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
          
          // Magnetismo / acoplamiento en el cursor para botones destacados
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
            
            // El resplandor se acopla rodeando al botón
            gsap.to(glow, {
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2,
              width: rect.width + 16,
              height: rect.height + 16,
              borderRadius: borderR,
              borderColor: 'var(--primary)',
              background: 'rgba(230, 48, 20, 0.05)',
              duration: 0.35,
              ease: 'power2.out',
              overwrite: 'auto'
            });
          }
        });
        
        el.addEventListener('mouseleave', () => {
          cursor.classList.remove('hover');
          glow.classList.remove('hover');
          glow.classList.remove('hover-magnetic');
          
          // Retornar el resplandor a su forma original
          gsap.to(glow, {
            width: 36,
            height: 36,
            borderRadius: '50%',
            borderColor: 'var(--secondary)',
            background: 'radial-gradient(circle, rgba(229, 169, 59, 0.18) 0%, rgba(230, 48, 20, 0.05) 50%, rgba(0,0,0,0) 100%)',
            duration: 0.3,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        });
      });
    };
    
    addHoverListeners();
    onCartChange(() => setTimeout(addHoverListeners, 100));
    onBuilderChange(() => setTimeout(addHoverListeners, 100));
  }
  
  // ==========================================
  // 8. BOTONES MAGNÉTICOS (GSAP)
  // ==========================================
  function initMagneticButtons() {
    // Incluir botones nuevos de la cartelera y el menú estático
    const magneticElements = document.querySelectorAll(
      '.brand-logo-plate, .cta-btn, .primary-btn, .secondary-btn, .submit-order-btn, .checkout-btn, .menu-add, .nav-link, .icon-btn, .tab-btn, .event-rsvp-btn, .event-remind-btn, .qty-btn, .close-btn, .delete-item-btn'
    );
    
    magneticElements.forEach(el => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        
        // Atracción magnética fluida y sutil escalado de interacción
        gsap.to(el, {
          x: x * 0.42,
          y: y * 0.42,
          scale: 1.05,
          duration: 0.3,
          ease: 'power2.out'
        });

        // Si el botón tiene un texto o span interior, desplazarlo sutilmente para efecto paralaje
        const inner = el.querySelector('span') || el.querySelector('svg');
        if (inner) {
          gsap.to(inner, {
            x: x * 0.15,
            y: y * 0.15,
            duration: 0.25,
            ease: 'power2.out'
          });
        }
      });
      
      el.addEventListener('mouseleave', () => {
        // Retornar a la posición inicial con efecto elástico de escape súper fluido
        gsap.to(el, {
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.8,
          ease: 'elastic.out(1.1, 0.38)'
        });

        const inner = el.querySelector('span') || el.querySelector('svg');
        if (inner) {
          gsap.to(inner, {
            x: 0,
            y: 0,
            duration: 0.4,
            ease: 'power2.out'
          });
        }
      });
    });
  }

  // Inicializar botones magnéticos
  initMagneticButtons();

  // Sincronizar el enlace activo de navegación en respuesta al scroll
  const sections = document.querySelectorAll('section');
  const navLinks = document.querySelectorAll('.nav-link');
  
  window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(section => {
      const sectionTop = section.offsetTop;
      const sectionHeight = section.clientHeight;
      if (window.scrollY >= (sectionTop - 180)) {
        current = section.getAttribute('id');
      }
    });
    
    navLinks.forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('href') === `#${current}`) {
        link.classList.add('active');
      }
    });
  });

  // Inicializar cartelera interactiva de eventos (módulo)
  initEventsBillboard();

  // Inicializar velocidad dinámica en las marquesinas infinitas
  initDynamicMarquees();

  // Inicializar el reproductor virtual y ecualizador interactivo (módulo mejorado)
  initMusicPlayer({
    onNotify: showToast,
    keyboardControls: true
  });

  // Inicializar animaciones avanzadas de scroll (parallax, reveals 3D)
  initScrollAnimations();

  // Separar y animar títulos letra por letra elásticamente
  setupTextSplitting();
  animateSpansOnScroll();
});

// ==========================================
// 10. VELOCIDAD DINÁMICA DE MARQUESINAS (ScrollTrigger)
// ==========================================
function initDynamicMarquees() {
  const trackLeft = document.querySelector('.track-left');
  const trackRight = document.querySelector('.track-right');
  if (!trackLeft || !trackRight) return;

  // Desactivamos la animación CSS nativa para control total con GSAP
  const marqueeContents = document.querySelectorAll('.marquee-content');
  marqueeContents.forEach(content => {
    content.style.animation = 'none';
  });

  // Animaciones base horizontales infinitas
  const tlLeft = gsap.to('.track-left .marquee-content', {
    xPercent: -100,
    repeat: -1,
    duration: 22,
    ease: 'none'
  });

  const tlRight = gsap.to('.track-right .marquee-content', {
    xPercent: 100,
    repeat: -1,
    duration: 22,
    ease: 'none'
  });

  // Vincular velocidad del scroll
  ScrollTrigger.create({
    trigger: '.marquees-section',
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => {
      const velocity = Math.abs(self.getVelocity()); // velocidad del ratón
      // Multiplicador de aceleración (velocidad base = 1)
      const targetTimeScale = 1 + velocity * 0.0035;
      
      // Acelerar al instante ante el movimiento rápido
      gsap.to([tlLeft, tlRight], {
        timeScale: targetTimeScale,
        duration: 0.12,
        overwrite: 'auto'
      });
      
      // Desaceleración amortiguada y progresiva hacia la velocidad base (timeScale: 1)
      gsap.to([tlLeft, tlRight], {
        timeScale: 1,
        duration: 1.2,
        delay: 0.1,
        ease: 'power1.out',
        overwrite: 'none'
      });
    }
  });
}


// [NOTA: initRockPlayerAndEQ() fue modularizado a src/components/music-player.js]



// ==========================================
// 12. SEPARACIÓN DE CARACTERES Y REVELADO ELÁSTICO (GSAP)
// ==========================================
function setupTextSplitting() {
  const titles = document.querySelectorAll('.section-title, .hero-title');
  
  titles.forEach(title => {
    // Parser recursivo seguro para no romper etiquetas <br> ni clases internas como .accent-text
    const originalHTML = title.innerHTML;
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = originalHTML;

    function traverseAndSplit(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        const fragment = document.createDocumentFragment();
        
        for (let i = 0; i < text.length; i++) {
          const char = text[i];
          const span = document.createElement('span');
          span.className = 'char-span';
          
          if (char === ' ') {
            span.innerHTML = '&nbsp;';
          } else {
            span.textContent = char;
          }
          
          fragment.appendChild(span);
        }
        
        node.parentNode.replaceChild(fragment, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.tagName !== 'BR') {
          const children = Array.from(node.childNodes);
          children.forEach(traverseAndSplit);
        }
      }
    }

    Array.from(tempDiv.childNodes).forEach(traverseAndSplit);
    title.innerHTML = tempDiv.innerHTML;
  });
}

function animateSpansOnScroll() {
  const titles = document.querySelectorAll('.section-title, .hero-title');

  titles.forEach(title => {
    const chars = title.querySelectorAll('.char-span');
    if (chars.length === 0) return;

    if (title.classList.contains('hero-title')) {
      // Animación elástica inmediata para la pantalla de bienvenida (Hero)
      gsap.fromTo(chars, 
        { opacity: 0, y: 55, scale: 0.65, rotate: 12 },
        { 
          opacity: 1, 
          y: 0, 
          scale: 1, 
          rotate: 0, 
          duration: 1.1, 
          stagger: 0.04, 
          ease: 'back.out(2.0)',
          delay: 0.25
        }
      );
    } else {
      // Animación elástica para los títulos de sección al hacer scroll
      gsap.fromTo(chars,
        { opacity: 0, y: 40, scale: 0.75, rotate: -6 },
        {
          scrollTrigger: {
            trigger: title,
            start: 'top 85%',
            toggleActions: 'play none none none'
          },
          opacity: 1,
          y: 0,
          scale: 1,
          rotate: 0,
          duration: 0.85,
          stagger: 0.025,
          ease: 'back.out(1.8)'
        }
      );
    }
  });
}

