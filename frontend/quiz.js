'use strict';

const API_URL = 'http://localhost:3000/api';

const $ = id => document.getElementById(id);

// ================================
// QUESTIONS
// ================================

const questions = [

    {
        title: 'Which scents do you love?',
        description: 'Select all the fragrance notes you enjoy.',
        multiple: true,
        visual: true,
        weight: 3,

        options: [
            {
                name: 'Floral',
                description: 'Rose, peony & jasmine',
                image: 'quiz-floral.jpg',
                symbol: '❀',
                color: '#ead4df',
                scores: { 1: 3, 3: 1 }
            },
            {
                name: 'Woody',
                description: 'Cedar & sandalwood',
                image: 'quiz-woody.jpg',
                symbol: '♧',
                color: '#e1d6cb',
                scores: { 2: 3, 3: 2 }
            },
            {
                name: 'Vanilla',
                description: 'Sweet, warm & comforting',
                image: 'quiz-vanilla.jpg',
                symbol: '✧',
                color: '#f1e5d1',
                scores: { 3: 3 }
            },
            {
                name: 'Citrus',
                description: 'Fresh & uplifting',
                image: 'quiz-citrus.jpg',
                symbol: '☼',
                color: '#e5ead5',
                scores: { 4: 3, 2: 1 }
            },
            {
                name: 'Musk',
                description: 'Clean, soft & delicate',
                image: 'quiz-musk.jpg',
                symbol: '☁',
                color: '#e4e1ec',
                scores: { 1: 3, 4: 3 }
            },
            {
                name: 'Amber',
                description: 'Rich, warm & elegant',
                image: 'quiz-amber.jpg',
                symbol: '◇',
                color: '#e8d8c5',
                scores: { 2: 3 }
            }
        ]
    },

    {
        title: 'Which sky feels like you?',
        description: 'Choose the atmosphere you connect with.',
        multiple: false,
        visual: true,
        weight: 1,

        options: [
            {
                name: 'Soft Dawn',
                description: 'Gentle & romantic',
                image: 'quiz-dawn.jpg',
                symbol: '☁',
                color: '#ead6e3',
                scores: { 1: 3 }
            },
            {
                name: 'Midnight Sky',
                description: 'Deep & mysterious',
                image: 'quiz-midnight.jpg',
                symbol: '☾',
                color: '#cbd3e5',
                scores: { 2: 3 }
            },
            {
                name: 'Golden Hour',
                description: 'Warm & dreamy',
                image: 'quiz-golden.jpg',
                symbol: '☀',
                color: '#f0dfc9',
                scores: { 3: 3 }
            },
            {
                name: 'Clear Morning',
                description: 'Fresh & peaceful',
                image: 'quiz-morning.jpg',
                symbol: '✧',
                color: '#d6e5e6',
                scores: { 4: 3 }
            }
        ]
    },

    {
        title: 'How do you like your fragrance?',
        description: 'Choose your preferred fragrance character.',
        multiple: false,
        visual: false,
        weight: 1,

        options: [
            {
                name: 'Light & Fresh',
                description: 'Clean and effortless',
                scores: { 4: 3, 1: 1 }
            },
            {
                name: 'Soft & Elegant',
                description: 'Delicate and refined',
                scores: { 1: 3, 4: 1 }
            },
            {
                name: 'Warm & Noticeable',
                description: 'Comforting and inviting',
                scores: { 3: 3, 2: 1 }
            },
            {
                name: 'Strong & Bold',
                description: 'Rich and expressive',
                scores: { 2: 3, 3: 1 }
            }
        ]
    },

    {
        title: 'When will you wear your scent?',
        description: 'Select one or more occasions.',
        multiple: true,
        visual: false,
        weight: 1,

        options: [
            {
                name: 'Everyday',
                description: 'Your daily signature',
                scores: { 1: 2, 4: 3 }
            },
            {
                name: 'Work & University',
                description: 'Simple and polished',
                scores: { 1: 3, 4: 3 }
            },
            {
                name: 'Special Occasions',
                description: 'Memorable moments',
                scores: { 3: 3, 2: 2 }
            },
            {
                name: 'Evening Out',
                description: 'Elegant nights',
                scores: { 2: 3, 3: 2 }
            }
        ]
    }
];

// ================================
// STATE
// ================================

let step = 0;

let answers = questions.map(() => []);

let requestVersion = 0;

let loading = false;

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

function updateCartCount() {

    const cart = loadCart();

    $('cartCount').textContent =
        Object.values(cart).reduce((total, qty) => {

            const number = Number(qty);

            return total + (
                Number.isInteger(number) && number > 0
                    ? number
                    : 0
            );

        }, 0);
}

// ================================
// SCREEN NAVIGATION
// ================================

function showScreen(id) {

    ['welcome', 'quizScreen', 'resultScreen']
        .forEach(screen => {

            $(screen).hidden = screen !== id;

        });

    window.scrollTo({
        top: 0,
        behavior: 'auto'
    });
}

function startQuiz() {

    requestVersion++;

    step = 0;

    loading = false;

    answers = questions.map(() => []);

    $('results').replaceChildren();

    $('status').textContent = '';

    showScreen('quizScreen');

    renderQuestion();
}

// ================================
// RENDER QUESTION
// ================================

function renderQuestion() {

    const current = questions[step];

    $('stepLabel').textContent =
        `Question ${step + 1} of ${questions.length}`;

    $('progress').value = step;

    $('question').textContent = current.title;

    $('questionDescription').textContent =
        current.description;

    $('choices').replaceChildren();

    $('choices').classList.toggle(
        'text-options',
        !current.visual
    );

    current.options.forEach((option, index) => {

        const card = document.createElement('button');

        card.type = 'button';

        card.className = 'choice-card';

        const selected = answers[step].includes(index);

        card.classList.toggle('selected', selected);

        card.setAttribute(
            'aria-pressed',
            String(selected)
        );

        // Image or visual fallback

        if (current.visual) {

            const visual = document.createElement('div');

            visual.className = 'choice-visual';

            visual.style.setProperty(
                '--choice-bg',
                option.color
            );

            const symbol = document.createElement('span');

            symbol.className = 'choice-symbol';

            symbol.textContent = option.symbol;

            visual.appendChild(symbol);

            const image = document.createElement('img');

            image.alt = '';

            image.hidden = true;

            image.addEventListener('load', () => {

                symbol.hidden = true;

                image.hidden = false;
            });

            image.addEventListener('error', () => {

                image.remove();

                symbol.hidden = false;
            });

            visual.appendChild(image);

            image.src = 'assets/images/' + option.image;

            card.appendChild(visual);
        }

        // Option information

        const info = document.createElement('div');

        info.className = 'choice-info';

        const title = document.createElement('strong');

        title.textContent = option.name;

        const description = document.createElement('small');

        description.textContent = option.description;

        info.append(title, description);

        const check = document.createElement('span');

        check.className = 'check';

        check.textContent = '✓';

        check.setAttribute('aria-hidden', 'true');

        card.append(info, check);

        card.addEventListener('click', () => {

            selectOption(index);

        });

        $('choices').appendChild(card);
    });

    $('nextBtn').textContent =
        step === questions.length - 1
            ? 'Find My Scent →'
            : 'Next →';

    updateSelection();
}

// ================================
// SELECT OPTIONS
// ================================

function selectOption(index) {

    if (loading) return;

    const current = questions[step];

    if (current.multiple) {

        if (answers[step].includes(index)) {

            answers[step] = answers[step].filter(
                answer => answer !== index
            );

        } else {

            answers[step].push(index);
        }

    } else {

        answers[step] = [index];
    }

    // Update selection without rebuilding images

    document.querySelectorAll('.choice-card')
        .forEach((card, i) => {

            const selected =
                answers[step].includes(i);

            card.classList.toggle(
                'selected',
                selected
            );

            card.setAttribute(
                'aria-pressed',
                String(selected)
            );
        });

    updateSelection();
}

function updateSelection() {

    const count = answers[step].length;

    $('selectionCount').textContent =
        count === 0
            ? 'Select an option'
            : `${count} selected`;

    $('nextBtn').disabled = count === 0 || loading;
}

// ================================
// NEXT & BACK
// ================================

$('nextBtn').addEventListener('click', () => {

    if (loading || answers[step].length === 0) {
        return;
    }

    if (step === questions.length - 1) {

        showResults();

    } else {

        step++;

        renderQuestion();
    }
});

$('backBtn').addEventListener('click', () => {

    requestVersion++;

    loading = false;

    $('status').textContent = '';

    if (step === 0) {

        showScreen('welcome');

        return;
    }

    step--;

    renderQuestion();
});

// ================================
// RECOMMENDATION ALGORITHM
// ================================

function calculateMatches() {

    const scores = {
        1: 0,
        2: 0,
        3: 0,
        4: 0
    };

    questions.forEach((question, index) => {

        const selected = answers[index];

        selected.forEach(optionIndex => {

            const option = question.options[optionIndex];

            Object.entries(option.scores)
                .forEach(([id, value]) => {

                    scores[id] +=
                        (value * question.weight) /
                        selected.length;

                });
        });
    });

    const ranked = Object.entries(scores)
        .map(([id, score]) => ({

            id: Number(id),
            score

        }))
        .sort((a, b) => b.score - a.score);

    const highest = ranked[0].score;

    // Recommend up to 3 fragrances.
    // Include close alternatives when appropriate.

    return ranked
        .filter(item =>
            item.score > 0 &&
            item.score >= highest * 0.7
        )
        .slice(0, 3);
}

// ================================
// FETCH RESULTS
// ================================

async function showResults() {

    if (loading) return;

    loading = true;

    const version = ++requestVersion;

    $('nextBtn').disabled = true;

    $('nextBtn').textContent = 'Finding your scent...';

    $('progress').value = questions.length;

    $('status').textContent =
        'Discovering your fragrance matches...';

    try {

        const matches = calculateMatches();

        const response = await fetch(
            `${API_URL}/products`
        );

        if (!response.ok) {

            throw new Error('Unable to load products');
        }

        const products = await response.json();

        if (version !== requestVersion) return;

        if (!Array.isArray(products)) {

            throw new Error('Invalid products response');
        }

        const recommendations = matches.map(match => {

            return products.find(
                product => Number(product.id) === match.id
            );

        }).filter(Boolean);

        if (recommendations.length === 0) {

            throw new Error('No fragrances available');
        }

        renderResults(recommendations);

        $('status').textContent = '';

        showScreen('resultScreen');

    } catch (error) {

        if (version !== requestVersion) return;

        console.error(error);

        $('status').textContent =
            'Unable to load recommendations. Please check your server and try again.';

        $('nextBtn').textContent = 'Try Again →';

        $('progress').value = step;

    } finally {

        if (version === requestVersion) {

            loading = false;

            updateSelection();
        }
    }
}

// ================================
// RENDER RESULTS
// ================================
function renderResults(products) {

    $('results').replaceChildren();

    products.forEach((product, index) => {

        const card = document.createElement('article');
        card.className = 'result-card';

        const image = document.createElement('img');

        image.src = 'assets/images/' +
            String(product.image || '')
                .replace(/^assets\/images\//, '');

        image.alt = product.name + ' fragrance';

        const info = document.createElement('div');
        info.className = 'result-info';

        const badge = document.createElement('span');
        badge.className = 'match-label';

        badge.textContent = index === 0
            ? 'YOUR PERFECT MATCH'
            : 'ALSO FOR YOU';

        const name = document.createElement('h2');
        name.textContent = product.name;

        const notes = document.createElement('p');
        notes.className = 'result-notes';
        notes.textContent = product.notes || '';

        const actions = document.createElement('div');
        actions.className = 'result-actions';

        const discover = document.createElement('a');

        discover.className = 'primary-btn';

        discover.href = 'product.html?id=' +
            Number(product.id);

        discover.textContent =
            'Discover ' + product.name + ' →';

        actions.appendChild(discover);

        info.append(
            badge,
            name,
            notes,
            actions
        );

        card.append(image, info);

        $('results').appendChild(card);
    });
}

// ================================
// ADD TO CART
// ================================

function addToBag(id, button) {

    const cart = loadCart();

    const quantity = Number(cart[id]) || 0;

    cart[id] = quantity + 1;

    try {

        localStorage.setItem(
            'ghaym-cart',
            JSON.stringify(cart)
        );

        updateCartCount();

        button.textContent = 'Added ✓';

        button.disabled = true;

        $('status').textContent =
            'Your fragrance has been added to your bag.';

    } catch {

        $('status').textContent =
            'Unable to save your shopping bag.';
    }
}

// ================================
// EVENTS
// ================================

$('startQuiz').addEventListener(
    'click',
    startQuiz
);

$('retakeQuiz').addEventListener(
    'click',
    startQuiz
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

updateCartCount();

showScreen('welcome');