'use strict';

const API_URL = 'http://localhost:3000/api';

const $ = id => document.getElementById(id);

const rewards = [

    {
        code: 'discount5',
        label: '5% OFF',
        icon: '✧',
        description: 'Enjoy 5% off your fragrance order.'
    },

    {
        code: 'delivery',
        label: 'Free Delivery',
        icon: '☁',
        description: 'Your fragrances travel to you for free.'
    },

    {
        code: 'discount10',
        label: '10% OFF',
        icon: '✦',
        description: 'Enjoy 10% off your fragrance order.'
    },

    {
        code: 'sample',
        label: 'Mystery Sample',
        icon: '♡',
        description: 'A surprise fragrance sample with your order.'
    },

    {
        code: 'discount15',
        label: '15% OFF',
        icon: '✧',
        description: 'Enjoy 15% off your fragrance order.'
    },

    {
        code: 'wrap',
        label: 'Gift Wrap',
        icon: '◇',
        description: 'Beautiful gift wrapping for your fragrance.'
    }

];

const wheel = $('wheel');
const spinButton = $('spin');

let spinning = false;
let rewardReceived = false;

// ================================
// CART
// ================================

function loadCart() {

    try {

        const cart = JSON.parse(
            localStorage.getItem('ghaym-cart') || '{}'
        );

        return cart &&
            typeof cart === 'object' &&
            !Array.isArray(cart)
            ? cart
            : {};

    } catch {

        return {};
    }
}

function getCartItems() {

    return Object.entries(loadCart())

        .map(([id, quantity]) => ({

            productId: Number(id),

            quantity: Number(quantity)

        }))

        .filter(item =>

            Number.isInteger(item.productId) &&
            item.productId > 0 &&

            Number.isInteger(item.quantity) &&
            item.quantity > 0

        );
}

function updateCartCount() {

    $('cartCount').textContent = getCartItems()
        .reduce((total, item) => {

            return total + item.quantity;

        }, 0);
}

// ================================
// BUILD WHEEL
// ================================

function buildWheel() {

    wheel.replaceChildren();

    rewards.forEach((reward, index) => {

        const segment = document.createElement('div');

        segment.className = 'segment';

        const angle = (index * 60 + 30)
            * Math.PI / 180;

        const radius = 32;

        segment.style.left =
            `${50 + Math.sin(angle) * radius}%`;

        segment.style.top =
            `${50 - Math.cos(angle) * radius}%`;

        const icon = document.createElement('span');

        icon.className = 'segment-icon';

        icon.textContent = reward.icon;

        const label = document.createElement('span');

        label.textContent = reward.label;

        segment.append(icon, label);

        wheel.appendChild(segment);

    });
}

// ================================
// DISPLAY REWARD
// ================================

function showReward(reward) {

    $('rewardTitle').textContent = reward.label;

    $('rewardDescription').textContent =
        reward.description;

    $('rewardBox').hidden = false;

    $('status').textContent = '';

    spinButton.hidden = true;

    document.querySelector('.spin-note').hidden = true;

    rewardReceived = true;
}

// ================================
// SPIN THE WHEEL
// ================================

async function spinWheel() {

    if (spinning || rewardReceived) return;

    $('status').textContent = '';

    $('loginLink').hidden = true;

    const token = localStorage.getItem('ghaym-token');

    if (!token) {

        $('status').textContent =
            'Please log in to reveal your gift.';

        $('loginLink').hidden = false;

        return;
    }

    const items = getCartItems();

    if (items.length === 0) {

        $('status').textContent =
            'Add a fragrance to your bag before spinning.';

        return;
    }

    spinning = true;

    spinButton.disabled = true;

    spinButton.textContent = 'Finding your surprise...';

    try {

        const response = await fetch(
            `${API_URL}/rewards/spin`,
            {
                method: 'POST',

                headers: {

                    'Content-Type': 'application/json',

                    Authorization: 'Bearer ' + token

                },

                body: JSON.stringify({ items })
            }
        );

        const data = await response.json();

        if (!response.ok) {

            if (response.status === 401) {

                $('loginLink').hidden = false;
            }

            throw new Error(
                data.message ||
                'Unable to reveal your gift.'
            );
        }

        const index = rewards.findIndex(
            reward => reward.code === data.reward
        );

        if (index === -1) {

            throw new Error('Invalid reward received.');
        }

        const reward = rewards[index];

        // Save reward locally for checkout display.
        // The backend remains the authoritative source.

        try {

            localStorage.setItem(
                'ghaym-reward',
                reward.code
            );

        } catch (error) {

            console.warn(
                'Unable to cache reward locally.',
                error
            );
        }

        rewardReceived = true;

        spinButton.textContent = 'Spinning...';

        const rotation =
            1800 + 360 - (index * 60 + 30);

        wheel.style.transform =
            `rotate(${rotation}deg)`;

        const reducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches;

        setTimeout(() => {

            showReward(reward);

            spinning = false;

        }, reducedMotion ? 0 : 4100);

    } catch (error) {

        console.error(error);

        $('status').textContent =
            error.message === 'Failed to fetch'

                ? 'Unable to connect to the server.'

                : error.message;

        spinning = false;

        spinButton.disabled = false;

        spinButton.textContent = 'Spin the Sky ✧';
    }
}

// ================================
// EVENTS
// ================================

spinButton.addEventListener(
    'click',
    spinWheel
);

window.addEventListener(
    'pageshow',
    updateCartCount
);

window.addEventListener(
    'storage',
    updateCartCount
);

// ================================
// INITIALIZE
// ================================

buildWheel();

updateCartCount();