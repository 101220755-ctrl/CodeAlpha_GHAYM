const API = "http://localhost:3000/api";

const token = localStorage.getItem("ghaym-token");

let user = null;

try {
    user = JSON.parse(
        localStorage.getItem("ghaym-user")
    );
} catch {
    user = null;
}

const ordersList = document.getElementById("ordersList");

// AUTHENTICATION

if (!token || !user) {

    window.location.replace("auth.html");

} else {

    displayProfile();
    loadOrders();

}

// PROFILE

function displayProfile() {

    const name =
        user.full_name ||
        user.fullName ||
        user.name ||
        "Customer";

    document.getElementById("profileName").textContent =
        name;

    document.getElementById("profileEmail").textContent =
        user.email || "";

    document.getElementById("avatar").textContent =
        name.trim().charAt(0).toUpperCase() || "G";

}

// LOAD ORDERS

async function loadOrders() {

    try {

        const response = await fetch(
            `${API}/orders/my-orders`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (response.status === 401) {

            logout();
            return;

        }

        if (!response.ok) {
            throw new Error("Unable to load orders");
        }

        const orders = await response.json();

        if (!Array.isArray(orders)) {
            throw new Error("Invalid orders response");
        }

        document.getElementById("orderCount").textContent =
            orders.length;

        renderOrders(orders);

    } catch (error) {

        console.error(error);

        document.getElementById("orderCount").textContent =
            "—";

        ordersList.innerHTML = `
            <div class="empty-state">
                <h3>Unable to load orders</h3>
                <p>Please try again later.</p>
            </div>
        `;

    }

}

// HELPERS

function money(value) {

    return "$" + Number(value || 0).toFixed(2);

}

function escapeHTML(value) {

    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

}

function productImage(image) {

    const file = String(image || "")
        .split("/")
        .pop();

    if (!/^[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/i.test(file)) {
        return "";
    }

    return `assets/images/${file}`;

}

function formatDate(value) {

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString("en-US", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

}

// REWARDS

const rewardNames = {

    discount5: "5% OFF",
    discount10: "10% OFF",
    discount15: "15% OFF",
    delivery: "Free Delivery",
    sample: "Complimentary Sample",
    wrap: "Gift Wrapping"

};

// DISPLAY ORDERS

function renderOrders(orders) {

    if (!orders.length) {

        ordersList.innerHTML = `

            <div class="empty-state">

                <div class="empty-icon">

                    <svg viewBox="0 0 24 24"
                         fill="none"
                         stroke="currentColor"
                         stroke-width="1.5">

                        <path d="M4 8h16l1 13H3L4 8Z"/>
                        <path d="M8 8V6a4 4 0 0 1 8 0v2"/>

                    </svg>

                </div>

                <h3>No orders yet</h3>

                <p>Discover your next fragrance.</p>

                <a href="shop.html">
                    Explore Collection →
                </a>

            </div>

        `;

        return;

    }

    ordersList.innerHTML = orders.map(order => {

        const status = String(
            order.status || "pending"
        ).toLowerCase();

        const allowedStatuses = [
            "pending",
            "processing",
            "shipped",
            "delivered",
            "completed",
            "cancelled"
        ];

        const statusClass = allowedStatuses.includes(status)
            ? status
            : "pending";

        const reward =
            order.reward ||
            order.reward_type ||
            order.applied_reward ||
            "";

        const rewardLabel =
            rewardNames[reward] || reward;

        const discount = Number(
            order.discount ??
            order.discount_amount ??
            Math.max(
                0,
                Number(order.subtotal || 0) +
                Number(order.delivery_fee || 0) -
                Number(order.total || 0)
            )
        );

        const items = Array.isArray(order.items)
            ? order.items
            : [];

        return `

            <article class="order-card">

                <!-- ORDER SUMMARY -->

                <div class="order-header">

                    <div>

                        <h3>
                            Order #${escapeHTML(order.id)}
                        </h3>

                        <p class="order-date">
                            ${escapeHTML(formatDate(order.created_at))}
                        </p>

                    </div>

                    <span class="status ${statusClass}">
                        ${escapeHTML(status)}
                    </span>

                    <strong class="order-total">
                        ${money(order.total)}
                    </strong>

                </div>

                <!-- EXPANDABLE DETAILS -->

                <details class="order-details">

                    <summary>View Details</summary>

                    <div class="details-content">

                        ${items.map(item => {

                            const image = productImage(item.image);

                            return `

                                <div class="order-item">

                                    ${image ? `
                                        <img src="${image}"
                                             alt="${escapeHTML(item.name)}">
                                    ` : ""}

                                    <div class="item-info">

                                        <h4>
                                            ${escapeHTML(item.name)}
                                        </h4>

                                        <p>
                                            Quantity: ${escapeHTML(item.quantity)}
                                        </p>

                                    </div>

                                    <span class="item-price">

                                        ${money(
                                            Number(item.price) *
                                            Number(item.quantity)
                                        )}

                                    </span>

                                </div>

                            `;

                        }).join("")}

                        <div class="order-bottom">

                            ${rewardLabel ? `

                                <div class="reward-info">
                                    Your Reward:
                                    ${escapeHTML(rewardLabel)}
                                </div>

                            ` : ""}

                            <div class="price-row">

                                <span>Subtotal</span>

                                <span>
                                    ${money(order.subtotal)}
                                </span>

                            </div>

                            ${discount > 0 ? `

                                <div class="price-row">

                                    <span>Reward Discount</span>

                                    <span>
                                        -${money(discount)}
                                    </span>

                                </div>

                            ` : ""}

                            <div class="price-row">

                                <span>Delivery</span>

                                <span>
                                    ${money(order.delivery_fee)}
                                </span>

                            </div>

                            <div class="price-row total">

                                <span>Total</span>

                                <span>
                                    ${money(order.total)}
                                </span>

                            </div>

                        </div>

                    </div>

                </details>

            </article>

        `;

    }).join("");

}

// CHANGE VIEW DETAILS TEXT

ordersList.addEventListener("toggle", event => {

    const details = event.target;

    if (!details.matches("details.order-details")) {
        return;
    }

    const summary = details.querySelector("summary");

    summary.textContent = details.open
        ? "Hide Details"
        : "View Details";

}, true);

// LOGOUT

function logout() {

    localStorage.removeItem("ghaym-token");
    localStorage.removeItem("ghaym-user");

    window.location.replace("auth.html");

}

document.getElementById("logoutBtn")
    .addEventListener("click", logout);