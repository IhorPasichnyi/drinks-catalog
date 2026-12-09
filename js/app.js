// ===================================================
// Каталог рецептів напоїв — Варіант 15
// ===================================================

const API_BASE_URL = 'https://www.thecocktaildb.com/api/json/v1/1/search.php?s=';

const LS_STORAGE_KEY = 'drinks_catalog_items';
const LS_MIGRATED_FLAG = 'drinks_catalog_migrated_to_idb';

const DB_NAME = 'DrinksCatalogDB';
const DB_VERSION = 1;
const STORE_NAME = 'cocktails';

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

function saveToLocalStorage(items) {
    try {
        localStorage.setItem(LS_STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
        console.error('Помилка запису в localStorage:', error);
    }
}

function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LS_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Пошкоджені дані в localStorage:', error);
        return [];
    }
}

function openDB() {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
            reject(new Error('Ваш браузер не підтримує IndexedDB.'));
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Не вдалося відкрити IndexedDB.'));
    });
}

async function putCocktailToDB(cocktail) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const plainObject = JSON.parse(JSON.stringify(cocktail));
        tx.objectStore(STORE_NAME).put(plainObject);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function getAllCocktailsFromDB() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function deleteCocktailFromDB(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

// ==========================================================================
// Компонент картки напою DrinkCard із підтримкою вибору (кліку)
// ==========================================================================

const DrinkCard = {
    props: {
        drink: { type: Object, required: true },
        mode: { type: String, default: 'saved' },
        isSelected: { type: Boolean, default: false }
    },
    emits: ['select-drink', 'save-drink', 'delete-drink'],
    template: `
        <article 
            class="recipe-card" 
            :class="{ 'non-alcoholic': !drink.alcohol, 'is-selected': isSelected }" 
            :data-time="(drink.timeMinutes || 5) + ' хв'"
            @click="$emit('select-drink', drink)"
            title="Натисніть, щоб відкрити рецепт і запустити анімацію наливання"
        >
            <div class="card-image-wrapper">
                <span class="badge" :class="drink.badgeClass || 'badge--cocktails'">{{ drink.typeText || 'Коктейлі' }}</span>
                <img :src="drink.imgSrc || 'assets/img/cappuccino.jpg'" :alt="'Напій ' + drink.name">
            </div>
            <div class="card-content">
                <h4>{{ drink.name }}</h4>
                <div class="recipe-meta">
                    <span>⏱️ {{ drink.timeMinutes || 5 }} хв</span>
                    <span>•</span>
                    <span>📊 {{ drink.difficulty || 'Середній' }}</span>
                </div>
                <p v-if="drink.ingredients && drink.ingredients.length" style="font-size: 0.85rem; color: #555; margin-bottom: 6px;">
                    <strong>Інгредієнти:</strong> {{ drink.ingredients.join(', ') }}
                </p>
                <p>{{ drink.instructions }}</p>

                <button 
                    v-if="mode === 'api'" 
                    type="button" 
                    @click.stop="$emit('save-drink', drink)"
                    style="margin-top: 10px; background-color: #2b8a3e; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-weight: 600; width: 100%;"
                >
                    💾 Зберегти рецепт
                </button>

                <button 
                    v-if="mode === 'saved'" 
                    type="button" 
                    @click.stop="$emit('delete-drink', drink.id)"
                    style="margin-top: 10px; background-color: #e03131; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-weight: 600; width: 100%;"
                >
                    🗑️ Видалити зі сховища
                </button>
            </div>
        </article>
    `
};

// ==========================================================================
// Головний додаток Vue 3
// ==========================================================================

const { createApp } = Vue;

createApp({
    components: {
        DrinkCard
    },
    data() {
        return {
            recipes: [],
            apiResults: [],
            onlyNonAlcoholic: false,
            selectedCategory: 'all',

            // Крок 4, 6: Стан обраного рецепта та параметри CSS-анімації «наливання»
            selectedDrink: null,
            fillRatio: 0,
            isPouring: false,
            isAnimationPaused: false,

            newRecipeForm: {
                name: '',
                category: 'coffee',
                timeMinutes: 5,
                alcohol: false
            },

            apiQuery: 'margarita',
            isLoading: false,
            errorMessage: '',
            storageNotice: '',

            categoryMeta: {
                coffee: { typeText: 'Кава', badgeClass: 'badge--coffee' },
                tea: { typeText: 'Чай', badgeClass: 'badge--tea' },
                smoothies: { typeText: 'Смузі та фреші', badgeClass: 'badge--smoothies' },
                cocktails: { typeText: 'Коктейлі', badgeClass: 'badge--cocktails' },
                lemonades: { typeText: 'Лимонади', badgeClass: 'badge--lemonades' }
            }
        };
    },
    computed: {
        filteredRecipes() {
            return this.recipes.filter(recipe => {
                const matchesAlcohol = this.onlyNonAlcoholic ? !recipe.alcohol : true;
                const matchesCategory = this.selectedCategory === 'all' ? true : recipe.category === this.selectedCategory;
                return matchesAlcohol && matchesCategory;
            });
        },
        nonAlcoholicCount() {
            return this.filteredRecipes.filter(r => !r.alcohol).length;
        },
        // Визначення CSS-класу кольору напою залежно від реальної категорії обраного рецепта
        liquidColorClass() {
            if (!this.selectedDrink) return 'liquid--coffee';
            return `liquid--${this.selectedDrink.category || 'cocktails'}`;
        }
    },
    async mounted() {
        await this.initStorageAndMigrate();
        // Відкриваємо перший доступний рецепт при запуску та запускаємо анімацію наливання
        if (this.recipes.length > 0) {
            this.openDrinkRecipe(this.recipes[0]);
        }
    },
    methods: {
        getRecipesByCategory(categoryName) {
            return this.filteredRecipes.filter(recipe => recipe.category === categoryName);
        },

        /**
         * Крок 4 і 6: Відкриття картки рецепта та запуск CSS-анімації «наливання» (transform: scaleY)
         */
        openDrinkRecipe(drink) {
            this.selectedDrink = drink;
            this.isAnimationPaused = false;
            this.triggerPourAnimation();
        },

        /**
         * Розрахунок рівня наповнення склянки на основі реальних даних рецепта
         * (кількості інгредієнтів та часу приготування) і плавний запуск transition
         */
        triggerPourAnimation() {
            if (!this.selectedDrink) return;

            this.isAnimationPaused = false;
            this.fillRatio = 0;
            this.isPouring = false;

            const ingredientsCount = this.selectedDrink.ingredients ? this.selectedDrink.ingredients.length : 2;
            const time = Number(this.selectedDrink.timeMinutes) || 5;
            // Обчислюємо реалістичний рівень заповнення склянки від 45% до 92%
            const computedLevel = Math.min(0.92, Math.max(0.45, 0.40 + ingredientsCount * 0.08 + time * 0.015));

            // Використовуємо подвійний requestAnimationFrame для гарантованого старту CSS transition
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    this.isPouring = true;
                    this.fillRatio = Number(computedLevel.toFixed(2));
                });
            });
        },

        /**
         * Крок 7–8: Пауза / відновлення CSS-анімації (animation-play-state)
         */
        togglePauseAnimation() {
            this.isAnimationPaused = !this.isAnimationPaused;
        },

        async initStorageAndMigrate() {
            try {
                const existingInDB = await getAllCocktailsFromDB();
                const isMigrated = localStorage.getItem(LS_MIGRATED_FLAG) === 'true';

                if (existingInDB.length === 0 && !isMigrated) {
                    const lsItems = loadFromLocalStorage();
                    const itemsToMigrate = lsItems.length > 0 ? lsItems : DEFAULT_RECIPES;

                    for (const item of itemsToMigrate) {
                        await putCocktailToDB(item);
                    }

                    localStorage.setItem(LS_MIGRATED_FLAG, 'true');
                    saveToLocalStorage(itemsToMigrate);
                }

                this.recipes = await getAllCocktailsFromDB();
            } catch (error) {
                console.error('Помилка ініціалізації IndexedDB:', error);
                const fallbackItems = loadFromLocalStorage();
                this.recipes = fallbackItems.length > 0 ? fallbackItems : DEFAULT_RECIPES;
            }
        },

        validateTimeInput(event) {
            const input = event.target;
            if (Number(input.value) <= 0) {
                input.setCustomValidity('Час приготування має бути більшим за 0 хв!');
            } else {
                input.setCustomValidity('');
            }
        },

        async addRecipe() {
            const meta = this.categoryMeta[this.newRecipeForm.category] || { typeText: 'Напій', badgeClass: 'badge--coffee' };
            
            const newDrink = {
                id: 'custom-' + Date.now(),
                name: this.newRecipeForm.name,
                category: this.newRecipeForm.category,
                typeText: meta.typeText,
                badgeClass: meta.badgeClass,
                alcohol: this.newRecipeForm.alcohol,
                timeMinutes: Number(this.newRecipeForm.timeMinutes),
                difficulty: 'Легкий',
                ingredients: ['Авторські інгредієнти за смаком'],
                instructions: 'Свіжододаний домашній авторський рецепт.',
                imgSrc: 'assets/img/cappuccino.jpg'
            };

            try {
                await putCocktailToDB(newDrink);
                this.recipes = await getAllCocktailsFromDB();
                saveToLocalStorage(this.recipes);
                this.storageNotice = `✅ Рецепт «${newDrink.name}» збережено в IndexedDB.`;
                // Одразу відкриваємо новий рецепт і наливаємо напій у склянку
                this.openDrinkRecipe(newDrink);
            } catch (error) {
                console.error('Помилка збереження в IndexedDB:', error);
                this.errorMessage = 'Помилка збереження рецепта у базу даних.';
            }

            this.newRecipeForm.name = '';
            this.newRecipeForm.timeMinutes = 5;
            this.newRecipeForm.alcohol = false;
        },

        async saveApiDrinkToDB(apiDrink) {
            try {
                await putCocktailToDB(apiDrink);
                this.recipes = await getAllCocktailsFromDB();
                saveToLocalStorage(this.recipes);
                this.storageNotice = `💾 Рецепт «${apiDrink.name}» успішно збережено в IndexedDB!`;
                this.openDrinkRecipe(apiDrink);
            } catch (error) {
                console.error('Помилка запису коктейлю з API в IndexedDB:', error);
                this.errorMessage = 'Не вдалося зберегти коктейль у локальну базу даних.';
            }
        },

        async removeDrinkFromDB(id) {
            try {
                await deleteCocktailFromDB(id);
                this.recipes = await getAllCocktailsFromDB();
                saveToLocalStorage(this.recipes);
                this.storageNotice = '🗑️ Рецепт видалено з IndexedDB.';

                if (this.selectedDrink && this.selectedDrink.id === id) {
                    if (this.recipes.length > 0) {
                        this.openDrinkRecipe(this.recipes[0]);
                    } else {
                        this.selectedDrink = null;
                    }
                }
            } catch (error) {
                console.error('Помилка видалення з IndexedDB:', error);
                this.errorMessage = 'Не вдалося видалити рецепт зі сховища.';
            }
        },

        async loadCocktailsFromAPI() {
            if (!this.apiQuery) return;

            this.isLoading = true;
            this.errorMessage = '';
            this.storageNotice = '';

            try {
                const response = await fetch(`${API_BASE_URL}${encodeURIComponent(this.apiQuery)}`);
                if (!response.ok) {
                    throw new Error(`Сервер відповів кодом: ${response.status}`);
                }

                const data = await response.json();
                if (!data.drinks) {
                    throw new Error('Рецептів за такою назвою не знайдено');
                }

                this.apiResults = data.drinks.map((item, index) => {
                    const isNonAlcoholic = item.strAlcoholic === 'Non alcoholic';

                    const ingredientsList = [];
                    for (let i = 1; i <= 15; i++) {
                        const ing = item[`strIngredient${i}`];
                        const measure = item[`strMeasure${i}`];
                        if (ing && ing.trim()) {
                            ingredientsList.push(measure && measure.trim() ? `${ing.trim()} (${measure.trim()})` : ing.trim());
                        }
                    }

                    return {
                        id: item.idDrink || `api-${Date.now()}-${index}`,
                        name: item.strDrink,
                        ingredients: ingredientsList,
                        instructions: item.strInstructions || 'Інструкція відсутня.',
                        category: 'cocktails',
                        typeText: item.strAlcoholic || 'Коктейль',
                        badgeClass: isNonAlcoholic ? 'badge--smoothies' : 'badge--cocktails',
                        alcohol: !isNonAlcoholic,
                        timeMinutes: 5,
                        difficulty: 'Середній',
                        imgSrc: item.strDrinkThumb
                    };
                });

                // Одразу показуємо перший знайдений коктейль із анімацією наливання
                if (this.apiResults.length > 0) {
                    this.openDrinkRecipe(this.apiResults[0]);
                }

            } catch (error) {
                if (error.name === 'TypeError' || error.message.includes('Failed to fetch')) {
                    this.errorMessage = 'Не вдалося з\'єднатися з сервером. Перевірте підключення (Offline).';
                } else {
                    this.errorMessage = error.message;
                }
            } finally {
                this.isLoading = false;
            }
        }
    }
}).mount('#app');