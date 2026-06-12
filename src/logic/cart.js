// src/logic/cart.js

// Lista en memoria para almacenar los elementos del carrito.
// Se inicializa desde localStorage si existe.
let cart = [];
const callbacks = [];

try {
  const savedCart = localStorage.getItem('la_capital_cart');
  if (savedCart) {
    cart = JSON.parse(savedCart);
  }
} catch (error) {
  console.error('Error al cargar el carrito desde localStorage:', error);
}

// Guarda el estado actual en localStorage y ejecuta los callbacks registrados
function saveAndNotify() {
  try {
    localStorage.setItem('la_capital_cart', JSON.stringify(cart));
  } catch (error) {
    console.error('Error al guardar el carrito en localStorage:', error);
  }
  callbacks.forEach(callback => {
    try {
      callback(cart);
    } catch (e) {
      console.error('Error en el callback del carrito:', e);
    }
  });
}

// Función auxiliar para comparar si dos elementos del carrito son idénticos
function isIdentical(itemA, itemB) {
  if (itemA.type !== itemB.type) return false;

  if (itemA.type === 'menu') {
    return itemA.id === itemB.id;
  }

  if (itemA.type === 'custom') {
    // Normalizar la comparación de tamaños (S = Sencilla, M = Doble, L = Triple)
    const sizeMap = {
      'S': 'Sencilla', 'M': 'Doble', 'L': 'Triple',
      'Sencilla': 'Sencilla', 'Doble': 'Doble', 'Triple': 'Triple'
    };
    const sizeA = sizeMap[itemA.size] || itemA.size;
    const sizeB = sizeMap[itemB.size] || itemB.size;
    if (sizeA !== sizeB) return false;
    
    const toppingsA = itemA.toppings || [];
    const toppingsB = itemB.toppings || [];
    
    if (toppingsA.length !== toppingsB.length) return false;
    
    // Comparar normalizando a minúsculas y ordenando
    const sortedA = [...toppingsA].map(t => t.toLowerCase().trim()).sort();
    const sortedB = [...toppingsB].map(t => t.toLowerCase().trim()).sort();
    
    return sortedA.every((topping, index) => topping === sortedB[index]);
  }

  return false;
}

/**
 * Añade un elemento al carrito. Si ya existe uno idéntico (mismo tipo, tamaño e ingredientes), incrementa su cantidad.
 * @param {Object} item - El elemento a añadir al carrito.
 */
export function addToCart(item) {
  let itemToAdd = { ...item };
  if (itemToAdd.type === 'custom' && Array.isArray(itemToAdd.toppings)) {
    // Ordenar toppings alfabéticamente y normalizar para guardarlos de forma limpia
    // Esto asegura que la agrupación en el carrito funcione siempre de forma predecible
    itemToAdd.toppings = [...itemToAdd.toppings]
      .map(t => t.toLowerCase().trim())
      .sort();
  }

  const existingIndex = cart.findIndex(cartItem => isIdentical(cartItem, itemToAdd));
  
  if (existingIndex !== -1) {
    cart[existingIndex].quantity += itemToAdd.quantity || 1;
  } else {
    cart.push({ ...itemToAdd, quantity: itemToAdd.quantity || 1 });
  }
  
  saveAndNotify();
}

/**
 * Elimina un elemento del carrito por su índice.
 * @param {number} index - El índice del elemento a eliminar.
 */
export function removeFromCart(index) {
  if (index >= 0 && index < cart.length) {
    cart.splice(index, 1);
    saveAndNotify();
  }
}

/**
 * Modifica la cantidad de un elemento. Si llega a 0 o menos, se elimina.
 * @param {number} index - El índice del elemento.
 * @param {number} delta - El cambio de cantidad (ej. +1 o -1).
 */
export function updateQuantity(index, delta) {
  if (index >= 0 && index < cart.length) {
    cart[index].quantity += delta;
    if (cart[index].quantity <= 0) {
      cart.splice(index, 1);
    }
    saveAndNotify();
  }
}

/**
 * Retorna la lista de elementos en el carrito.
 * @returns {Array} Lista de elementos del carrito.
 */
export function getCart() {
  return [...cart];
}

/**
 * Retorna el costo total de los productos en el carrito en Córdobas (C$).
 * @returns {number} Costo total.
 */
export function getCartTotal() {
  return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
}

/**
 * Formatea un valor numérico a la moneda de Córdobas (C$).
 * @param {number} amount - El monto a formatear.
 * @returns {string} El monto formateado con el símbolo C$.
 */
export function formatCurrency(amount) {
  return `C$${amount.toFixed(2)}`;
}

/**
 * Retorna la cantidad total de artículos en el carrito.
 * @returns {number} Cantidad total.
 */
export function getCartCount() {
  return cart.reduce((count, item) => count + item.quantity, 0);
}

/**
 * Registra un callback que se ejecutará cada vez que el carrito cambie.
 * @param {Function} callback - Función callback que recibe el carrito actualizado.
 */
export function onCartChange(callback) {
  if (typeof callback === 'function') {
    callbacks.push(callback);
    // Ejecutar inmediatamente para sincronizar el estado inicial
    callback(cart);
  }
}

/**
 * Limpia por completo el carrito de compras.
 */
export function clearCart() {
  cart = [];
  saveAndNotify();
}

