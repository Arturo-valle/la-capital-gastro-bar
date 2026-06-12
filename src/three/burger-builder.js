// src/three/burger-builder.js
import * as THREE from 'three';
import { onBuilderChange } from '../logic/builder-state.js';

// Referencias globales para la limpieza al desmontar y evitar memory leaks
let animationFrameId = null;
let resizeHandler = null;
let mouseDownHandler = null;
let mouseMoveHandler = null;
let mouseUpHandler = null;
let touchStartHandler = null;
let touchMoveHandler = null;
let touchEndHandler = null;
let unsubscribeBuilder = null;

// Registro de recursos WebGL para liberar memoria de GPU adecuadamente
const geometriesToDispose = [];
const materialsToDispose = [];
const texturesToDispose = [];

// Geometrías y materiales compartidos para optimizar rendimiento de renderizado
const geometries = {};
const materials = {};
let woodTexture = null;

/**
 * Registra un recurso para su posterior liberación
 */
function trackResource(res, type) {
  if (!res) return res;
  if (type === 'geom') geometriesToDispose.push(res);
  if (type === 'mat') materialsToDispose.push(res);
  if (type === 'tex') texturesToDispose.push(res);
  return res;
}

/**
 * Normaliza los nombres de ingredientes provenientes del estado lógico
 */
function normalizeIngredientName(name) {
  const n = name.toLowerCase().trim();
  if (n.includes('pan_inferior') || n.includes('pan inferior')) return 'pan_inferior';
  if (n.includes('carne') || n.includes('patty')) return 'carne';
  if (n.includes('queso') || n.includes('cheddar')) return 'queso';
  if (n.includes('tocino') || n.includes('bacon')) return 'tocino';
  if (n.includes('cebolla')) return 'cebolla';
  if (n.includes('pepinillo')) return 'pepinillos';
  if (n.includes('pan_superior') || n.includes('pan superior')) return 'pan_superior';
  return n;
}

/**
 * Crea la textura de madera procedural para la tabla de cortar redonda
 */
function createWoodTexture() {
  if (woodTexture) return woodTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Fondo marrón cálido caoba
  ctx.fillStyle = '#783f1d';
  ctx.fillRect(0, 0, 512, 512);

  // Vetas circulares concéntricas rústicas con perturbaciones naturales
  ctx.strokeStyle = '#4a250f';
  for (let r = 8; r < 580; r += 14) {
    ctx.beginPath();
    ctx.lineWidth = 1.2 + Math.random() * 2;
    // Efecto de ondulación sinoidal para imitar la madera real
    ctx.arc(256, 256, r + Math.sin(r * 0.1) * 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Poros y textura fina de madera aserrada
  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = 'rgba(30, 12, 3, 0.22)';
    ctx.fillRect(x, y, 2 + Math.random() * 2, 1);
  }

  woodTexture = new THREE.CanvasTexture(canvas);
  return trackResource(woodTexture, 'tex');
}

/**
 * Inicializa y optimiza las geometrías y materiales compartidos
 */
function initAssets() {
  const woodTex = createWoodTexture();
  materials.tray = trackResource(new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.6,
    metalness: 0.05
  }), 'mat');

  // 1. Pan Inferior
  geometries.pan_inferior = trackResource(new THREE.CylinderGeometry(1.9, 1.9, 0.5, 32), 'geom');
  const posBottom = geometries.pan_inferior.attributes.position;
  for (let i = 0; i < posBottom.count; i++) {
    const y = posBottom.getY(i);
    if (y < 0) { // Biselado inferior
      const x = posBottom.getX(i);
      const z = posBottom.getZ(i);
      posBottom.setX(i, x * 0.86);
      posBottom.setZ(i, z * 0.86);
    }
  }
  geometries.pan_inferior.computeVertexNormals();

  // Textura procedural del pan artesanal
  const bunCanvas = document.createElement('canvas');
  bunCanvas.width = 256;
  bunCanvas.height = 256;
  const bCtx = bunCanvas.getContext('2d');
  bCtx.fillStyle = '#cc954e';
  bCtx.fillRect(0, 0, 256, 256);
  const grad = bCtx.createRadialGradient(128, 128, 15, 128, 128, 128);
  grad.addColorStop(0, '#ebbb7a');
  grad.addColorStop(0.7, '#c68a3e');
  grad.addColorStop(1, '#85531d');
  bCtx.fillStyle = grad;
  bCtx.fillRect(0, 0, 256, 256);
  const bunTex = trackResource(new THREE.CanvasTexture(bunCanvas), 'tex');

  materials.bun = trackResource(new THREE.MeshStandardMaterial({
    map: bunTex,
    roughness: 0.55,
    metalness: 0.02
  }), 'mat');

  // 2. Torta de Carne (Patty Premium)
  geometries.carne = trackResource(new THREE.CylinderGeometry(2.0, 2.0, 0.52, 32), 'geom');
  const posPatty = geometries.carne.attributes.position;
  for (let i = 0; i < posPatty.count; i++) {
    const x = posPatty.getX(i);
    const z = posPatty.getZ(i);
    const angle = Math.atan2(z, x);
    // Ruido radial para dar aspecto artesanal irregular y rústico a la carne picada
    const noise = Math.sin(angle * 16) * 0.05 + Math.cos(angle * 11) * 0.03;
    const dist = Math.sqrt(x*x + z*z);
    if (dist > 0.5) {
      posPatty.setX(i, x + Math.cos(angle) * noise);
      posPatty.setZ(i, z + Math.sin(angle) * noise);
    }
  }
  geometries.carne.computeVertexNormals();

  // Textura y relieve procedural de la torta de carne asada al grill
  const pattyCanvas = document.createElement('canvas');
  pattyCanvas.width = 256;
  pattyCanvas.height = 256;
  const pCtx = pattyCanvas.getContext('2d');
  pCtx.fillStyle = '#4c2417';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    pCtx.fillStyle = Math.random() > 0.5 ? 'rgba(28,11,4,0.8)' : 'rgba(84,46,28,0.6)';
    pCtx.fillRect(x, y, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }
  const pattyTex = trackResource(new THREE.CanvasTexture(pattyCanvas), 'tex');

  materials.carne = trackResource(new THREE.MeshStandardMaterial({
    map: pattyTex,
    bumpMap: pattyTex,
    bumpScale: 0.035,
    roughness: 0.85,
    metalness: 0.05
  }), 'mat');

  // 3. Queso Cheddar (Placas cuadradas con esquinas caídas fundidas)
  geometries.queso = trackResource(new THREE.BoxGeometry(2.1, 0.05, 2.1, 8, 1, 8), 'geom');
  const posCheese = geometries.queso.attributes.position;
  for (let i = 0; i < posCheese.count; i++) {
    const x = posCheese.getX(i);
    const z = posCheese.getZ(i);
    const y = posCheese.getY(i);
    const dist = Math.sqrt(x*x + z*z);
    // Deformamos los bordes y esquinas hacia abajo simulando que se derriten por el calor
    if (dist > 0.95 && y > -0.01) {
      const drop = Math.pow(dist - 0.95, 2.2) * 0.16;
      posCheese.setY(i, y - drop);
    }
  }
  geometries.queso.computeVertexNormals();

  materials.queso = trackResource(new THREE.MeshStandardMaterial({
    color: 0xffa500, // Naranja cheddar delicioso
    roughness: 0.3,
    metalness: 0.02
  }), 'mat');

  // 4. Tocino Crujiente (Tiras tridimensionales onduladas)
  geometries.tocino = trackResource(new THREE.BoxGeometry(0.7, 2.2, 0.08, 1, 14, 1), 'geom');
  const posBacon = geometries.tocino.attributes.position;
  for (let i = 0; i < posBacon.count; i++) {
    const y = posBacon.getY(i);
    const z = posBacon.getZ(i);
    // Aplicamos una onda de seno tridimensional a lo largo del eje Y del tocino
    posBacon.setZ(i, z + Math.sin(y * 4.5) * 0.13);
  }
  geometries.tocino.computeVertexNormals();

  materials.tocino = trackResource(new THREE.MeshStandardMaterial({
    color: 0x821e14, // Marrón rojizo crujiente
    roughness: 0.5,
    metalness: 0.06
  }), 'mat');

  // 5. Cebolla Caramelizada (Anillos/Curvas translúcidos marrón ámbar)
  geometries.cebolla = trackResource(new THREE.TorusGeometry(0.68, 0.07, 8, 24, Math.PI * 1.6), 'geom');
  const posOnion = geometries.cebolla.attributes.position;
  for (let i = 0; i < posOnion.count; i++) {
    const x = posOnion.getX(i);
    const y = posOnion.getY(i);
    const z = posOnion.getZ(i);
    const angle = Math.atan2(y, x);
    // Añadimos ondulación e irregularidades para un look casero
    posOnion.setZ(i, z + Math.sin(angle * 4.0) * 0.04);
  }
  geometries.cebolla.computeVertexNormals();

  materials.cebolla = trackResource(new THREE.MeshStandardMaterial({
    color: 0x5c2c16, // Marrón ámbar caramelizado
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.85
  }), 'mat');

  // 6. Pepinillos (Cilindros estriados delgados verde oliva)
  geometries.pepinillos = trackResource(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 24), 'geom');
  const posPickle = geometries.pepinillos.attributes.position;
  for (let i = 0; i < posPickle.count; i++) {
    const x = posPickle.getX(i);
    const z = posPickle.getZ(i);
    const dist = Math.sqrt(x*x + z*z);
    // Añadimos estrías en el contorno lateral
    if (dist > 0.4) {
      const angle = Math.atan2(z, x);
      const wave = Math.sin(angle * 10) * 0.032;
      const newRadius = 0.48 + wave;
      posPickle.setX(i, Math.cos(angle) * newRadius);
      posPickle.setZ(i, Math.sin(angle) * newRadius);
    }
  }
  geometries.pepinillos.computeVertexNormals();

  materials.pepinillos = trackResource(new THREE.MeshStandardMaterial({
    color: 0x4a5d23, // Verde oliva encurtido
    roughness: 0.65,
    metalness: 0.02
  }), 'mat');

  // 7. Pan Superior (Domo con semillas de sésamo orientadas)
  geometries.pan_superior = trackResource(new THREE.SphereGeometry(1.9, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), 'geom');
  geometries.pan_superior.scale(1, 0.72, 1);

  geometries.sesame = trackResource(new THREE.SphereGeometry(0.024, 6, 6), 'geom');
  geometries.sesame.scale(1.8, 0.8, 0.8);
  materials.sesame = trackResource(new THREE.MeshStandardMaterial({
    color: 0xffeedd,
    roughness: 0.4
  }), 'mat');
}

/**
 * Crea el contenedor de mesh 3D del ingrediente seleccionado
 */
function createIngredientGroup(type) {
  if (!geometries.pan_inferior) {
    initAssets();
  }

  const group = new THREE.Group();

  if (type === 'pan_inferior') {
    const mesh = new THREE.Mesh(geometries.pan_inferior, materials.bun);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  } 
  else if (type === 'carne') {
    const mesh = new THREE.Mesh(geometries.carne, materials.carne);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  } 
  else if (type === 'queso') {
    const mesh = new THREE.Mesh(geometries.queso, materials.queso);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.rotation.y = Math.PI / 4; // Colocación en diagonal rústica
    group.add(mesh);
  } 
  else if (type === 'tocino') {
    // 2 Tiras cruzadas volumétricas
    const bacon1 = new THREE.Mesh(geometries.tocino, materials.tocino);
    bacon1.position.set(0.18, 0, 0);
    bacon1.rotation.set(Math.PI / 2, 0, Math.PI / 6);
    bacon1.castShadow = true;
    group.add(bacon1);

    const bacon2 = new THREE.Mesh(geometries.tocino, materials.tocino);
    bacon2.position.set(-0.18, 0.015, 0.05);
    bacon2.rotation.set(Math.PI / 2, 0, -Math.PI / 4);
    bacon2.castShadow = true;
    group.add(bacon2);
  } 
  else if (type === 'cebolla') {
    // 4 Aros dispersos con orientaciones variadas
    const positions = [
      { x: -0.55, z: 0.45, r: 0.8 },
      { x: 0.55, z: -0.45, r: -0.6 },
      { x: 0.45, z: 0.55, r: 1.5 },
      { x: -0.45, z: -0.6, r: -1.8 }
    ];
    positions.forEach(pos => {
      const onionMesh = new THREE.Mesh(geometries.cebolla, materials.cebolla);
      onionMesh.rotation.set(Math.PI / 2 + (Math.random() * 0.1 - 0.05), Math.random() * 0.1 - 0.05, pos.r);
      onionMesh.position.set(pos.x, 0, pos.z);
      onionMesh.castShadow = true;
      group.add(onionMesh);
    });
  } 
  else if (type === 'pepinillos') {
    // 3 Rodajas estriadas distribuidas en estrella
    const positions = [
      { x: -0.68, z: 0.38, rot: 0.1 },
      { x: 0.62, z: 0.58, rot: -0.25 },
      { x: 0.08, z: -0.68, rot: 0.35 }
    ];
    positions.forEach(pos => {
      const p = new THREE.Mesh(geometries.pepinillos, materials.pepinillos);
      p.position.set(pos.x, 0, pos.z);
      p.rotation.set(Math.random() * 0.05 - 0.025, pos.rot, Math.random() * 0.05 - 0.025);
      p.castShadow = true;
      group.add(p);
    });
  } 
  else if (type === 'pan_superior') {
    const bunTop = new THREE.Mesh(geometries.pan_superior, materials.bun);
    bunTop.castShadow = true;
    bunTop.receiveShadow = true;
    group.add(bunTop);

    // Semillas de sésamo esparcidas con orientación normal al domo
    for (let i = 0; i < 48; i++) {
      const phi = Math.acos(Math.random() * 0.85);
      const theta = Math.random() * Math.PI * 2;
      const r = 1.905;

      const x = r * Math.sin(phi) * Math.cos(theta);
      const z = r * Math.sin(phi) * Math.sin(theta);
      const y = r * Math.cos(phi) * 0.72;

      const sesame = new THREE.Mesh(geometries.sesame, materials.sesame);
      sesame.position.set(x, y, z);
      sesame.lookAt(new THREE.Vector3(x, y * 1.3, z));
      sesame.rotation.z += Math.random() * 0.8;
      group.add(sesame);
    }
  }

  return group;
}

/**
 * Inicializa la escena 3D e integra el simulador físico
 */
export function initBurgerBuilder(container = null) {
  if (!container) {
    container = document.getElementById('builder-canvas-container');
  }

  if (!container) {
    console.warn('Contenedor #builder-canvas-container no encontrado para Three.js.');
    return null;
  }

  // 1. Escena, Cámara y Renderizador optimizados
  const scene = new THREE.Scene();

  let width = container.clientWidth;
  let height = container.clientHeight;

  // Intentar obtener dimensiones correctas si no se cargaron de inmediato
  if (width === 0 || height === 0) {
    const rect = container.getBoundingClientRect();
    width = rect.width || 600;
    height = rect.height || 500;
  }

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
  camera.position.set(0, 6.2, 10.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // Carga e inicialización de recursos
  initAssets();

  // 2. Grupo Principal
  const burgerGroup = new THREE.Group();
  scene.add(burgerGroup);

  // A. Tabla de cortar de madera redonda
  const trayGeometry = trackResource(new THREE.CylinderGeometry(4.2, 4.3, 0.35, 48), 'geom');
  const trayMesh = new THREE.Mesh(trayGeometry, materials.tray);
  trayMesh.position.y = -1.35;
  trayMesh.receiveShadow = true;
  trayMesh.castShadow = true;
  burgerGroup.add(trayMesh);

  // --- SISTEMA DE PARTÍCULAS FLAME BLAST (LLAMARADA) ---
  const maxFlameParticles = 80;
  const flameGeometry = new THREE.BufferGeometry();
  const flamePositions = new Float32Array(maxFlameParticles * 3);
  const flameColors = new Float32Array(maxFlameParticles * 3);
  const flameData = [];

  const flamePalette = [
    new THREE.Color(0xff4400), // Rojo anaranjado
    new THREE.Color(0xff8800), // Naranja brillante
    new THREE.Color(0xffaa00), // Ámbar cálido
    new THREE.Color(0xffdd00)  // Amarillo incandescente
  ];

  for (let i = 0; i < maxFlameParticles; i++) {
    // Inicializar fuera de escena
    flamePositions[i * 3] = 0;
    flamePositions[i * 3 + 1] = -999;
    flamePositions[i * 3 + 2] = 0;

    const color = flamePalette[Math.floor(Math.random() * flamePalette.length)];
    flameColors[i * 3] = color.r;
    flameColors[i * 3 + 1] = color.g;
    flameColors[i * 3 + 2] = color.b;

    flameData.push({
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      lifetime: 0
    });
  }

  flameGeometry.setAttribute('position', new THREE.BufferAttribute(flamePositions, 3));
  flameGeometry.setAttribute('color', new THREE.BufferAttribute(flameColors, 3));

  const fCanvas = document.createElement('canvas');
  fCanvas.width = 32;
  fCanvas.height = 32;
  const fCtx = fCanvas.getContext('2d');
  const fGrad = fCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  fGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  fGrad.addColorStop(0.3, 'rgba(255, 170, 0, 0.95)');
  fGrad.addColorStop(0.65, 'rgba(230, 50, 0, 0.6)');
  fGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 32, 32);

  const flameTexture = trackResource(new THREE.CanvasTexture(fCanvas), 'tex');
  const flameMaterial = trackResource(new THREE.PointsMaterial({
    size: 0.35,
    map: flameTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true,
    opacity: 0.95
  }), 'mat');

  const flameParticles = new THREE.Points(flameGeometry, flameMaterial);
  burgerGroup.add(flameParticles);

  // 3. Sistema de Físicas y Lista de Ingredientes Activos
  let activePieces = [];
  let currentIngredientsList = [];

  // Espesores de ingredientes
  const INGREDIENT_HEIGHTS = {
    pan_inferior: 0.50,
    carne: 0.52,
    queso: 0.05,
    tocino: 0.15,
    cebolla: 0.10,
    pepinillos: 0.08,
    pan_superior: 0.65
  };

  // Coeficientes de rebote específicos para darle peso físico distintivo a los materiales
  const INGREDIENT_BOUNCE = {
    pan_inferior: 0.18,
    carne: 0.08, // pesada, casi no rebota
    queso: 0.25,
    tocino: 0.38, // crujiente y liviano, rebota más
    cebolla: 0.14,
    pepinillos: 0.26,
    pan_superior: 0.20
  };

  // Coeficientes de fricción lateral en el apilamiento
  const INGREDIENT_FRICTION = {
    pan_inferior: 0.40,
    carne: 0.75,      // Textura rugosa
    queso: 0.60,      // Fundido y adherente
    tocino: 0.25,     // Graso y resbaladizo
    cebolla: 0.45,
    pepinillos: 0.30, // Húmedos por salmuera
    pan_superior: 0.35
  };

  // Orden estricto culinario
  const CULINARY_ORDER = [
    'pan_inferior',
    'carne',
    'queso',
    'tocino',
    'cebolla',
    'pepinillos',
    'pan_superior'
  ];

  /**
   * Recalcula los targetY del apilamiento de todas las piezas activas
   */
  function updateTargetHeights() {
    const validPieces = activePieces.filter(p => p.state !== 'exploding');

    validPieces.sort((a, b) => {
      return CULINARY_ORDER.indexOf(a.type) - CULINARY_ORDER.indexOf(b.type);
    });

    // Empezamos sobre la superficie de la bandeja (-1.35 de pos Y + 0.175 de radio superior = -1.175)
    let currentY = -1.175;

    validPieces.forEach(piece => {
      piece.targetY = currentY;
      const h = INGREDIENT_HEIGHTS[piece.type] || 0.12;
      currentY += h;
    });
  }

  /**
   * Genera los ingredientes base (Pan inferior, Carne, Pan superior) cayendo con físicas inicialmente
   */
  function spawnBaseIngredients() {
    // 1. Pan Inferior
    const panInfGroup = createIngredientGroup('pan_inferior');
    panInfGroup.position.set(0, 7.5, 0);
    burgerGroup.add(panInfGroup);
    activePieces.push({
      group: panInfGroup,
      type: 'pan_inferior',
      state: 'falling',
      vx: 0,
      vy: -0.04,
      vz: 0,
      gravity: -0.012,
      bounceCount: 0,
      targetY: 0,
      rotVx: 0.015,
      rotVy: 0.01,
      rotVz: 0.015
    });

    // 2. Carne Patty Premium
    const carneGroup = createIngredientGroup('carne');
    carneGroup.position.set(0, 8.8, 0);
    burgerGroup.add(carneGroup);
    activePieces.push({
      group: carneGroup,
      type: 'carne',
      state: 'falling',
      vx: 0,
      vy: -0.04,
      vz: 0,
      gravity: -0.012,
      bounceCount: 0,
      targetY: 0,
      rotVx: -0.015,
      rotVy: -0.008,
      rotVz: 0.008
    });

    // 3. Pan Superior Corona
    const panSupGroup = createIngredientGroup('pan_superior');
    panSupGroup.position.set(0, 10.1, 0);
    burgerGroup.add(panSupGroup);
    activePieces.push({
      group: panSupGroup,
      type: 'pan_superior',
      state: 'falling',
      vx: 0,
      vy: -0.04,
      vz: 0,
      gravity: -0.012,
      bounceCount: 0,
      targetY: 0,
      rotVx: 0.008,
      rotVy: 0.015,
      rotVz: -0.008
    });

    updateTargetHeights();
  }

  /**
   * Spawnea un ingrediente en caída libre
   */
  function spawnIngredient(ingName) {
    const type = normalizeIngredientName(ingName);

    const exists = activePieces.some(p => p.type === type && p.state !== 'exploding');
    if (exists) return;

    // Lanzar el pan superior hacia arriba para que caiga de nuevo elásticamente sobre el nuevo ingrediente
    const panSuperiorPiece = activePieces.find(p => p.type === 'pan_superior');
    if (panSuperiorPiece) {
      panSuperiorPiece.group.position.y = Math.max(panSuperiorPiece.group.position.y + 1.8, 9.5);
      panSuperiorPiece.state = 'falling';
      panSuperiorPiece.vy = 0.04;
      panSuperiorPiece.bounceCount = 0;
    }

    const group = createIngredientGroup(type);

    // Variación sutil de posición de caída horizontal
    const startX = (Math.random() * 2 - 1) * 0.12;
    const startZ = (Math.random() * 2 - 1) * 0.12;
    const startY = 8.0;

    group.position.set(startX, startY, startZ);

    // Rotación aérea aleatoria
    group.rotation.set(
      (Math.random() * 2 - 1) * 0.2,
      Math.random() * Math.PI * 2,
      (Math.random() * 2 - 1) * 0.2
    );

    burgerGroup.add(group);

    const piece = {
      group: group,
      type: type,
      state: 'falling',
      vx: (Math.random() * 2 - 1) * 0.008,
      vy: -0.04 - Math.random() * 0.03,
      vz: (Math.random() * 2 - 1) * 0.008,
      gravity: -0.012,
      bounceCount: 0,
      targetY: 0, // Se calculará en updateTargetHeights()
      rotVx: (Math.random() * 2 - 1) * 0.03,
      rotVy: (Math.random() * 2 - 1) * 0.02,
      rotVz: (Math.random() * 2 - 1) * 0.03
    };

    activePieces.push(piece);
    updateTargetHeights();

    // Sincronizar explosión de partículas de fuego al agregar un topping
    triggerFlameBlast();
  }

  /**
   * Dispara una ráfaga térmica/llamarada ascendente de partículas incandescentes
   */
  function triggerFlameBlast() {
    const positions = flameGeometry.attributes.position.array;
    for (let i = 0; i < maxFlameParticles; i++) {
      const p = flameData[i];
      p.active = true;
      p.age = 0;
      p.lifetime = 20 + Math.random() * 25; // Duración corta e intensa

      // Brotan de la superficie del plato de corte (Y = -1.175)
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 2.2;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = -1.175;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      // Velocidad ascendente muy pronunciada y leve expansión radial
      p.vx = (Math.random() - 0.5) * 0.05 + Math.cos(angle) * 0.015;
      p.vy = 0.12 + Math.random() * 0.18;
      p.vz = (Math.random() - 0.5) * 0.05 + Math.sin(angle) * 0.015;
    }
    flameGeometry.attributes.position.needsUpdate = true;

    // Aplicar fuerza física ascendente temporal a los ingredientes que estén cayendo en este momento
    activePieces.forEach(piece => {
      if (piece.state === 'falling') {
        const heightDiff = Math.max(1.0, piece.group.position.y - (-1.175));
        const thermalPush = 0.12 / heightDiff; // Fuerza térmica dependiente de la cercanía a la brasa
        
        piece.vy = Math.max(piece.vy + thermalPush, 0.05); // Aplicamos el impulso ascendente vertical
        
        // Turbulencia angular inducida por la onda de calor
        piece.rotVx += (Math.random() - 0.5) * 0.06;
        piece.rotVy += (Math.random() - 0.5) * 0.06;
        piece.rotVz += (Math.random() - 0.5) * 0.06;
      }
    });
  }

  /**
   * Expulsa el ingrediente con fuerza centrífuga lateral e inicia su fade out
   */
  function removeIngredient(ingName) {
    const type = normalizeIngredientName(ingName);
    let removedIndex = -1;

    activePieces.forEach(piece => {
      if (piece.type === type && piece.state !== 'exploding') {
        piece.state = 'exploding';
        removedIndex = CULINARY_ORDER.indexOf(piece.type);

        // Fuerza centrífuga calculada desde el centro del plato
        const angle = Math.atan2(piece.group.position.z, piece.group.position.x) || (Math.random() * Math.PI * 2);
        const explosionForce = 0.18 + Math.random() * 0.1;

        piece.vx = Math.cos(angle) * explosionForce + (Math.random() * 0.04 - 0.02);
        piece.vy = 0.16 + Math.random() * 0.06; // Impulso vertical rústico
        piece.vz = Math.sin(angle) * explosionForce + (Math.random() * 0.04 - 0.02);

        // Giro caótico en explosión
        piece.rotVx = (Math.random() * 2 - 1) * 0.12;
        piece.rotVy = (Math.random() * 2 - 1) * 0.12;
        piece.rotVz = (Math.random() * 2 - 1) * 0.12;

        // Clonar materiales de los meshes para modular opacidad individualmente (desvanecimiento)
        piece.group.traverse(child => {
          if (child.isMesh) {
            if (Array.isArray(child.material)) {
              child.material = child.material.map(m => {
                const cloned = m.clone();
                cloned.transparent = true;
                return cloned;
              });
            } else if (child.material) {
              child.material = child.material.clone();
              child.material.transparent = true;
            }
          }
        });
      }
    });

    // Colapso físico de los ingredientes por encima del removido
    if (removedIndex !== -1) {
      activePieces.forEach(piece => {
        if (piece.state !== 'exploding' && CULINARY_ORDER.indexOf(piece.type) > removedIndex) {
          if (piece.state === 'settled') {
            piece.state = 'falling';
            piece.vy = -0.01; // Caída por colapso de soporte
            piece.bounceCount = 1; // Un pequeño rebote amortiguado al asentarse
          }
        }
      });
    }

    updateTargetHeights();
  }

  // 4. Iluminación Premium de Estudio
  const ambientLight = new THREE.AmbientLight(0xfff5e6, 0.72);
  scene.add(ambientLight);

  const mainLight = new THREE.SpotLight(0xffedd5, 5.0);
  mainLight.position.set(4, 9, 4);
  mainLight.angle = Math.PI / 4.5;
  mainLight.penumbra = 0.6;
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.width = 1024;
  mainLight.shadow.mapSize.height = 1024;
  mainLight.shadow.bias = -0.001;
  scene.add(mainLight);

  // Luz trasera/borde (Rim Light) azulada para contraste estético de metal y comida
  const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.6);
  rimLight.position.set(-6, 3, -4);
  scene.add(rimLight);

  // 5. Controles de Cámara y Arrastre del Ratón (Rotación 3D del burgerGroup)
  let isDragging = false;
  let prevMouseX = 0;
  let prevMouseY = 0;

  let targetRotX = 0.45;
  let targetRotY = 0.0;
  let targetScale = 1.0;
  let currentScale = 1.0;

  mouseDownHandler = (e) => {
    isDragging = true;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  };

  mouseMoveHandler = (e) => {
    if (!isDragging) return;
    const deltaX = e.clientX - prevMouseX;
    const deltaY = e.clientY - prevMouseY;

    targetRotY += deltaX * 0.0075;
    targetRotX += deltaY * 0.0075;

    // Limitar ángulo de inclinación vertical para no invertir la bandeja
    targetRotX = Math.max(0.12, Math.min(1.22, targetRotX));

    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  };

  mouseUpHandler = () => {
    isDragging = false;
  };

  // Soporte para dispositivos móviles táctiles
  touchStartHandler = (e) => {
    if (e.touches.length === 1) {
      isDragging = true;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;
    }
  };

  touchMoveHandler = (e) => {
    if (!isDragging || e.touches.length !== 1) return;
    const deltaX = e.touches[0].clientX - prevMouseX;
    const deltaY = e.touches[0].clientY - prevMouseY;

    targetRotY += deltaX * 0.0075;
    targetRotX += deltaY * 0.0075;
    targetRotX = Math.max(0.12, Math.min(1.22, targetRotX));

    prevMouseX = e.touches[0].clientX;
    prevMouseY = e.touches[0].clientY;
  };

  touchEndHandler = () => {
    isDragging = false;
  };

  container.addEventListener('mousedown', mouseDownHandler);
  container.addEventListener('mousemove', mouseMoveHandler);
  window.addEventListener('mouseup', mouseUpHandler);

  container.addEventListener('touchstart', touchStartHandler, { passive: true });
  container.addEventListener('touchmove', touchMoveHandler, { passive: true });
  window.addEventListener('touchend', touchEndHandler);

  // Inicializar base de hamburguesa (Pan inferior, Carne y Pan superior)
  spawnBaseIngredients();

  // 6. Suscripción a los cambios de estado de la hamburguesa
  unsubscribeBuilder = onBuilderChange((newState) => {
    // Escala del plato según el tamaño/escala seleccionado (Sencilla, Doble o Triple)
    if (newState.size === 'S' || newState.size === 'Sencilla') {
      targetScale = 0.82;
    } else if (newState.size === 'M' || newState.size === 'Doble') {
      targetScale = 0.98;
    } else if (newState.size === 'L' || newState.size === 'Triple') {
      targetScale = 1.15;
    }

    const normalizedNewIngredients = newState.toppings.map(normalizeIngredientName);

    // Añadir nuevos ingredientes en escena
    normalizedNewIngredients.forEach(ing => {
      if (!currentIngredientsList.includes(ing)) {
        spawnIngredient(ing);
      }
    });

    // Quitar ingredientes apagados en la UI
    currentIngredientsList.forEach(ing => {
      if (!normalizedNewIngredients.includes(ing)) {
        removeIngredient(ing);
      }
    });

    currentIngredientsList = [...normalizedNewIngredients];
  });

  // 7. Simulación Física y Bucle de Animación
  function animate() {
    animationFrameId = requestAnimationFrame(animate);

    // Interpolación suave para giros de cámara interactivos
    burgerGroup.rotation.y = THREE.MathUtils.lerp(burgerGroup.rotation.y, targetRotY, 0.08);
    burgerGroup.rotation.x = THREE.MathUtils.lerp(burgerGroup.rotation.x, targetRotX, 0.08);

    // Interpolación de escala responsiva al tamaño
    currentScale = THREE.MathUtils.lerp(currentScale, targetScale, 0.06);
    burgerGroup.scale.setScalar(currentScale);

    // Integración de físicas y colisiones
    for (let i = activePieces.length - 1; i >= 0; i--) {
      const piece = activePieces[i];

      if (piece.state === 'falling') {
        piece.vy += piece.gravity;
        piece.group.position.x += piece.vx;
        piece.group.position.y += piece.vy;
        piece.group.position.z += piece.vz;

        // Rotar durante caída
        piece.group.rotation.x += piece.rotVx;
        piece.group.rotation.y += piece.rotVy;
        piece.group.rotation.z += piece.rotVz;

        // Detección de colisión con el plano o el ingrediente de abajo
        if (piece.group.position.y <= piece.targetY) {
          piece.group.position.y = piece.targetY;

          const bounceCoeff = INGREDIENT_BOUNCE[piece.type] || 0.2;
          const frictionCoeff = INGREDIENT_FRICTION[piece.type] || 0.4;

          // Si la velocidad vertical de impacto es muy baja, la pieza se asienta definitivamente
          if (Math.abs(piece.vy) < 0.015) {
            piece.vy = 0;
            piece.vx = 0;
            piece.vz = 0;
            piece.rotVx = 0;
            piece.rotVy = 0;
            piece.rotVz = 0;
            piece.state = 'settled';

            // Leve toque asimétrico de inclinación para imitar el apilado manual imperfecto
            piece.group.rotation.x = (Math.random() * 0.04 - 0.02);
            piece.group.rotation.z = (Math.random() * 0.04 - 0.02);
          } else {
            // Inversión física elástica de la velocidad vertical
            piece.vy = -piece.vy * bounceCoeff;
            
            // Fricción lateral que frena el deslizamiento en la colisión
            piece.vx *= (1.0 - frictionCoeff);
            piece.vz *= (1.0 - frictionCoeff);

            // Rebote de giro angular amortiguado e imperfecto
            piece.rotVx *= -0.35;
            piece.rotVy *= 0.75;
            piece.rotVz *= -0.35;

            // Variabilidad física en el rebote lateral por imperfecciones superficiales
            piece.vx += (Math.random() - 0.5) * 0.004;
            piece.vz += (Math.random() - 0.5) * 0.004;
          }
        }
      } 
      else if (piece.state === 'exploding') {
        // Físicas del descarte por fuerza centrífuga
        piece.vy += -0.012; // gravedad en explosión
        piece.group.position.x += piece.vx;
        piece.group.position.y += piece.vy;
        piece.group.position.z += piece.vz;

        piece.group.rotation.x += piece.rotVx;
        piece.group.rotation.y += piece.rotVy;
        piece.group.rotation.z += piece.rotVz;

        // Encogimiento exponencial
        const s = piece.group.scale.x * 0.85;
        piece.group.scale.setScalar(s);

        // Desvanecimiento progresivo de opacidad (fade out suave)
        piece.group.traverse(child => {
          if (child.isMesh) {
            if (Array.isArray(child.material)) {
              child.material.forEach(m => {
                m.opacity = Math.max(0, m.opacity - 0.08);
              });
            } else if (child.material) {
              child.material.opacity = Math.max(0, child.material.opacity - 0.08);
            }
          }
        });

        // Eliminar y liberar recursos al caer o desaparecer de vista
        if (s < 0.03 || piece.group.position.y < -5.0) {
          // Dispose manual de los materiales clonados
          piece.group.traverse(child => {
            if (child.isMesh) {
              if (Array.isArray(child.material)) {
                child.material.forEach(m => m.dispose());
              } else if (child.material) {
                child.material.dispose();
              }
            }
          });
          burgerGroup.remove(piece.group);
          activePieces.splice(i, 1);
        }
      }
      else if (piece.state === 'settled') {
        // Ajuste progresivo suave si cambia la altura objetivo debajo
        if (Math.abs(piece.group.position.y - piece.targetY) > 0.002) {
          piece.group.position.y = THREE.MathUtils.lerp(piece.group.position.y, piece.targetY, 0.14);
        } else {
          piece.group.position.y = piece.targetY;
        }
      }
    }

    // Actualización y animación de las partículas del Flame Blast
    let flameNeedsUpdate = false;
    const flamePos = flameGeometry.attributes.position.array;
    for (let i = 0; i < maxFlameParticles; i++) {
      const p = flameData[i];
      if (p.active) {
        p.age++;

        // Aplicar velocidad
        flamePos[i * 3] += p.vx;
        flamePos[i * 3 + 1] += p.vy;
        flamePos[i * 3 + 2] += p.vz;

        // Desaceleración y resistencia del aire en la llamarada
        p.vy -= 0.0035;
        p.vx *= 0.97;
        p.vz *= 0.97;

        flameNeedsUpdate = true;

        // Desvanecimiento e inactividad al expirar su lifetime
        if (p.age >= p.lifetime) {
          p.active = false;
          flamePos[i * 3 + 1] = -999; // Retirar de la vista
        }
      }
    }
    if (flameNeedsUpdate) {
      flameGeometry.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }

  animate();

  // 8. Manejo del Redimensionamiento y Adaptabilidad Completa
  resizeHandler = () => {
    if (!container) return;
    const w = container.clientWidth;
    const h = container.clientHeight;

    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);

    // Ajustes responsivos de la cámara para que no se recorte la hamburguesa en pantallas verticales/móviles
    if (w < 600) {
      camera.position.set(0, 7.8, 12.8); // Alejar la cámara en móviles
    } else {
      camera.position.set(0, 6.2, 10.5); // Distancia estándar
    }
    camera.lookAt(new THREE.Vector3(0, 0, 0));
  };
  
  // Ejecutar ajuste de tamaño inicial
  resizeHandler();
  window.addEventListener('resize', resizeHandler);

  // 9. Destructor para liberar recursos del canvas y evitar fugas de memoria
  return {
    destroy: () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }

      // Eliminar manejadores de eventos
      if (container) {
        container.removeEventListener('mousedown', mouseDownHandler);
        container.removeEventListener('mousemove', mouseMoveHandler);
        container.removeEventListener('touchstart', touchStartHandler);
        container.removeEventListener('touchmove', touchMoveHandler);
      }
      window.removeEventListener('mouseup', mouseUpHandler);
      window.removeEventListener('touchend', touchEndHandler);
      window.removeEventListener('resize', resizeHandler);

      if (unsubscribeBuilder) {
        if (typeof unsubscribeBuilder === 'function') {
          try {
            unsubscribeBuilder();
          } catch(e){}
        }
      }

      // Recorrer la escena para eliminar de la GPU todas las geometrías y materiales instanciados dinámicamente
      scene.traverse((object) => {
        if (object.isMesh) {
          if (object.geometry) {
            object.geometry.dispose();
          }
          if (object.material) {
            if (Array.isArray(object.material)) {
              object.material.forEach(mat => {
                if (mat && typeof mat.dispose === 'function') mat.dispose();
              });
            } else {
              if (object.material.dispose && typeof object.material.dispose === 'function') {
                object.material.dispose();
              }
            }
          }
        }
      });

      // Liberar recursos de las variables globales de caché de assets
      geometriesToDispose.forEach(geom => {
        if (geom && typeof geom.dispose === 'function') geom.dispose();
      });
      geometriesToDispose.length = 0;
      Object.keys(geometries).forEach(key => {
        if (geometries[key]) geometries[key].dispose();
        delete geometries[key];
      });

      materialsToDispose.forEach(mat => {
        if (mat && typeof mat.dispose === 'function') mat.dispose();
      });
      materialsToDispose.length = 0;
      Object.keys(materials).forEach(key => {
        if (materials[key]) materials[key].dispose();
        delete materials[key];
      });

      texturesToDispose.forEach(tex => {
        if (tex && typeof tex.dispose === 'function') tex.dispose();
      });
      texturesToDispose.length = 0;
      if (woodTexture) {
        woodTexture.dispose();
        woodTexture = null;
      }

      renderer.dispose();
      if (container) {
        container.innerHTML = '';
      }
    },
    triggerFlameBlast: triggerFlameBlast
  };
}
