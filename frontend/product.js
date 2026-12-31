'use strict';

const API_URL = "http://localhost:3000/api/products";

const $ = id => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
const productId = Number(params.get("id"));

let products = [];
let product = null;
let quantity = 1;
let toastTimer;

// Format Price

function money(price) {
    return "$" + Number(price).toFixed(2);
}

// Normalize Database Products

function normalizeProduct(p) {
    return {
        ...p,
        id: Number(p.id),
        price: Number(p.price),
        image: String(p.image || "")
            .replace(/^assets\/images\//, ""),
        notes: String(p.notes || "")
            .split("·")
            .map(note => note.trim())
            .filter(Boolean)
    };
}

// Load Cart

function loadCart() {
    try {
        return JSON.parse(
            localStorage.getItem("ghaym-cart")
        ) || {};
    } catch {
        return {};
    }
}

// Save Cart

function saveCart(cart) {
    try {
        localStorage.setItem(
            "ghaym-cart",
            JSON.stringify(cart)
        );

        return true;

    } catch {
        $("productStatus").textContent =
            "Unable to save your shopping bag.";

        return false;
    }
}

// Notifications

function notify(message) {

    $("toast").textContent = message;
    $("toast").classList.add("visible");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $("toast").classList.remove("visible");
    }, 2500);
}

// Load Products From Database

async function loadProducts() {

    $("productStatus").textContent =
        "Loading fragrance...";

    $("productDetails").hidden = true;

    try {

        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to load products");
        }

        const data = await response.json();

        products = data.map(normalizeProduct);

        product = products.find(
            p => p.id === productId
        );

        if (!product) {

            $("productStatus").textContent =
                "Fragrance not found. Please return to the Shop.";

            renderCart();

            return;
        }

        renderProduct();
        renderCart();

        $("productStatus").textContent = "";

    } catch (error) {

        console.error(error);

        $("productStatus").textContent =
            "Unable to load fragrance. Please try again.";

        $("cartItems").textContent =
            "Unable to load your shopping bag.";
    }
}

// Render Product Details

function renderProduct() {

    document.title = product.name + " | GHAYM";

    $("productImage").src =
        "assets/images/" + product.image;

    $("productImage").alt =
        product.name + " fragrance";

    $("breadcrumbName").textContent = product.name;

    $("productName").textContent = product.name;

    $("productPrice").textContent =
        money(product.price);

    $("productDescription").textContent =
        product.description || "";

    $("productNotes").replaceChildren();

    product.notes.forEach(note => {

        const span = document.createElement("span");

        span.textContent = note;

        $("productNotes").appendChild(span);
    });

    $("productDetails").hidden = false;

    updateQuantity();
}

// Update Quantity

function updateQuantity() {

    if (!product) return;

    $("quantity").textContent = quantity;

    $("addToCart").textContent =
        "Add to Cart · " +
        money(product.price * quantity);

    $("minus").disabled = quantity === 1;

    $("plus").disabled = quantity === 99;
}

// Increase Quantity

$("plus").addEventListener("click", () => {

    if (quantity < 99) {
        quantity++;
    }

    updateQuantity();
});

// Decrease Quantity

$("minus").addEventListener("click", () => {

    if (quantity > 1) {
        quantity--;
    }

    updateQuantity();
});

// Add To Cart

$("addToCart").addEventListener("click", () => {

    if (!product) return;

    const cart = loadCart();

    cart[product.id] =
        Number(cart[product.id] || 0) + quantity;

    if (!saveCart(cart)) return;

    renderCart();

    notify("Added to your bag");
});

// Render Shopping Bag

function renderCart() {

    const cart = loadCart();

    const items = products.filter(
        p => Number(cart[p.id]) > 0
    );

    const count = items.reduce(
        (total, p) => total + Number(cart[p.id]),
        0
    );

    $("cartCount").textContent = count;

    $("cartItems").replaceChildren();

    if (items.length === 0) {

        const empty = document.createElement("p");

        empty.textContent =
            "Your shopping bag is empty.";

        $("cartItems").appendChild(empty);
    }

    items.forEach(p => {

        const row = document.createElement("div");
        row.className = "cart-row";

        const info = document.createElement("div");

        const name = document.createElement("strong");
        name.textContent = p.name;

        const price = document.createElement("small");
        price.textContent =
            money(p.price * Number(cart[p.id]));

        info.append(name, price);

        const controls = document.createElement("div");
        controls.className = "quantity";

        const minus = document.createElement("button");
        minus.textContent = "−";
        minus.dataset.change = p.id;
        minus.dataset.delta = "-1";

        const qty = document.createElement("span");
        qty.textContent = Number(cart[p.id]);

        const plus = document.createElement("button");
        plus.textContent = "+";
        plus.dataset.change = p.id;
        plus.dataset.delta = "1";

        controls.append(minus, qty, plus);

        row.append(info, controls);

        $("cartItems").appendChild(row);
    });

    const total = items.reduce(
        (sum, p) => sum +
            p.price * Number(cart[p.id]),
        0
    );

    $("cartTotal").textContent = money(total);

    if ($("checkoutBtn")) {
        $("checkoutBtn").disabled =
            items.length === 0;
    }
}

// Change Cart Quantity

$("cartItems").addEventListener("click", event => {

    const button = event.target.closest("[data-change]");

    if (!button) return;

    const id = Number(button.dataset.change);
    const delta = Number(button.dataset.delta);

    const cart = loadCart();

    cart[id] = Number(cart[id] || 0) + delta;

    if (cart[id] <= 0) {
        delete cart[id];
    }

    if (saveCart(cart)) {
        renderCart();
    }
});

// Open Cart

$("cartToggle").addEventListener("click", () => {

    renderCart();

    $("cartDialog").showModal();
});

// Close Cart

$("closeCart").addEventListener("click", () => {

    $("cartDialog").close();
});

// Checkout

$("checkoutBtn")?.addEventListener("click", () => {

    const cart = loadCart();

    const hasItems = products.some(
        p => Number(cart[p.id]) > 0
    );

    if (!hasItems) {

        notify("Your shopping bag is empty");

        return;
    }

    window.location.href = "checkout.html";
});

// Mobile Menu

$("menuToggle").addEventListener("click", () => {

    const open = $("navLinks").classList.toggle("open");

    $("menuToggle").setAttribute(
        "aria-expanded",
        String(open)
    );
});

// Sync Cart

window.addEventListener("pageshow", () => {
    if (products.length) renderCart();
});

window.addEventListener("storage", () => {
    if (products.length) renderCart();
});

// Initialize

loadProducts();