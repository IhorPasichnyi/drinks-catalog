// ===================================================
// Каталог рецептів напоїв — Варіант 15
// ===================================================

/*
 Аудит безпеки:
 1. XSS: усунуто небезпечну вставку неекранованих полів (name, instructions, ingredients,
    apiQuery, location.hash) в innerHTML через функцію escapeHtml() та textContent.
 2. Сховища: localStorage та IndexedDB зберігають лише публічні рецепти напоїв,
    паролі, токени та персональні дані відсутні.
 3. Секрети та HTTPS: приватні ключі в коді відсутні; для деплою обрано GitHub Pages (HTTPS).
*/

// ==========================================================================
// Додаткове завдання
// ==========================================================================

const API_SEARCH_URL = '/api/cocktails?search=';
const API_LOOKUP_URL = '/api/cocktails/';

const LS_STORAGE_KEY = 'drinks_catalog_items';
const LS_MIGRATED_FLAG = 'drinks_catalog_migrated_to_idb';
const DB_NAME = 'DrinksCatalogDB';
const DB_VERSION = 1;
const STORE_NAME = 'cocktails';

const { createApp } = Vue;

function sanitizeImageUrl(url) {
    if (!url){
        return 'assets/img/cappuccino.jpg';
    }
    const trimmed = String(url).trim();
    if (/^(https?:\/\/|assets\/img\/)/i.test(trimmed)){
        return trimmed;
    }
    return 'assets/img/cappuccino.jpg';
}

const DEFAULT_RECIPES = [
    {
        id: 'local-1',
        name: 'Класичний капучино',
        category: 'coffee',
        typeText: 'Кава',
        badgeClass: 'badge--coffee',
        alcohol: false,
        timeMinutes: 3,
        difficulty: 'Середній',
        ingredients: ['Еспресо — 30 мл', 'Молоко — 120 мл'],
        instructions: 'Приготувати порцію еспресо в чашку, збити молоко до глянцевої мікропіни та влити в каву.',
        imgSrc: 'assets/img/cappuccino.jpg'
    },
    {
        id: 'local-2',
        name: 'Матча лате',
        category: 'tea',
        typeText: 'Чай',
        badgeClass: 'badge--tea',
        alcohol: false,
        timeMinutes: 5,
        difficulty: 'Легкий',
        ingredients: ['Порошок матча — 2 г', 'Гаряча вода — 40 мл', 'Молоко — 150 мл'],
        instructions: 'Збити вінчиком матча з водою до однорідності, влити тепле спінене молоко.',
        imgSrc: 'assets/img/matcha.jpg'
    },
    {
        id: 'local-3',
        name: 'Безалкогольний Мохіто',
        category: 'cocktails',
        typeText: 'Коктейлі',
        badgeClass: 'badge--cocktails',
        alcohol: false,
        timeMinutes: 7,
        difficulty: 'Легкий',
        ingredients: ['Лайм — 0.5 шт', 'Свіжа м\'ята — 10 г', 'Тростинний цукор — 1 ч.л.', 'Содова — 150 мл', 'Лід'],
        instructions: 'Розім\'яти лайм із м\'ятою та цукром, засипати келих льодом і залити содовою.',
        imgSrc: 'assets/img/mojito.jpg'
    }
];

const appState = {
    apiQuery: 'margarita',
    apiResults: [],
    onlyNonAlcoholic: false,
    selectedCategory: 'all'
};

const categoryMeta = {
    coffee: { typeText: 'Кава', badgeClass: 'badge--coffee' },
    tea: { typeText: 'Чай', badgeClass: 'badge--tea' },
    smoothies: { typeText: 'Смузі та фреші', badgeClass: 'badge--smoothies' },
    cocktails: { typeText: 'Коктейлі', badgeClass: 'badge--cocktails' },
    lemonades: { typeText: 'Лимонади', badgeClass: 'badge--lemonades' }
};

// ==========================================================================
// Робота з localStorage та IndexedDB
// ==========================================================================

function saveToLocalStorage(items) {
    try{
        localStorage.setItem(LS_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
        console.error('Помилка запису в localStorage:', e);
    }
}

function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LS_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error('Помилка читання localStorage:', e);
        return [];
    }
}

function openDB() {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB){
            reject(new Error('IndexedDB не підтримується браузером'));
            return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)){
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function putCocktailToDB(cocktail) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(JSON.parse(JSON.stringify(cocktail)));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function getAllCocktailsFromDB(){
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function getCocktailByIdFromDB(id){
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).get(String(id));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function deleteCocktailFromDB(id){
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(String(id));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function ensureStorageInitialized() {
    try{
        const existing = await getAllCocktailsFromDB();
        const isMigrated = localStorage.getItem(LS_MIGRATED_FLAG) === 'true';
        if (existing.length === 0 && !isMigrated){
            const lsItems = loadFromLocalStorage();
            const initialItems = lsItems.length > 0 ? lsItems : DEFAULT_RECIPES;
            for (const item of initialItems){
                await putCocktailToDB(item);
            }
            localStorage.setItem(LS_MIGRATED_FLAG, 'true');
            saveToLocalStorage(initialItems);
        }
    } catch (error) {
        console.error('Помилка ініціалізації сховища:', error);
    }
}

// ==========================================================================
// Vue 3 Компонент картки напою (DrinkCard)
// ==========================================================================

const DrinkCard = {
    name: 'DrinkCard',
    props: {
        drink: { type: Object, required: true },
        showSave: { type: Boolean, default: false },
        showDelete: { type: Boolean, default: false }
    },
    emits: ['save-drink', 'delete-drink'],
    computed: {
        safeImage() {
            return sanitizeImageUrl(this.drink.imgSrc);
        },
        detailHref() {
            return `#/cocktails/${encodeURIComponent(this.drink.id)}`;
        },
        shortInstructions() {
            const text = this.drink.instructions || '';
            return text.length > 95 ? text.slice(0, 95) + '...' : text;
        }
    },
    template: `
        <article class="recipe-card" :class="{ 'non-alcoholic': !drink.alcohol }" :data-time="(drink.timeMinutes || 5) + ' хв'">
            <div class="card-image-wrapper">
                <span class="badge" :class="drink.badgeClass || 'badge--cocktails'">{{ drink.typeText || 'Коктейлі' }}</span>
                <img :src="safeImage" :alt="'Напій ' + drink.name">
            </div>
            <div class="card-content">
                <h4>
                    <a :href="detailHref" data-link class="card-title-link">{{ drink.name }}</a>
                </h4>
                <div class="recipe-meta">
                    <span>⏱️ {{ drink.timeMinutes || 5 }} хв</span>
                    <span>•</span>
                    <span>📊 {{ drink.difficulty || 'Легкий' }}</span>
                </div>
                <p>{{ shortInstructions }}</p>
                <a :href="detailHref" data-link class="btn-open-recipe">📖 Відкрити рецепт</a>
                <button v-if="showSave" type="button" class="btn-save-recipe" @click="$emit('save-drink', drink)">
                    💾 Зберегти рецепт
                </button>
                <button v-if="showDelete" type="button" class="btn-delete-recipe" @click="$emit('delete-drink', drink.id)">
                    🗑️ Видалити зі сховища
                </button>
            </div>
        </article>
    `
};

// ==========================================================================
// Vue 3 Компонент головної сторінки (HomeView)
// ==========================================================================

const HomeView = {
    name: 'HomeView',
    components: { DrinkCard },
    data() {
        return {
            apiQuery: appState.apiQuery,
            apiResults: appState.apiResults,
            recipes: [],
            selectedCategory: appState.selectedCategory,
            onlyNonAlcoholic: appState.onlyNonAlcoholic,
            isLoading: false,
            errorMessage: '',
            storageNotice: '',
            newRecipe: {
                name: '',
                category: 'coffee',
                timeMinutes: 5,
                instructions: '',
                alcohol: false
            }
        };
    },
    computed: {
        filteredRecipes() {
            return this.recipes.filter(item => {
                const matchAlc = this.onlyNonAlcoholic ? !item.alcohol : true;
                const matchCat = this.selectedCategory === 'all' ? true : item.category === this.selectedCategory;
                return matchAlc && matchCat;
            });
        },
        nonAlcoholicCount() {
            return this.filteredRecipes.filter(i => !i.alcohol).length;
        }
    },
    async mounted() {
        this.recipes = await getAllCocktailsFromDB();
    },
    methods: {
        syncFilterState() {
            appState.selectedCategory = this.selectedCategory;
            appState.onlyNonAlcoholic = this.onlyNonAlcoholic;
        },
        async searchApi() {
            const query = this.apiQuery.trim();
            if (!query) {
                return;
            }
            appState.apiQuery = query;
            this.isLoading = true;
            this.errorMessage = '';

            try {
                const response = await fetch(`${API_SEARCH_URL}${encodeURIComponent(query)}`);
                if (!response.ok){
                    const errBody = await response.json().catch(() => ({}));
                    throw new Error(errBody.error || `Помилка сервера: ${response.status}`);
                }
                const data = await response.json();
                if (!data.drinks || data.drinks.length === 0){
                    throw new Error(`Рецептів за запитом "${query}" не знайдено`);
                }
                this.apiResults = data.drinks;
                appState.apiResults = data.drinks;
            } catch (err){
                this.errorMessage = err.message;
            } finally{
                this.isLoading = false;
            }
        },
        async saveDrink(drink) {
            await putCocktailToDB(drink);
            this.recipes = await getAllCocktailsFromDB();
            saveToLocalStorage(this.recipes);
            this.storageNotice = `💾 Рецепт «${drink.name}» збережено в IndexedDB!`;
        },
        async addRecipe(){
            const meta = categoryMeta[this.newRecipe.category] || { typeText: 'Напій', badgeClass: 'badge--coffee' };
            const newDrink = {
                id: `custom-${Date.now()}`,
                name: this.newRecipe.name.trim(),
                category: this.newRecipe.category,
                typeText: meta.typeText,
                badgeClass: meta.badgeClass,
                alcohol: this.newRecipe.alcohol,
                timeMinutes: Number(this.newRecipe.timeMinutes),
                difficulty: 'Легкий',
                ingredients: ['Авторські інгредієнти за смаком'],
                instructions: this.newRecipe.instructions.trim() || 'Домашній авторський рецепт.',
                imgSrc: 'assets/img/cappuccino.jpg'
            };

            await putCocktailToDB(newDrink);
            this.recipes = await getAllCocktailsFromDB();
            saveToLocalStorage(this.recipes);
            this.storageNotice = `✅ Рецепт «${newDrink.name}» додано до каталогу та IndexedDB!`;

            this.newRecipe = { name: '', category: 'coffee', timeMinutes: 5, instructions: '', alcohol: false };
        }
    },
    template: `
        <div>
            <section id="api-section">
                <h2>🌐 Пошук коктейлів через локальний API</h2>
                <div class="api-controls">
                    <input type="text" id="api-search-input" v-model.trim="apiQuery" placeholder="Введіть назву (наприклад: margarita, mojito)">
                    <button type="button" id="fetch-api-btn" @click="searchApi" :disabled="isLoading">🔍 Шукати в API</button>
                    <button type="button" id="refresh-api-btn" @click="searchApi" :disabled="isLoading">🔄 Оновити</button>
                </div>
                <div id="loading-indicator" v-if="isLoading">⏳ Завантаження даних з сервера...</div>
                <div id="error-message" v-if="errorMessage">⚠️ {{ errorMessage }}</div>
                <div class="storage-notice" v-if="storageNotice">{{ storageNotice }}</div>

                <div class="mt-16" v-if="apiResults.length > 0">
                    <div class="category-grid">
                        <drink-card
                            v-for="drink in apiResults"
                            :key="drink.id"
                            :drink="drink"
                            :show-save="true"
                            @save-drink="saveDrink"
                        ></drink-card>
                    </div>
                </div>
            </section>

            <section id="filters">
                <h2>🔍 Фільтр каталогу</h2>
                <form @submit.prevent>
                    <label for="type-select">Тип напою:</label>
                    <select id="type-select" v-model="selectedCategory" @change="syncFilterState">
                        <option value="all">Усі категорії</option>
                        <option value="coffee">Кава</option>
                        <option value="tea">Чай</option>
                        <option value="smoothies">Смузі та фреші</option>
                        <option value="cocktails">Коктейлі</option>
                        <option value="lemonades">Лимонади</option>
                    </select>
                    <div class="mt-10">
                        <label for="non-alcoholic-filter">
                            <input type="checkbox" id="non-alcoholic-filter" v-model="onlyNonAlcoholic" @change="syncFilterState">
                            Лише безалкогольні
                        </label>
                    </div>
                </form>
            </section>

            <section id="add-recipe-section">
                <h2>➕ Додати новий рецепт у сховище</h2>
                <form id="add-recipe-form" @submit.prevent="addRecipe">
                    <div>
                        <label for="recipe-name">Назва рецепта:</label>
                        <input type="text" id="recipe-name" v-model="newRecipe.name" required placeholder="Наприклад: Лимонад з імбиром">
                    </div>
                    <div>
                        <label for="recipe-type">Категорія:</label>
                        <select id="recipe-type" v-model="newRecipe.category" required>
                            <option value="coffee">Кава</option>
                            <option value="tea">Чай</option>
                            <option value="smoothies">Смузі та фреші</option>
                            <option value="cocktails">Коктейлі</option>
                            <option value="lemonades">Лимонади</option>
                        </select>
                    </div>
                    <div>
                        <label for="recipe-time">Час приготування (хв):</label>
                        <input type="number" id="recipe-time" v-model.number="newRecipe.timeMinutes" min="1" required>
                    </div>
                    <div>
                        <label for="recipe-instructions">Інструкція приготування:</label>
                        <input type="text" id="recipe-instructions" v-model="newRecipe.instructions" required placeholder="Опишіть кроки приготування">
                    </div>
                    <div>
                        <label for="recipe-alcohol">
                            <input type="checkbox" id="recipe-alcohol" v-model="newRecipe.alcohol">
                            Містить алкоголь
                        </label>
                    </div>
                    <button type="submit">Зберегти рецепт</button>
                </form>
            </section>

            <section id="recipes">
                <div class="section-header-row">
                    <h2>Каталог напоїв</h2>
                    <a href="#/saved" data-link class="link-accent">Перейти до збережених рецептів ({{ recipes.length }}) →</a>
                </div>
                <p id="drinks-count">Безалкогольних рецептів: {{ nonAlcoholicCount }} | Показано: {{ filteredRecipes.length }}</p>
                <div class="category-grid" v-if="filteredRecipes.length > 0">
                    <drink-card v-for="drink in filteredRecipes" :key="drink.id" :drink="drink"></drink-card>
                </div>
                <p class="text-muted" v-else>Список рецептів порожній.</p>
            </section>
        </div>
    `
};

// ==========================================================================
// Vue 3 Компонент збережених рецептів (SavedView)
// ==========================================================================

const SavedView = {
    name: 'SavedView',
    components: { DrinkCard },
    data() {
        return {
            savedDrinks: []
        };
    },
    async mounted() {
        this.savedDrinks = await getAllCocktailsFromDB();
    },
    methods: {
        async deleteDrink(id) {
            await deleteCocktailFromDB(id);
            this.savedDrinks = await getAllCocktailsFromDB();
            saveToLocalStorage(this.savedDrinks);
        }
    },
    template: `
        <section id="recipes">
            <div class="section-header-row mb-16">
                <h2>💾 Збережені рецепти (IndexedDB — сховище "cocktails")</h2>
                <a href="#/" data-link class="btn-back">← Повернутися до пошуку</a>
            </div>
            <p class="mb-16 fw-600">Всього збережено рецептів для офлайн-доступу: {{ savedDrinks.length }}</p>
            <div class="category-grid" v-if="savedDrinks.length > 0">
                <drink-card
                    v-for="drink in savedDrinks"
                    :key="drink.id"
                    :drink="drink"
                    :show-delete="true"
                    @delete-drink="deleteDrink"
                ></drink-card>
            </div>
            <p class="text-muted" v-else>Список збережених рецептів порожній.</p>
        </section>
    `
};

// ==========================================================================
// Vue 3 Компонент сторінки деталей (CocktailDetailView) з CSS-анімацією
// ==========================================================================

const CocktailDetailView = {
    name: 'CocktailDetailView',
    props: {
        id: { type: String, required: true }
    },
    data() {
        return {
            drink: null,
            isLoading: true,
            isPouring: false,
            pourLevelClass: 'pour-level-0',
            storageNotice: ''
        };
    },
    computed: {
        safeImage() {
            return sanitizeImageUrl(this.drink ? this.drink.imgSrc : '');
        },
        liquidColorClass() {
            return `liquid--${this.drink ? (this.drink.category || 'cocktails') : 'cocktails'}`;
        },
        targetFillPercent() {
            if (!this.drink) return 50;
            const count = this.drink.ingredients ? this.drink.ingredients.length : 2;
            const time = Number(this.drink.timeMinutes) || 5;
            const raw = Math.min(0.95, Math.max(0.45, 0.40 + count * 0.08 + time * 0.015));
            // Округлення до найближчого кроку 5% для дискретного CSS-класу (.pour-level-XX)
            return Math.round((raw * 100) / 5) * 5;
        }
    },
    async mounted() {
        const drinkId = decodeURIComponent(this.id);
        let found = await getCocktailByIdFromDB(drinkId);

        if (!found){
            found = appState.apiResults.find(item => String(item.id) === String(drinkId));
        }

        if (!found) {
            try {
                const resp = await fetch(`${API_LOOKUP_URL}${encodeURIComponent(drinkId)}`);
                if (resp.ok){
                    const data = await resp.json();
                    if (data.drink){
                        found = data.drink;
                    }
                }
            } catch (e){
                console.error('Помилка завантаження рецепта:', e);
            }
        }

        this.drink = found || null;
        this.isLoading = false;

        if (this.drink){
            this.triggerPour();
        }
    },
    methods: {
        triggerPour() {
            this.isPouring = false;
            this.pourLevelClass = 'pour-level-0';
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    this.isPouring = true;
                    this.pourLevelClass = `pour-level-${this.targetFillPercent}`;
                });
            });
        },
        async saveCurrentDrink() {
            if (!this.drink){
                return;
            }
            await putCocktailToDB(this.drink);
            const updated = await getAllCocktailsFromDB();
            saveToLocalStorage(updated);
            this.storageNotice = `💾 Рецепт «${this.drink.name}» збережено в IndexedDB!`;
        }
    },
    template: `
        <section class="detail-card" v-if="isLoading">
            <p>⏳ Завантаження деталей рецепта #{{ id }}...</p>
        </section>

        <section class="detail-card" v-else-if="drink">
            <div class="section-header-row mb-20">
                <a href="#/" data-link class="btn-back">← Назад до каталогу</a>
                <button type="button" class="btn-save-recipe btn-save-recipe--inline" @click="saveCurrentDrink">
                    💾 Зберегти в IndexedDB
                </button>
            </div>

            <div class="storage-notice storage-notice--detail" v-if="storageNotice">{{ storageNotice }}</div>

            <div class="detail-grid">
                <div>
                    <img :src="safeImage" :alt="drink.name" class="detail-image">
                    <div class="drink-glass-wrapper">
                        <div class="drink-glass" :class="{ 'is-pouring': isPouring }">
                            <div class="drink-stream" :class="liquidColorClass"></div>
                            <div class="drink-liquid" :class="[liquidColorClass, pourLevelClass]"></div>
                        </div>
                        <p class="pour-caption">Наповнення келиха: <strong>{{ targetFillPercent }}%</strong></p>
                        <div class="pour-controls">
                            <button type="button" class="pour-btn" @click="triggerPour">🥤 Налити знову</button>
                        </div>
                    </div>
                </div>

                <div>
                    <span class="badge" :class="drink.badgeClass || 'badge--cocktails'">{{ drink.typeText || 'Коктейль' }}</span>
                    <h2 class="detail-title">{{ drink.name }}</h2>
                    <p class="detail-meta">
                        <strong>ID рецепта:</strong> <code>{{ drink.id }}</code> |
                        <strong>Тип:</strong> {{ drink.alcohol ? 'Алкогольний' : 'Безалкогольний' }} |
                        <strong>Час:</strong> {{ drink.timeMinutes || 5 }} хв
                    </p>

                    <h3>Інгредієнти (ingredients)</h3>
                    <ul class="detail-ingredients">
                        <li v-for="(item, idx) in (drink.ingredients || ['Інгредієнти не вказано'])" :key="idx">{{ item }}</li>
                    </ul>

                    <h3>Інструкція приготування (instructions)</h3>
                    <p class="detail-instructions">{{ drink.instructions }}</p>
                </div>
            </div>
        </section>

        <section class="not-found-section" v-else>
            <h2 class="not-found-title">404 — Рецепт не знайдено</h2>
            <p class="not-found-text">Рецепт із ідентифікатором <code>{{ id }}</code> не існує.</p>
            <a href="#/" data-link class="btn-home">🏠 Повернутися на головну</a>
        </section>
    `
};

// ==========================================================================
// Vue 3 Компонент сторінки 404 (NotFoundView)
// ==========================================================================

const NotFoundView = {
    name: 'NotFoundView',
    props: {
        path: { type: String, default: '/' }
    },
    template: `
        <section class="not-found-section">
            <h2 class="not-found-title">404 — Сторінку не знайдено</h2>
            <p class="not-found-text">Маршрут <code>{{ path }}</code> не існує в нашому застосунку.</p>
            <a href="#/" data-link class="btn-home">🏠 Повернутися на головну</a>
        </section>
    `
};

// ==========================================================================
// Клієнтський SPA-роутер із коректним unmount() попереднього Vue-додатку
// ==========================================================================

const routes = [
    { path: '/', component: HomeView },
    { path: '/saved', component: SavedView },
    { path: '/cocktails/:id', component: CocktailDetailView }
];

function matchRoute(path) {
    const pathParts = path.split('/').filter(Boolean);
    for (const route of routes) {
        const routeParts = route.path.split('/').filter(Boolean);
        if (routeParts.length !== pathParts.length){
            continue;
        }

        const params = {};
        const isMatch = routeParts.every((part, i) => {
            if (part.startsWith(':')){
                params[part.slice(1)] = pathParts[i];
                return true;
            }
            return part === pathParts[i];
        });

        if (isMatch){
            return { component: route.component, params };
        }
    }
    return null;
}

function updateActiveNavLink(currentPath) {
    const navHome = document.querySelector('#nav-home');
    const navSaved = document.querySelector('#nav-saved');
    if (navHome) {
        navHome.classList.toggle('nav-link--active', currentPath === '/');
    }
    if (navSaved) {
        navSaved.classList.toggle('nav-link--active', currentPath === '/saved');
    }
}

let activeVueApp = null;

async function router() {
    await ensureStorageInitialized();

    const currentPath = location.hash.slice(1) || '/';
    updateActiveNavLink(currentPath);

    // Коректно знімаємо попередній екземпляр Vue перед монтуванням нового
    if (activeVueApp){
        activeVueApp.unmount();
        activeVueApp = null;
    }

    const matched = matchRoute(currentPath);
    if (matched){
        activeVueApp = createApp(matched.component, matched.params);
    } else{
        activeVueApp = createApp(NotFoundView, { path: location.hash || '/' });
    }

    activeVueApp.mount('#app');
}

function navigate(href) {
    if (location.hash === href){
        router();
    } else {
        location.hash = href;
    }
}

document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-link]');
    if (!link){
        return;
    }
    event.preventDefault();
    navigate(link.getAttribute('href'));
});

window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);