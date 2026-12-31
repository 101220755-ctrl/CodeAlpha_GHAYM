'use strict';

// API Configuration

const API_URL = 'http://localhost:3000/api';

let products = [];
let productsLoaded = false;
let productsError = false;

// Helpers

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

// Local Storage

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
let toastTimer;

// Notifications

function notify(message) {

    if (!$('toast')) return;

    $('toast').textContent = message;
    $('toast').classList.add('visible');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $('toast').classList.remove('visible');
    }, 2500);
}

// ==========================================
// LOAD PRODUCTS FROM DATABASE
// ==========================================

async function loadProducts() {

    if ($('productGrid')) {
        $('productGrid').innerHTML =
            '<p class="empty">Loading fragrances...</p>';
    }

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

            notes: product.notes || '',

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

// ==========================================
// IMAGES
// ==========================================

function prepareImages(root = document) {

    root.querySelectorAll('img[data-optional]').forEach(img => {

        const update = ok => {

            img.hidden = !ok;
            img.style.display = ok ? '' : 'none';

            img.parentElement.classList.toggle(
                'has-image',
                ok
            );
        };

        img.addEventListener(
            'load',
            () => update(true),
            { once: true }
        );

        img.addEventListener(
            'error',
            () => update(false),
            { once: true }
        );

        if (img.complete) {
            update(img.naturalWidth > 0);
        } else {
            update(false);
        }
    });
}

// ==========================================
// RENDER PRODUCTS
// ==========================================

function renderProducts() {

    if (!$('productGrid')) return;

    if (productsError) {

        $('productGrid').innerHTML =
            '<p class="empty">Unable to load fragrances. Please try again.</p>';

        return;
    }

    if (!productsLoaded) return;

    const search = ($('searchInput')?.value || '')
        .trim().toLowerCase();

    const category = $('categoryFilter')?.value || 'all';

    const filtered = products.filter(p =>

        (category === 'all' || p.category === category) &&

        (!onlyWishlist || wishlist.includes(p.id)) &&

        (p.name + ' ' + p.notes)
            .toLowerCase()
            .includes(search)
    );

    if ($('shopStatus')) {

        $('shopStatus').textContent = onlyWishlist
            ? 'Showing your wishlist'
            : '';
    }

    $('productGrid').innerHTML = filtered.map(p => `

        <article class="product-card">

            <div class="product-art"
                 style="--bottle:${p.color}">

                <span class="bottle" aria-hidden="true">
                    GHAYM
                </span>

                <img src="assets/images/${escapeHTML(p.image)}"
                     alt="${escapeHTML(p.name)} fragrance"
                     data-optional>

                <button
                    class="heart ${wishlist.includes(p.id) ? 'saved' : ''}"
                    data-wish="${p.id}"
                    aria-label="Save ${escapeHTML(p.name)}"
                    aria-pressed="${wishlist.includes(p.id)}">

                    ${wishlist.includes(p.id) ? '♥' : '♡'}

                </button>

            </div>

            <div class="product-info">

                <button class="product-title"
                        data-details="${p.id}">

                    ${escapeHTML(p.name)}

                </button>

                <p class="notes">${escapeHTML(p.notes)}</p>

                <div class="product-bottom">

                    <strong>${money(p.price)}</strong>

                    <button class="add-btn"
                            data-add="${p.id}">

                        Add to bag

                    </button>

                </div>

            </div>

        </article>

    `).join('') || '<p class="empty">No fragrances found.</p>';

    prepareImages($('productGrid'));
}

// ==========================================
// CATEGORY FILTER
// ==========================================

function setCategory(category) {

    if ($('categoryFilter')) {
        $('categoryFilter').value = category;
    }

    if ($('searchInput')) {
        $('searchInput').value = '';
    }

    onlyWishlist = false;

    $('wishlistToggle')?.setAttribute(
        'aria-pressed',
        'false'
    );

    renderProducts();

    $('shop')?.scrollIntoView({
        behavior: 'smooth'
    });
}

// ==========================================
// ADD TO CART
// ==========================================

function addToCart(id) {

    if (!products.some(p => p.id === id)) return;

    cart[id] = (Number(cart[id]) || 0) + 1;

    save('ghaym-cart', cart);

    renderCart();

    notify('Added to your bag');
}

// ==========================================
// RENDER CART
// ==========================================

function renderCart() {

    if (!productsLoaded) {

        if ($('checkoutBtn')) {
            $('checkoutBtn').disabled = true;
        }

        if ($('cartItems')) {

            $('cartItems').textContent = productsError
                ? 'Unable to load your shopping bag.'
                : 'Loading your shopping bag...';
        }

        return;
    }

    const items = products.filter(
        p => Number(cart[p.id]) > 0
    );

    const count = items.reduce(
        (n, p) => n + Number(cart[p.id]),
        0
    );

    if ($('cartCount')) {
        $('cartCount').textContent = count;
    }

    if ($('cartItems')) {

        $('cartItems').innerHTML = items.map(p => `

            <div class="cart-row">

                <div>

                    <strong>${escapeHTML(p.name)}</strong>

                    <small>
                        ${money(p.price * cart[p.id])}
                    </small>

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
    }

    const total = items.reduce(
        (n, p) => n + p.price * Number(cart[p.id]),
        0
    );

    if ($('cartTotal')) {
        $('cartTotal').textContent = money(total);
    }

    if ($('checkoutBtn')) {
        $('checkoutBtn').disabled = items.length === 0;
    }
}

// ==========================================
// MODAL
// ==========================================

function openModal(title, body) {

    if (!$('modal')) return;

    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = body;

    if (!$('modal').open) {
        $('modal').showModal();
    }

    prepareImages($('modalBody'));
}

// ==========================================
// PRODUCT DETAILS PAGE
// ==========================================

function showProduct(id) {

    window.location.href = 'product.html?id=' + id;
}

// ==========================================
// PRODUCT AND CART EVENTS
// ==========================================

document.addEventListener('click', event => {

    const button = event.target.closest('button');

    if (!button) return;

    // Add product

    if (button.dataset.add) {

        addToCart(Number(button.dataset.add));
    }

    // Product details

    if (button.dataset.details) {

        showProduct(Number(button.dataset.details));
    }

    // Wishlist

    if (button.dataset.wish) {

        const id = Number(button.dataset.wish);

        wishlist = wishlist.includes(id)
            ? wishlist.filter(x => x !== id)
            : [...wishlist, id];

        save('ghaym-wishlist', wishlist);

        renderProducts();
    }

    // Change quantity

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

    // Open category page

    if (button.dataset.category) {

        window.location.href =
            'shop.html?category=' +
            encodeURIComponent(button.dataset.category);
    }

    // Close dialogs

    if (button.dataset.close) {

        $(button.dataset.close)?.close();
    }
});

// ==========================================
// SEARCH
// ==========================================

$('searchInput')?.addEventListener(
    'input',
    renderProducts
);

// Category Filter

$('categoryFilter')?.addEventListener(
    'change',
    renderProducts
);

// View All

$('resetFilters')?.addEventListener('click', () => {

    window.location.href = 'shop.html';
});

// Footer Categories

document.querySelectorAll(
    '[data-footer-category]'
).forEach(link => {

    link.addEventListener('click', event => {

        event.preventDefault();

        window.location.href =
            'shop.html?category=' +
            encodeURIComponent(link.dataset.footerCategory);
    });
});

// Search Icon

$('searchToggle')?.addEventListener('click', () => {

    $('shop')?.scrollIntoView({
        behavior: 'smooth'
    });

    $('searchInput')?.focus({
        preventScroll: true
    });
});

// ==========================================
// WISHLIST ICON
// ==========================================

$('wishlistToggle')?.addEventListener('click', () => {

    onlyWishlist = !onlyWishlist;

    $('wishlistToggle').setAttribute(
        'aria-pressed',
        String(onlyWishlist)
    );

    if ($('categoryFilter')) {
        $('categoryFilter').value = 'all';
    }

    if ($('searchInput')) {
        $('searchInput').value = '';
    }

    renderProducts();

    $('shop')?.scrollIntoView({
        behavior: 'smooth'
    });
});

// ==========================================
// SHOPPING BAG
// ==========================================

$('cartToggle')?.addEventListener('click', () => {

    renderCart();

    $('cartDialog')?.showModal();
});

// ==========================================
// MOBILE MENU
// ==========================================

$('menuToggle')?.addEventListener('click', () => {

    if (!$('navLinks')) return;

    const open = $('navLinks')
        .classList.toggle('open');

    $('menuToggle').setAttribute(
        'aria-expanded',
        String(open)
    );
});

document.querySelectorAll('#navLinks a').forEach(link => {

    link.addEventListener('click', () => {

        $('navLinks')?.classList.remove('open');

        $('menuToggle')?.setAttribute(
            'aria-expanded',
            'false'
        );
    });
});

// ==========================================
// ACCOUNT PAGE
// ==========================================

$('accountBtn')?.addEventListener('click', event => {

    event.preventDefault();

    const token = localStorage.getItem('ghaym-token');

    window.location.href = token
        ? 'account.html'
        : 'auth.html';
});

// ==========================================
// CHECKOUT PAGE
// ==========================================

$('checkoutBtn')?.addEventListener('click', () => {

    const items = products.filter(
        p => Number(cart[p.id]) > 0
    );

    if (items.length === 0) {

        notify('Your shopping bag is empty');

        return;
    }

    const saved = save('ghaym-cart', cart);

    if (!saved) {

        notify('Unable to save your shopping bag');

        return;
    }

    $('cartDialog')?.close();

    window.location.href = 'checkout.html';
});

// ==========================================
// PERFUME QUIZ PAGE
// ==========================================

$('quizBtn')?.addEventListener('click', event => {

    event.preventDefault();

    window.location.href = 'quiz.html';
});

// ==========================================
// GIFT THE SCENT - SPIN THE SKY
// ==========================================

$('giftBtn')?.addEventListener('click', event => {

    event.preventDefault();

    window.location.href = 'gift.html';
});

// ==========================================
// OUR STORY PAGE
// ==========================================

$('storyBtn')?.addEventListener('click', event => {

    event.preventDefault();

    window.location.href = 'about.html';
});

// ==========================================
// SHIPPING AND RETURNS
// ==========================================

$('helpBtn')?.addEventListener('click', () => {

    openModal(
        'Shipping & Returns',
        `
        <p class="dialog-copy">
            Shipping and return policies will be added
            before the real store launches.
        </p>
        `
    );
});

// ==========================================
// NEWSLETTER
// ==========================================

$('newsletterForm')?.addEventListener('submit', event => {

    event.preventDefault();

    if ($('newsletterStatus')) {

        $('newsletterStatus').textContent =
            'Demo only — your email was not submitted.';
    }

    event.target.reset();
});

// ==========================================
// SYNC CART AND WISHLIST
// ==========================================

function syncSaved() {

    cart = load('ghaym-cart', {});

    wishlist = load('ghaym-wishlist', []);

    renderProducts();

    renderCart();
}

window.addEventListener('pageshow', syncSaved);

window.addEventListener('storage', syncSaved);

// ==========================================
// INITIALIZE CATEGORY FROM URL
// ==========================================

const params = new URLSearchParams(
    window.location.search
);

const selectedCategory = params.get('category');

if (
    $('categoryFilter') &&
    ['women', 'men', 'unisex', 'all'].includes(selectedCategory)
) {

    $('categoryFilter').value = selectedCategory;
}

// ==========================================
// INITIALIZE
// ==========================================

prepareImages();

renderCart();

loadProducts();