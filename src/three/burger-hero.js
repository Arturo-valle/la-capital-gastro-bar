// src/three/burger-hero.js
import * as THREE from 'three';

let animationFrameId = null;
let resizeHandler = null;
let mouseMoveHandler = null;

// Referencias a recursos para limpieza y prevención de fugas de memoria
const geometriesToDispose = [];
const materialsToDispose = [];
const texturesToDispose = [];

// Elemento video global para poder ser controlado desde fuera
let heroVideo = null;

/**
 * Registra recursos WebGL para su posterior eliminación
 */
function trackResource(res, type) {
  if (!res) return res;
  if (type === 'geom') geometriesToDispose.push(res);
  if (type === 'mat') materialsToDispose.push(res);
  if (type === 'tex') texturesToDispose.push(res);
  return res;
}

/**
 * Crea textura procedural para el fondo de fibra de carbono
 */
function createCarbonFiberTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  
  // Fondo gris oscuro/negro
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, 128, 128);
  
  // Dibujar patrón de rejilla diagonal de fibra de carbono
  const size = 8;
  for (let y = 0; y < 128; y += size) {
    for (let x = 0; x < 128; x += size) {
      if ((x / size + y / size) % 2 === 0) {
        ctx.fillStyle = '#161616';
      } else {
        ctx.fillStyle = '#2a2a2a';
      }
      ctx.fillRect(x, y, size, size);
      
      // Añadir líneas finas para simular entrelazado
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + size, y + size);
      ctx.stroke();
    }
  }
  
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4); // Ajustar repetición
  return trackResource(texture, 'tex');
}

/**
 * Reproduce el video del Hero
 */
export function playHeroVideo() {
  if (heroVideo) {
    heroVideo.play().catch(err => {
      console.log('La reproducción del video del Hero falló o fue bloqueada:', err);
    });
  }
}

/**
 * Inicializa la escena 3D en el Hero
 */
export function initBurgerHero(container = null) {
  if (!container) {
    container = document.getElementById('hero-canvas-container');
  }

  if (!container) {
    console.warn('Contenedor #hero-canvas-container no encontrado.');
    return null;
  }

  // 1. Configuración de Escena, Cámara y Renderizador
  const scene = new THREE.Scene();

  const width = container.clientWidth || 600;
  const height = container.clientHeight || 500;

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0, 2.0, 9.5); // Ligeramente más abajo para encuadrar bien el plato

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // 2. Crear y configurar elemento Video en memoria
  if (!heroVideo) {
    heroVideo = document.createElement('video');
    heroVideo.src = 'Video/la_capital_burger_480p.mp4';
    heroVideo.loop = true;
    heroVideo.muted = true;
    heroVideo.playsInline = true;
    heroVideo.setAttribute('webkit-playsinline', 'true');
    heroVideo.setAttribute('x5-playsinline', 'true');
    heroVideo.load();
    
    // Intento de reproducción automática silenciosa
    heroVideo.play().catch(() => {
      console.log('Autoplay bloqueado. Esperando interacción del usuario.');
    });
  }

  // Crear la VideoTexture
  const videoTexture = new THREE.VideoTexture(heroVideo);
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;
  videoTexture.format = THREE.RGBAFormat;
  trackResource(videoTexture, 'tex');

  // 3. Grupo Principal del Disco Premium
  const discGroup = new THREE.Group();
  scene.add(discGroup);

  // --- MODELADO DEL DISCO PREMIUM 3D ---

  // A. El Plato Contenedor / Marco Dorado
  // Un cilindro que sirve como cuerpo del plato
  const plateGeometry = new THREE.CylinderGeometry(2.3, 2.3, 0.16, 64);
  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xd4af37,        // Dorado metálico de autor
    roughness: 0.15,
    metalness: 0.9,
    emissive: 0x221100,      // Resplandor ámbar sutil para lucir premium
    name: 'goldMaterial'
  });
  trackResource(plateGeometry, 'geom');
  trackResource(goldMaterial, 'mat');
  
  const plateMesh = new THREE.Mesh(plateGeometry, goldMaterial);
  plateMesh.castShadow = true;
  plateMesh.receiveShadow = true;
  discGroup.add(plateMesh);

  // B. Cara Superior con Proyección de Video
  // Un círculo ligeramente elevado para proyectar la VideoTexture
  const videoGeometry = new THREE.CircleGeometry(2.15, 64);
  const videoMaterial = new THREE.MeshBasicMaterial({
    map: videoTexture,
    side: THREE.DoubleSide
  });
  trackResource(videoGeometry, 'geom');
  trackResource(videoMaterial, 'mat');

  const videoMesh = new THREE.Mesh(videoGeometry, videoMaterial);
  videoMesh.rotation.x = -Math.PI / 2; // Colocar en horizontal cara arriba
  videoMesh.position.y = 0.081;        // Un poco por encima del centro del plato (0.08) para evitar z-fighting
  discGroup.add(videoMesh);

  // C. Fondo de Fibra de Carbono en la Cara Inferior
  const carbonGeometry = new THREE.CircleGeometry(2.25, 64);
  const carbonTexture = createCarbonFiberTexture();
  const carbonMaterial = new THREE.MeshStandardMaterial({
    map: carbonTexture,
    roughness: 0.4,
    metalness: 0.3,
    side: THREE.DoubleSide
  });
  trackResource(carbonGeometry, 'geom');
  trackResource(carbonMaterial, 'mat');

  const carbonMesh = new THREE.Mesh(carbonGeometry, carbonMaterial);
  carbonMesh.rotation.x = Math.PI / 2;  // Colocar de cara hacia abajo
  carbonMesh.position.y = -0.081;      // Un poco por debajo de la base del plato
  discGroup.add(carbonMesh);

  // D. Anillo de Brillo Dorado / Bisel
  // Un aro delgado en la parte superior del marco para acentuar el look premium
  const ringGeometry = new THREE.TorusGeometry(2.15, 0.03, 16, 100);
  const ringMaterial = new THREE.MeshStandardMaterial({
    color: 0xffcc33, // Dorado más brillante y cálido
    roughness: 0.05,
    metalness: 0.95
  });
  trackResource(ringGeometry, 'geom');
  trackResource(ringMaterial, 'mat');
  
  const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.081;
  discGroup.add(ringMesh);

  // 4. Sistema de Partículas de Humo/Vapor Volumétrico (detrás del disco)
  const particleCount = 35;
  const smokeGeometry = new THREE.BufferGeometry();
  const smokePositions = new Float32Array(particleCount * 3);
  const smokeSpeeds = [];
  const smokeSways = [];
  const smokeSizes = [];
  const smokeOpacities = [];

  // Posicionar partículas detrás del disco
  for (let i = 0; i < particleCount; i++) {
    // Rango horizontal (X) para abarcar el ancho del plato
    smokePositions[i * 3] = (Math.random() - 0.5) * 3.5;
    // Rango vertical (Y) escalonado para inicio natural
    smokePositions[i * 3 + 1] = -1.5 + Math.random() * 3.0;
    // Detrás del plato (Z negativo)
    smokePositions[i * 3 + 2] = -1.2 - Math.random() * 1.5;

    smokeSpeeds.push(0.015 + Math.random() * 0.02);
    smokeSways.push(Math.random() * 100);
    smokeSizes.push(0.6 + Math.random() * 0.9);
    smokeOpacities.push(0.12 + Math.random() * 0.25);
  }

  smokeGeometry.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));

  // Crear la textura de humo suave
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 128;
  pCanvas.height = 128;
  const pCtx = pCanvas.getContext('2d');
  const pGrad = pCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  pGrad.addColorStop(0, 'rgba(230, 220, 210, 0.4)');
  pGrad.addColorStop(0.2, 'rgba(230, 220, 210, 0.25)');
  pGrad.addColorStop(0.5, 'rgba(230, 220, 210, 0.08)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 128, 128);
  const smokeTexture = trackResource(new THREE.CanvasTexture(pCanvas), 'tex');

  const smokeMaterial = trackResource(new THREE.PointsMaterial({
    size: 1.4,
    map: smokeTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.4
  }), 'mat');

  const smokeParticles = new THREE.Points(smokeGeometry, smokeMaterial);
  scene.add(smokeParticles);

  // 4b. Sistema de Partículas de Chispas/Brasas Incandescentes (alrededor y detrás del plato dorado)
  const sparkCount = 70;
  const sparkGeometry = new THREE.BufferGeometry();
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkColors = new Float32Array(sparkCount * 3);
  const sparkSpeeds = [];
  const sparkSways = [];
  const sparkSwaySpeeds = [];
  const sparkSizes = [];

  const sparkColorPalette = [
    new THREE.Color(0xff7700), // Naranja ardiente
    new THREE.Color(0xffa200), // Amarillo anaranjado
    new THREE.Color(0xff3c00), // Rojo brasa
    new THREE.Color(0xffe600)  // Amarillo incandescente
  ];

  for (let i = 0; i < sparkCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const radius = 1.8 + Math.random() * 1.6;

    // Distribuir inicialmente en X y Z
    sparkPositions[i * 3] = Math.cos(theta) * radius;
    sparkPositions[i * 3 + 1] = -2.5 + Math.random() * 6.5;
    sparkPositions[i * 3 + 2] = Math.sin(theta) * radius;

    // Orientar preferentemente hacia los costados y atrás
    if (sparkPositions[i * 3 + 2] > 0.5) {
      sparkPositions[i * 3 + 2] *= (0.2 + Math.random() * 0.5);
    }

    const color = sparkColorPalette[Math.floor(Math.random() * sparkColorPalette.length)];
    sparkColors[i * 3] = color.r;
    sparkColors[i * 3 + 1] = color.g;
    sparkColors[i * 3 + 2] = color.b;

    sparkSpeeds.push(0.018 + Math.random() * 0.032);
    sparkSways.push(Math.random() * Math.PI * 2);
    sparkSwaySpeeds.push(1.2 + Math.random() * 2.0);
    sparkSizes.push(0.08 + Math.random() * 0.15);
  }

  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeometry.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));

  const sparkCanvas = document.createElement('canvas');
  sparkCanvas.width = 32;
  sparkCanvas.height = 32;
  const sCtx = sparkCanvas.getContext('2d');
  const sGrad = sCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  sGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  sGrad.addColorStop(0.25, 'rgba(255, 160, 20, 0.95)');
  sGrad.addColorStop(0.6, 'rgba(240, 60, 0, 0.65)');
  sGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 32, 32);
  const sparkTexture = trackResource(new THREE.CanvasTexture(sparkCanvas), 'tex');

  const sparkMaterial = trackResource(new THREE.PointsMaterial({
    size: 0.28,
    map: sparkTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true,
    opacity: 0.95
  }), 'mat');

  const sparkParticles = new THREE.Points(sparkGeometry, sparkMaterial);
  scene.add(sparkParticles);

  // 5. Iluminación Dramática Premium
  const ambientLight = new THREE.AmbientLight(0xfff3e0, 0.85);
  scene.add(ambientLight);

  // Luz focal principal (Spotlight) para destellos en el marco dorado
  const mainSpotLight = new THREE.SpotLight(0xffeedd, 6.0);
  mainSpotLight.position.set(5, 7, 5);
  mainSpotLight.angle = Math.PI / 4;
  mainSpotLight.penumbra = 0.6;
  mainSpotLight.castShadow = true;
  mainSpotLight.shadow.mapSize.width = 1024;
  mainSpotLight.shadow.mapSize.height = 1024;
  scene.add(mainSpotLight);

  // Luz de contorno fría azulada para contraste
  const rimLight = new THREE.DirectionalLight(0xddeeff, 2.2);
  rimLight.position.set(-6, 3, -3);
  scene.add(rimLight);

  // Luz cálida desde abajo para simular el calor de la brasa
  const furnaceLight = new THREE.PointLight(0xff5500, 1.8, 10);
  furnaceLight.position.set(0, -2.5, -1);
  scene.add(furnaceLight);

  // 6. Animación y Reacción Elástica al Mouse
  let targetX = 0;
  let targetY = 0;

  // Variables físicas para simulación elástica (Spring-damper)
  let rotVelX = 0;
  let rotVelZ = 0;
  const springStiffness = 0.06;
  const springDamping = 0.84;

  mouseMoveHandler = (event) => {
    const rect = container.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;

    // Límites de inclinación suaves
    targetX = x * 0.3;
    targetY = y * 0.25;
  };
  container.addEventListener('mousemove', mouseMoveHandler);

  const clock = new THREE.Clock();

  function animate() {
    animationFrameId = requestAnimationFrame(animate);

    const elapsedTime = clock.getElapsedTime();

    // A. Rotación suave y flotación senoidal premium
    discGroup.rotation.y = elapsedTime * 0.15;
    discGroup.position.y = Math.sin(elapsedTime * 1.25) * 0.15;

    // B. Reacción elástica al ratón (Tilt) mediante sistema de muelle físico
    const baseTilt = 0.35; // Ángulo inicial para ver el video en perspectiva
    
    // Fuerza amortiguada para X
    const forceX = ((baseTilt + targetY) - discGroup.rotation.x) * springStiffness;
    rotVelX += forceX;
    rotVelX *= springDamping;
    discGroup.rotation.x += rotVelX;

    // Fuerza amortiguada para Z
    const forceZ = ((-targetX) - discGroup.rotation.z) * springStiffness;
    rotVelZ += forceZ;
    rotVelZ *= springDamping;
    discGroup.rotation.z += rotVelZ;

    // C. Animación de las partículas de humo tridimensionales
    const positions = smokeGeometry.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      const idx = i * 3;

      // Ascender
      positions[idx + 1] += smokeSpeeds[i];

      // Balanceo lateral tridimensional
      smokeSways[i] += 0.015;
      positions[idx] += Math.sin(smokeSways[i]) * 0.009;
      positions[idx + 2] += Math.cos(smokeSways[i] * 0.8) * 0.006;

      // Reiniciar si sube o se aleja demasiado
      if (positions[idx + 1] > 4.0) {
        positions[idx + 1] = -1.5 - Math.random() * 0.5;
        positions[idx] = (Math.random() - 0.5) * 3.0;
        positions[idx + 2] = -1.2 - Math.random() * 1.5;
      }
    }
    smokeGeometry.attributes.position.needsUpdate = true;

    // D. Animación de las chispas/brasas tridimensionales
    const sparkPos = sparkGeometry.attributes.position.array;
    for (let i = 0; i < sparkCount; i++) {
      const idx = i * 3;

      // Ascender
      sparkPos[idx + 1] += sparkSpeeds[i];

      // Balanceo senoidal 3D (movimiento tridimensional amortiguado)
      sparkSways[i] += 0.008 * sparkSwaySpeeds[i];
      sparkPos[idx] += Math.sin(sparkSways[i]) * 0.014;
      sparkPos[idx + 2] += Math.cos(sparkSways[i] * 1.25) * 0.014;

      // Reiniciar al superar el límite de altura superior de la vista
      if (sparkPos[idx + 1] > 4.5) {
        const theta = Math.random() * Math.PI * 2;
        const radius = 1.8 + Math.random() * 1.6;

        sparkPos[idx] = Math.cos(theta) * radius;
        sparkPos[idx + 1] = -2.5 - Math.random() * 0.5;
        sparkPos[idx + 2] = Math.sin(theta) * radius;

        if (sparkPos[idx + 2] > 0.5) {
          sparkPos[idx + 2] *= (0.2 + Math.random() * 0.5);
        }
      }
    }
    sparkGeometry.attributes.position.needsUpdate = true;

    // E. Renderizado final
    renderer.render(scene, camera);
  }

  animate();

  // 7. Redimensionamiento Responsivo
  resizeHandler = () => {
    if (!container) return;
    const w = container.clientWidth;
    const h = container.clientHeight;

    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', resizeHandler);

  // 8. Retorno del objeto destructor
  return {
    destroy: () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (resizeHandler) {
        window.removeEventListener('resize', resizeHandler);
      }
      if (mouseMoveHandler && container) {
        container.removeEventListener('mousemove', mouseMoveHandler);
      }

      // Liberar geometrías de la memoria
      geometriesToDispose.forEach(geom => geom.dispose());
      geometriesToDispose.length = 0;

      // Liberar materiales de la memoria
      materialsToDispose.forEach(mat => mat.dispose());
      materialsToDispose.length = 0;

      // Liberar texturas de la memoria
      texturesToDispose.forEach(tex => tex.dispose());
      texturesToDispose.length = 0;

      // Detener el video si existe para liberar decodificador
      if (heroVideo) {
        heroVideo.pause();
        heroVideo.src = "";
        heroVideo.load();
        heroVideo = null;
      }

      renderer.dispose();
      if (container) {
        container.innerHTML = '';
      }
    }
  };
}

// Inicialización automática cuando se carga el módulo y el DOM está listo
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    initBurgerHero();
  });
}

// Registrar reproductor interactivo al primer clic/interacción
const startVideoOnInteraction = () => {
  playHeroVideo();
  window.removeEventListener('click', startVideoOnInteraction);
  window.removeEventListener('touchstart', startVideoOnInteraction);
  window.removeEventListener('scroll', startVideoOnInteraction);
};

if (typeof window !== 'undefined') {
  window.addEventListener('click', startVideoOnInteraction);
  window.addEventListener('touchstart', startVideoOnInteraction);
  window.addEventListener('scroll', startVideoOnInteraction);
}
