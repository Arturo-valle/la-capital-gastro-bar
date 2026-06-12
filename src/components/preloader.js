/* src/components/preloader.js */
import { gsap } from 'gsap';

export function initPreloader(onCompleteCallback) {
  // Asegurarnos de que el HTML tiene la estructura del preloader
  let preloader = document.getElementById('preloader');
  
  if (!preloader) {
    // Si no existe, lo creamos dinámicamente
    preloader = document.createElement('div');
    preloader.id = 'preloader';
    preloader.className = 'preloader-wrap';
    preloader.innerHTML = `
      <div class="loader-logo-container">
        <div class="loader-logo-plate">
          <div class="loader-flame-wrapper">
            <div class="loader-flame-dot"></div>
          </div>
          <h1 class="loader-logo-light">LA CAPITAL</h1>
          <span class="loader-logo-sub">SPORTS & GRILL</span>
        </div>
      </div>
      <div class="progress-bar-container">
        <div id="preloader-bar" class="progress-bar-ember"></div>
      </div>
      <div id="preloader-text" class="loader-percentage">0%</div>
    `;
    document.body.prepend(preloader);
  }

  const progressBar = document.getElementById('preloader-bar');
  const progressText = document.getElementById('preloader-text');
  
  let progress = 0;
  let targetProgress = 0;
  
  // Función para simular/actualizar el progreso
  const updateProgress = () => {
    if (progress < targetProgress) {
      progress += (targetProgress - progress) * 0.15 + 0.5;
      if (progress >= 100) {
        progress = 100;
        progressBar.style.width = '100%';
        progressText.textContent = '100%';
        
        // Iniciar secuencia de salida
        setTimeout(exitSequence, 400);
        return;
      }
      
      const rounded = Math.floor(progress);
      progressBar.style.width = `${rounded}%`;
      progressText.textContent = `${rounded}%`;
    }
    
    if (progress < 100) {
      requestAnimationFrame(updateProgress);
    }
  };

  const exitSequence = () => {
    // Animación de quemado y salida con GSAP
    preloader.classList.add('burning');
    
    const tl = gsap.timeline({
      onComplete: () => {
        preloader.classList.add('loaded');
        preloader.remove(); // Remover del DOM para liberar recursos
        if (typeof onCompleteCallback === 'function') {
          onCompleteCallback();
        }
      }
    });
    
    tl.to(progressText, {
      opacity: 0,
      y: -20,
      duration: 0.3,
      ease: 'power2.in'
    });
    
    tl.to(progressBar.parentElement, {
      opacity: 0,
      scaleX: 0.8,
      duration: 0.4,
      ease: 'power2.in'
    }, '-=0.2');
    
    tl.to('.loader-logo-plate', {
      scale: 0.8,
      opacity: 0,
      rotateX: 45,
      y: -50,
      duration: 0.6,
      ease: 'power4.inOut'
    }, '-=0.1');

    tl.to(preloader, {
      opacity: 0,
      duration: 0.6,
      ease: 'power2.inOut'
    }, '-=0.3');
  };

  // Monitorear recursos
  requestAnimationFrame(updateProgress);

  // Carga progresiva simulada y real
  // En un entorno de producción podemos medir el número de assets cargados
  const assets = Array.from(document.querySelectorAll('img, video, script'));
  let loadedAssets = 0;
  
  if (assets.length === 0) {
    targetProgress = 100;
  } else {
    // Al menos ir subiendo progresivamente
    targetProgress = 20; // Progreso inicial
    
    // Incrementar por cada recurso cargado
    assets.forEach(asset => {
      const increment = () => {
        loadedAssets++;
        targetProgress = 20 + Math.floor((loadedAssets / assets.length) * 80);
      };
      
      if (asset.tagName === 'IMG' && asset.complete) {
        increment();
      } else if (asset.tagName === 'VIDEO' && asset.readyState >= 3) {
        increment();
      } else {
        asset.addEventListener('load', increment, { once: true });
        asset.addEventListener('error', increment, { once: true }); // Contar fallidos para no trabar el loader
      }
    });
    
    // Fallback de tiempo límite para que el loader no se trabe nunca
    setTimeout(() => {
      targetProgress = 100;
    }, 4500);
  }
}
