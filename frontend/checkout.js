"use strict";

const API_URL = "http://localhost:3000/api";

const CART_KEY = "ghaym-cart";

const $ = id => document.getElementById(id);

let products = [];
let cart = loadCart();
let reward = null;
let ready = false;
let submitting = false;

const rewards = {

    discount5: {
        name: "5% OFF",
        description: "Enjoy 5% off your fragrances.",
        percent: 5
    },

    discount10: {
        name: "10% OFF",
        description: "Enjoy 10% off your fragrances.",
        percent: 10
    },

    discount15: {
        name: "15% OFF",
        description: "Enjoy 15% off your fragrances.",
        percent: 15
    },

    delivery: {
        name: "Free Delivery",
        description: "Your delivery is on us."
    },

    sample: {
        name: "Mystery Sample",
        description: "A complimentary fragrance sample."
    },

    wrap: {
        name: "Complimentary Gift Wrap",
        description: "Beautiful gift wrapping for your order."
    }
};

// LOAD CART

function loadCart() {

    try {

        const data = JSON.parse(
            localStorage.getItem(CART_KEY) || "{}"
        );

        return data &&
            typeof data === "object" &&
            !Array.isArray(data)
            ? data
            : {};

    } catch {

        return {};
    }
}

// FORMAT PRICE

function money(value) {

    return "$" + Number(value).toFixed(2);
}

// MESSAGE

function showMessage(text, error = true) {

    $("checkoutMessage").textContent = text;

    $("checkoutMessage").style.color =
        error ? "#b42318" : "#876585";
}

// CUSTOMER INFORMATION

function fillCustomerDetails() {

    try {

        const token = localStorage.getItem("ghaym-token");

        const user = JSON.parse(
            localStorage.getItem("ghaym-user")
        );

        if (token && user) {

            $("fullName").value = user.fullName || "";

            $("email").value = user.email || "";
        }

    } catch {

        console.log("Guest checkout");
    }
}

// GET ACTIVE REWARD

async function loadReward() {

    const token = localStorage.getItem("ghaym-token");

    if (!token) {

        reward = null;

        return;
    }

    const response = await fetch(
        `${API_URL}/rewards/active`,
        {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    if (response.status === 401) {

        localStorage.removeItem("ghaym-token");

        localStorage.removeItem("ghaym-user");

        localStorage.removeItem("ghaym-reward");

        reward = null;

        showMessage(
            "Your session expired. Log in again to use your reward."
        );

        return;
    }

    if (!response.ok) {

        throw new Error("Unable to load your reward.");
    }

    const data = await response.json();

    if (data.reward && !rewards[data.reward]) {

        throw new Error("Invalid reward.");
    }

    reward = data.reward || null;
}

// GET ITEMS

function getItems() {

    return Object.entries(cart)

        .map(([id, qty]) => {

            const product = products.find(
                p => p.id === Number(id)
            );

            const quantity = Number(qty);

            if (
                !product ||
                !Number.isInteger(quantity) ||
                quantity < 1 ||
                quantity > 99
            ) {

                return null;
            }

            return {
                ...product,
                quantity
            };
        })

        .filter(Boolean);
}

function validCart() {

    const items = getItems();

    return items.length > 0 &&
        items.length === Object.keys(cart).length;
}

// LOAD PRODUCTS

async function initialize() {

    ready = false;

    $("placeOrder").disabled = true;

    fillCustomerDetails();

    try {

        const response = await fetch(
            `${API_URL}/products`
        );

        if (!response.ok) {

            throw new Error("Unable to load products.");
        }

        const data = await response.json();

        products = data.map(product => ({

            ...product,

            id: Number(product.id),

            price: Number(product.price),

            image: "assets/images/" +
                String(product.image || "")
                    .replace(/^assets\/images\//, "")
        }));

        await loadReward();

        ready = true;

        renderOrder();

    } catch (error) {

        console.error(error);

        $("orderItems").textContent =
            "Unable to load your shopping bag.";

        showMessage(
            "Please check your server and refresh the page."
        );
    }
}

// RENDER ORDER

function renderOrder() {

    const items = getItems();

    $("orderItems").replaceChildren();

    let subtotalCents = 0;

    if (!items.length) {

        const empty = document.createElement("p");

        empty.className = "empty-message";

        empty.textContent = "Your bag is empty.";

        $("orderItems").append(empty);
    }

    items.forEach(item => {

        const itemTotal =
            Math.round(item.price * 100) * item.quantity;

        subtotalCents += itemTotal;

        const row = document.createElement("div");

        row.className = "order-item";

        const image = document.createElement("img");

        image.src = item.image;

        image.alt = item.name;

        const info = document.createElement("div");

        info.className = "item-info";

        const name = document.createElement("h3");

        name.textContent = item.name;

        const qty = document.createElement("p");

        qty.textContent = `Qty: ${item.quantity}`;

        const price = document.createElement("span");

        price.className = "item-price";

        price.textContent = money(itemTotal / 100);

        info.append(name, qty);

        row.append(image, info, price);

        $("orderItems").append(row);
    });

    // REWARD CALCULATION

    let deliveryCents = items.length ? 400 : 0;

    let discountCents = 0;

    const activeReward = items.length
        ? rewards[reward]
        : null;

    $("rewardBox").hidden = !activeReward;

    if (activeReward) {

        $("rewardName").textContent =
            activeReward.name;

        $("rewardDescription").textContent =
            activeReward.description;

        if (activeReward.percent) {

            discountCents = Math.round(
                subtotalCents * activeReward.percent / 100
            );
        }

        if (reward === "delivery") {

            deliveryCents = 0;
        }
    }

    $("discountRow").hidden = discountCents === 0;

    $("discount").textContent =
        "-" + money(discountCents / 100);

    $("subtotal").textContent =
        money(subtotalCents / 100);

    $("delivery").textContent =
        reward === "delivery" && items.length
            ? "FREE"
            : money(deliveryCents / 100);

    $("total").textContent = money(
        (subtotalCents - discountCents + deliveryCents) / 100
    );

    $("placeOrder").disabled =
        !ready || submitting || !validCart();

    if (items.length !== Object.keys(cart).length) {

        showMessage(
            "Some items are invalid. Please update your bag."
        );
    }
}

// PLACE ORDER

$("checkoutForm").addEventListener("submit", async event => {

    event.preventDefault();

    if (!ready || submitting || !validCart()) {
        return;
    }

    const items = getItems();

    const orderData = {

        fullName: $("fullName").value.trim(),

        phone: $("phone").value.trim(),

        email: $("email").value.trim(),

        city: $("city").value.trim(),

        address: $("address").value.trim(),

        notes: $("notes").value.trim(),

        paymentMethod: "cod",

        expectedReward: reward,

        items: items.map(item => ({

            productId: item.id,

            quantity: item.quantity
        }))
    };

    const headers = {

        "Content-Type": "application/json"
    };

    const token = localStorage.getItem("ghaym-token");

    if (token) {

        headers.Authorization = `Bearer ${token}`;
    }

    submitting = true;

    $("placeOrder").disabled = true;

    $("placeOrder").textContent = "Placing Order...";

    $("checkoutMessage").textContent = "";

    let confirmed = false;

    try {

        const response = await fetch(
            `${API_URL}/orders`,
            {
                method: "POST",
                headers,
                body: JSON.stringify(orderData)
            }
        );

        const data = await response.json();

        if (response.status === 401) {

            localStorage.removeItem("ghaym-token");

            localStorage.removeItem("ghaym-user");

            localStorage.removeItem("ghaym-reward");

            reward = null;

            renderOrder();

            showMessage(
                "Session expired. Log in again or continue as a guest."
            );

            return;
        }

        if (response.status === 409) {

            ready = false;

            showMessage(
                data.message || "Please refresh checkout."
            );

            return;
        }

        if (!response.ok) {

            showMessage(
                data.message || "Unable to place order."
            );

            return;
        }

        confirmed = true;

        // CLEAR CART AND USED REWARD

        cart = {};

        reward = null;

        try {

            localStorage.removeItem(CART_KEY);

            localStorage.removeItem("ghaym-reward");

        } catch (error) {

            console.warn(error);
        }

        // SUCCESS

        $("successOrderId").textContent =
            "Order #" + data.orderId;

        $("successTotal").textContent =
            "Total: " + money(data.total);

        const usedReward = rewards[data.reward];

        $("successReward").hidden = !usedReward;

        if (usedReward) {

            $("successReward").textContent =
                "Your reward: " + usedReward.name;
        }

        $("checkoutForm").reset();

        renderOrder();

        $("successModal").showModal();

    } catch (error) {

        console.error(error);

        ready = false;

        showMessage(
            confirmed
                ? "Your order was saved successfully."
                : "Unable to confirm your order. Check before submitting again."
        );

    } finally {

        submitting = false;

        $("placeOrder").textContent = "Place Order →";

        $("placeOrder").disabled =
            confirmed || !ready || !validCart();
    }
});

// INITIALIZE

initialize();