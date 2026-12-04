// ===================================================
// Каталог рецептів напоїв — Варіант 15
// ===================================================

// Практична робота №11. Локальні сховища даних (localStorage / IndexedDB)

const API_BASE_URL = 'https://www.thecocktaildb.com/api/json/v1/1/search.php?s=';

// Ключі для localStorage (Крок 2 та Крок 8)
const LS_STORAGE_KEY = 'drinks_catalog_items';
const LS_MIGRATED_FLAG = 'drinks_catalog_migrated_to_idb';

// Параметри схеми IndexedDB
const DB_NAME = 'DrinksCatalogDB';
const DB_VERSION = 1;
const STORE_NAME = 'cocktails'; // keyPath: 'id'

// Початкові демо-дані (використовуються при першому чистому запуску)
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
        instructions: 'Ідеальний баланс еспресо та ніжнішої збитої молочної пінки.',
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
        ingredients: ['Порошок матча — 2 г', 'Вода — 40 мл', 'Молоко — 150 мл'],
        instructions: 'Японський зелений чай із шовковистим молоком.',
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
        ingredients: ['Лайм — 0.5 шт', 'Свіжа м\'ята — 10 г', 'Содова — 150 мл', 'Лід'],
        instructions: 'Освіжаючий класичний коктейль з лаймом, м\'ятою та содовою.',
        imgSrc: 'assets/img/mojito.jpg' 
    }
];

// ==========================================================================
// КРОК 2: Синхронні функції роботи з localStorage (JSON.stringify / JSON.parse)
// ==========================================================================

// Збереження масива рецептів у localStorage у форматі JSON-рядка
function saveToLocalStorage(items) {
    try {
        localStorage.setItem(LS_STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
        console.error('Помилка запису в localStorage:', error);
    }
}

// Зчитування та розбирання масива рецептів із localStorage
function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(LS_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Пошкоджені дані в localStorage:', error);
        return [];
    }
}

// ==========================================================================
// КРОК 6–7: Асинхронні функції роботи з IndexedDB (сховище "cocktails")
// ==========================================================================

// Відкриває з'єднання з IndexedDB та створює object store "cocktails" (keyPath: "id")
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

// Додавання або оновлення запису рецепта у сховищі IndexedDB (операція put)
async function putCocktailToDB(cocktail) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        // Клонуємо об'єкт через JSON, щоб прибрати реактивну обгортку Vue Proxy перед записом у IDB
        const plainObject = JSON.parse(JSON.stringify(cocktail));
        tx.objectStore(STORE_NAME).put(plainObject);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

// Повернення всіх збережених рецептів зі сховища IndexedDB (операція getAll)
async function getAllCocktailsFromDB() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Видалення рецепта за його id зі сховища IndexedDB (операція delete)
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
// Компонент картки напою DrinkCard (Vue 3)
// ==========================================================================

const DrinkCard = {
    props: {
        drink: { type: Object, required: true },
        mode: { type: String, default: 'saved' } // 'api' або 'saved'
    },
    emits: ['save-drink', 'delete-drink'],
    template: `
        <article class="recipe-card" :class="{ 'non-alcoholic': !drink.alcohol }" :data-time="(drink.timeMinutes || 5) + ' хв'">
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

                <!-- Кнопка «Зберегти рецепт» на картці результатів пошуку API (Варіант 15) -->
                <button 
                    v-if="mode === 'api'" 
                    type="button" 
                    @click="$emit('save-drink', drink)"
                    style="margin-top: 10px; background-color: #2b8a3e; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-weight: 600; width: 100%;"
                >
                    💾 Зберегти рецепт
                </button>

                <!-- Кнопка видалення зі сховища IndexedDB -->
                <button 
                    v-if="mode === 'saved'" 
                    type="button" 
                    @click="$emit('delete-drink', drink.id)"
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
            recipes: [],      // Дані, завантажені з IndexedDB
            apiResults: [],   // Результати пошуку з TheCocktailDB API
            onlyNonAlcoholic: false,
            selectedCategory: 'all',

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
        }
    },
    // Крок 8, 9, 11: Ініціалізація сховища, одноразова міграція та читання з IndexedDB при старті
    async mounted() {
        await this.initStorageAndMigrate();
    },
    methods: {
        getRecipesByCategory(categoryName) {
            return this.filteredRecipes.filter(recipe => recipe.category === categoryName);
        },

        
        // Крок 8–9: Одноразова міграція даних із localStorage в IndexedDB та завантаження списку
        async initStorageAndMigrate() {
            try {
                const existingInDB = await getAllCocktailsFromDB();
                const isMigrated = localStorage.getItem(LS_MIGRATED_FLAG) === 'true';

                // Якщо IndexedDB порожня і міграція ще не виконувалась
                if (existingInDB.length === 0 && !isMigrated) {
                    const lsItems = loadFromLocalStorage();
                    const itemsToMigrate = lsItems.length > 0 ? lsItems : DEFAULT_RECIPES;

                    for (const item of itemsToMigrate) {
                        await putCocktailToDB(item);
                    }

                    // Ставимо прапорець, щоб не дублювати міграцію при наступних перезавантаженнях
                    localStorage.setItem(LS_MIGRATED_FLAG, 'true');
                    saveToLocalStorage(itemsToMigrate);

                    this.storageNotice = `✅ Виконано одноразову міграцію ${itemsToMigrate.length} рецептів у IndexedDB.`;
                }

                // Крок 9: Рендер списку на основі актуальних даних з IndexedDB
                this.recipes = await getAllCocktailsFromDB();
            } catch (error) {
                // Крок 11: повідомлення при помилці відкриття IndexedDB
                console.error('Помилка ініціалізації IndexedDB:', error);
                this.errorMessage = 'Не вдалося відкрити локальну базу даних IndexedDB (можливо, увімкнено приватний режим браузера). Використовується резервне сховище.';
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

        
        // Додавання нового рецепта через форму з записом у IndexedDB та localStorage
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
            } catch (error) {
                console.error('Помилка збереження в IndexedDB:', error);
                this.errorMessage = 'Помилка збереження рецепта у базу даних.';
            }

            this.newRecipeForm.name = '';
            this.newRecipeForm.timeMinutes = 5;
            this.newRecipeForm.alcohol = false;
        },

        
        // Збереження коктейлю з результатів пошуку API в IndexedDB
        async saveApiDrinkToDB(apiDrink) {
            try {
                await putCocktailToDB(apiDrink);
                // Перечитуємо актуальний список із IndexedDB
                this.recipes = await getAllCocktailsFromDB();
                saveToLocalStorage(this.recipes);
                this.storageNotice = `💾 Рецепт «${apiDrink.name}» успішно збережено в IndexedDB для офлайн-перегляду!`;
            } catch (error) {
                console.error('Помилка запису коктейлю з API в IndexedDB:', error);
                this.errorMessage = 'Не вдалося зберегти коктейль у локальну базу даних.';
            }
        },

        
        // Видалення рецепта з IndexedDB
        async removeDrinkFromDB(id) {
            try {
                await deleteCocktailFromDB(id);
                this.recipes = await getAllCocktailsFromDB();
                saveToLocalStorage(this.recipes);
                this.storageNotice = '🗑️ Рецепт видалено з IndexedDB.';
            } catch (error) {
                console.error('Помилка видалення з IndexedDB:', error);
                this.errorMessage = 'Не вдалося видалити рецепт зі сховища.';
            }
        },

        
        // Завантаження результатів пошуку з TheCocktailDB API (витягує id, name, ingredients, instructions)
        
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

                    // Збираємо список інгредієнтів із полів strIngredient1..strIngredient15
                    const ingredientsList = [];
                    for (let i = 1; i <= 15; i++) {
                        const ing = item[`strIngredient${i}`];
                        const measure = item[`strMeasure${i}`];
                        if (ing && ing.trim()) {
                            ingredientsList.push(measure && measure.trim() ? `${ing.trim()} (${measure.trim()})` : ing.trim());
                        }
                    }

                    // Формуємо об'єкт за моделлю Варіанта 15: id, name, ingredients, instructions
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

            } catch (error) {
                if (error.name === 'TypeError' || error.message.includes('Failed to fetch')) {
                    this.errorMessage = 'Не вдалося з\'єднатися з сервером. Перевірте підключення (Offline). Ви можете переглядати збережені рецепти нижче.';
                } else {
                    this.errorMessage = error.message;
                }
            } finally {
                this.isLoading = false;
            }
        }
    }
}).mount('#app');