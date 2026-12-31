'use strict';

const API_URL = 'http://localhost:3000/api';

let products = [];
let productsLoaded = false;
let productsError = false;

const $ = id => document.getElementById(id);

const money = amount => '$' + Number(amount).toFixed(2);

const escapeHTML = value => String(value ?? '').replace(
  /[&<>"']/g,
  char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]
);

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

let cart = load('ghaym-cart', {});
let wishlist = load('ghaym-wishlist', []);
let onlyWishlist = false;
let category = 'all';

const requestedCategory =
  new URLSearchParams(location.search).get('category');

if (['all', 'women', 'men', 'unisex'].includes(requestedCategory)) {
  category = requestedCategory;
}

const scentTypes = {
  1: ['floral', 'musk'],
  2: ['citrus', 'woody', 'amber'],
  3: ['floral', 'woody'],
  4: ['citrus', 'musk']
};

let toastTimer;

function notify(message) {
  $('toast').textContent = message;
  $('toast').classList.add('visible');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    $('toast').classList.remove('visible');
  }, 2500);
}

// LOAD PRODUCTS FROM DATABASE

async function loadProducts() {
  $('productGrid').innerHTML =
    '<p class="empty">Loading fragrances...</p>';

  try {
    const response = await fetch(`${API_URL}/products`);

    if (!response.ok) {
      throw new Error('Unable to load products');
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('Invalid products response');
    }

    products = data.map(product => ({
      ...product,
      id: Number(product.id),
      price: Number(product.price),
      name: String(product.name || ''),
      notes: String(product.notes || ''),
      image: String(product.image || '')
        .replace(/^assets\/images\//, ''),
      color: /^#[0-9a-f]{6}$/i.test(product.color || '')
        ? product.color
        : '#d69ba7'
    }));

    productsLoaded = true;
    productsError = false;

    renderProducts();
    renderCart();

  } catch (error) {
    console.error(error);

    productsError = true;

    renderProducts();
    renderCart();

    notify('Unable to connect to the server');
  }
}

// IMAGES

function prepareImages(root = document) {
  root.querySelectorAll('img[data-optional]').forEach(img => {
    const update = ok => {
      img.hidden = !ok;
      img.style.display = ok ? '' : 'none';
      img.parentElement.classList.toggle('has-image', ok);
    };

    img.addEventListener('load', () => update(true), {
      once: true
    });

    img.addEventListener('error', () => update(false), {
      once: true
    });

    if (img.complete) {
      update(img.naturalWidth > 0);
    } else {
      update(false);
    }
  });
}

// PRODUCTS AND FILTERS

function renderProducts() {
  if (productsError) {
    $('productGrid').innerHTML =
      '<p class="empty">Unable to load fragrances. Please try again.</p>';
    return;
  }

  if (!productsLoaded) return;

  const search = $('searchInput').value.trim().toLowerCase();

  const maxPrice = Number($('priceFilter').value);

  $('priceValue').textContent = '$' + maxPrice;

  const scents = [
    ...document.querySelectorAll('[name="scent"]:checked')
  ].map(input => input.value);

  const filtered = products.filter(p =>
    (category === 'all' || p.category === category) &&
    p.price <= maxPrice &&
    (!onlyWishlist || wishlist.includes(p.id)) &&
    (!scents.length || scents.some(s =>
      (scentTypes[p.id] || []).includes(s) ||
      p.notes.toLowerCase().includes(s)
    )) &&
    (p.name + ' ' + p.notes).toLowerCase().includes(search)
  );

  const sort = $('sortFilter').value;

  if (sort === 'low') {
    filtered.sort((a, b) => a.price - b.price);
  }

  if (sort === 'high') {
    filtered.sort((a, b) => b.price - a.price);
  }

  if (sort === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }

  const labels = {
    all: 'All Fragrances',
    women: 'For Her',
    men: 'For Him',
    unisex: 'Unisex'
  };

  $('resultsTitle').textContent =
    `${onlyWishlist ? 'Your Wishlist' : labels[category]} (${filtered.length})`;

  document.querySelectorAll('[name="category"]').forEach(input => {
    input.checked = input.value === category;
  });

  document.querySelectorAll('.category-tabs button').forEach(button => {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.category === category)
    );
  });

  $('wishlistToggle').setAttribute(
    'aria-pressed',
    String(onlyWishlist)
  );

  $('productGrid').innerHTML = filtered.map(p => `
    <article class="product-card">

      <div class="product-art" style="--bottle:${p.color}">

        <span class="bottle" aria-hidden="true">GHAYM</span>

        <img src="assets/images/${escapeHTML(p.image)}"
             alt="${escapeHTML(p.name)} fragrance"
             data-optional>

        <button
          class="heart ${wishlist.includes(p.id) ? 'saved' : ''}"
          data-wish="${p.id}"
          aria-label="${wishlist.includes(p.id) ? 'Remove' : 'Save'} ${escapeHTML(p.name)}"
          aria-pressed="${wishlist.includes(p.id)}">

          ${wishlist.includes(p.id) ? '♥' : '♡'}

        </button>

      </div>

      <div class="product-info">

        <button class="product-title" data-details="${p.id}">
          ${escapeHTML(p.name)}
        </button>

        <p class="notes">${escapeHTML(p.notes)}</p>

        <div class="product-bottom">

          <strong>${money(p.price)}</strong>

          <button class="add-btn" data-add="${p.id}">
            Add to Cart →
          </button>

        </div>

      </div>

    </article>
  `).join('') || '<p class="empty">No fragrances match your filters.</p>';

  prepareImages($('productGrid'));
}

function resetFilters() {
  category = 'all';
  onlyWishlist = false;

  $('searchInput').value = '';
  $('priceFilter').value = '120';
  $('sortFilter').value = 'default';

  document.querySelectorAll('[name="scent"]').forEach(input => {
    input.checked = false;
  });

  renderProducts();
}

// CART

function addToCart(id) {
  if (!products.some(p => p.id === id)) return;

  cart[id] = (Number(cart[id]) || 0) + 1;

  save('ghaym-cart', cart);

  renderCart();

  notify('Added to your bag');
}

function renderCart() {
  if (!productsLoaded) {
    $('checkoutBtn').disabled = true;

    $('cartItems').textContent = productsError
      ? 'Unable to load your shopping bag.'
      : 'Loading your shopping bag...';

    return;
  }

  const items = products.filter(p => Number(cart[p.id]) > 0);

  $('cartCount').textContent = items.reduce(
    (n, p) => n + Number(cart[p.id]), 0
  );

  $('cartItems').innerHTML = items.map(p => `
    <div class="cart-row">

      <div>
        <strong>${escapeHTML(p.name)}</strong>
        <small>${money(p.price * Number(cart[p.id]))}</small>
      </div>

      <div class="quantity">

        <button data-change="${p.id}"
                data-delta="-1"
                aria-label="Remove one ${escapeHTML(p.name)}">
          −
        </button>

        <span>${Number(cart[p.id])}</span>

        <button data-change="${p.id}"
                data-delta="1"
                aria-label="Add one ${escapeHTML(p.name)}">
          +
        </button>

      </div>

    </div>
  `).join('') || '<p>Your shopping bag is empty.</p>';

  $('cartTotal').textContent = money(
    items.reduce(
      (n, p) => n + p.price * Number(cart[p.id]), 0
    )
  );

  $('checkoutBtn').disabled = items.length === 0;
}

// MODAL

function openModal(title, body) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = body;

  if (!$('modal').open) {
    $('modal').showModal();
  }

  prepareImages($('modalBody'));
}

// PRODUCT DETAILS

function showProduct(id) {
  window.location.href = 'product.html?id=' + id;
}

// PRODUCT EVENTS

document.addEventListener('click', event => {
  const button = event.target.closest('button');

  if (!button) return;

  if (button.dataset.add) {
    addToCart(Number(button.dataset.add));
  }

  if (button.dataset.details) {
    showProduct(Number(button.dataset.details));
  }

  if (button.dataset.wish) {
    const id = Number(button.dataset.wish);

    wishlist = wishlist.includes(id)
      ? wishlist.filter(x => x !== id)
      : [...wishlist, id];

    save('ghaym-wishlist', wishlist);

    renderProducts();
  }

  if (button.dataset.change) {
    const id = Number(button.dataset.change);

    cart[id] = (Number(cart[id]) || 0)
      + Number(button.dataset.delta);

    if (cart[id] <= 0) {
      delete cart[id];
    }

    save('ghaym-cart', cart);

    renderCart();
  }

  if (button.dataset.category) {
    category = button.dataset.category;
    onlyWishlist = false;

    renderProducts();
  }

  if (button.dataset.close) {
    $(button.dataset.close)?.close();
  }
});

// FILTER EVENTS

$('searchInput').addEventListener('input', renderProducts);

$('priceFilter').addEventListener('input', renderProducts);

$('sortFilter').addEventListener('change', renderProducts);

document.querySelectorAll('[name="category"]').forEach(input => {
  input.addEventListener('change', () => {
    category = input.value;
    onlyWishlist = false;

    renderProducts();
  });
});

document.querySelectorAll('[name="scent"]').forEach(input => {
  input.addEventListener('change', renderProducts);
});

$('clearFilters').addEventListener('click', resetFilters);

// FOOTER CATEGORIES

document.querySelectorAll('[data-footer-category]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();

    resetFilters();

    category = link.dataset.footerCategory;

    renderProducts();

    $('catalog').scrollIntoView({
      behavior: 'smooth'
    });
  });
});

// SEARCH

$('searchToggle').addEventListener('click', () => {
  $('catalog').scrollIntoView({
    behavior: 'smooth'
  });

  $('searchInput').focus({
    preventScroll: true
  });
});

// WISHLIST

$('wishlistToggle').addEventListener('click', () => {
  const next = !onlyWishlist;

  resetFilters();

  onlyWishlist = next;

  renderProducts();

  $('catalog').scrollIntoView({
    behavior: 'smooth'
  });
});

// SHOPPING BAG

$('cartToggle').addEventListener('click', () => {
  renderCart();

  if (!$('cartDialog').open) {
    $('cartDialog').showModal();
  }
});

// MOBILE MENU

$('menuToggle').addEventListener('click', () => {
  const open = $('navLinks').classList.toggle('open');

  $('menuToggle').setAttribute(
    'aria-expanded',
    String(open)
  );
});

document.querySelectorAll('#navLinks a').forEach(link => {
  link.addEventListener('click', () => {
    $('navLinks').classList.remove('open');

    $('menuToggle').setAttribute(
      'aria-expanded',
      'false'
    );
  });
});

// ACCOUNT PAGE

$('accountBtn').addEventListener('click', event => {
  event.preventDefault();

  const token = localStorage.getItem('ghaym-token');

  window.location.href = token
    ? 'account.html'
    : 'auth.html';
});

// CHECKOUT PAGE

$('checkoutBtn').addEventListener('click', () => {
  const items = products.filter(
    p => Number(cart[p.id]) > 0
  );

  if (!items.length) {
    notify('Your shopping bag is empty');
    return;
  }

  if (!save('ghaym-cart', cart)) {
    notify('Unable to save your shopping bag');
    return;
  }

  $('cartDialog').close();

  window.location.href = 'checkout.html';
});

// HELP

$('helpBtn').addEventListener('click', () => {
  openModal(
    'Shipping & Returns',
    '<p class="dialog-copy">Shipping and return policies will be added before the real store launches.</p>'
  );
});

// NEWSLETTER

$('newsletterForm').addEventListener('submit', event => {
  event.preventDefault();

  $('newsletterStatus').textContent =
    'Demo only — your email was not submitted.';

  event.target.reset();
});

// SYNC SAVED DATA

function syncSaved() {
  cart = load('ghaym-cart', {});
  wishlist = load('ghaym-wishlist', []);

  renderProducts();
  renderCart();
}

window.addEventListener('pageshow', syncSaved);

window.addEventListener('storage', syncSaved);

// INITIALIZE

prepareImages();

renderCart();

loadProducts();