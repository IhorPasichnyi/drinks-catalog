// ===================================================
// Каталог рецептів напоїв — Варіант 15
// ===================================================

const API_SEARCH_URL = 'https://www.thecocktaildb.com/api/json/v1/1/search.php?s=';
const API_LOOKUP_URL = 'https://www.thecocktaildb.com/api/json/v1/1/lookup.php?i=';

// Ключі localStorage та параметри IndexedDB
const LS_STORAGE_KEY = 'drinks_catalog_items';
const LS_MIGRATED_FLAG = 'drinks_catalog_migrated_to_idb';
const DB_NAME = 'DrinksCatalogDB';
const DB_VERSION = 1;
const STORE_NAME = 'cocktails';

// Базові локальні рецепти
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

// Стан застосунку в пам'яті (кеш результатів API та фільтрів)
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

// Робота з localStorage та IndexedDB

function saveToLocalStorage(items) {
    try {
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
        if (!window.indexedDB) {
            reject(new Error('IndexedDB не підтримується браузером'));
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
        request.onerror = () => reject(request.error);
    });
}

async function putCocktailToDB(cocktail) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({ ...cocktail });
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

async function getCocktailByIdFromDB(id) {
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
    return new Promise((resolve, reject) =>{
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(String(id));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function ensureStorageInitialized() {
    try {
        const existing = await getAllCocktailsFromDB();
        const isMigrated = localStorage.getItem(LS_MIGRATED_FLAG) === 'true';

        if (existing.length === 0 && !isMigrated) {
            const lsItems = loadFromLocalStorage();
            const initialItems = lsItems.length > 0 ? lsItems : DEFAULT_RECIPES;
            for (const item of initialItems) {
                await putCocktailToDB(item);
            }
            localStorage.setItem(LS_MIGRATED_FLAG, 'true');
            saveToLocalStorage(initialItems);
        }
    } catch (error) {
        console.error('Помилка ініціалізації сховища:', error);
    }
}

// Нормалізація об'єкта напою з формату TheCocktailDB API
function mapApiDrinkToModel(item, index = 0){
    const isNonAlcoholic = item.strAlcoholic === 'Non alcoholic';
    const ingredientsList = [];

    for (let i = 1; i <= 15; i++) {
        const ing = item[`strIngredient${i}`];
        const measure = item[`strMeasure${i}`];
        if (ing && ing.trim()){
            ingredientsList.push(measure && measure.trim() ? `${ing.trim()} (${measure.trim()})` : ing.trim());
        }
    }

    return {
        id: String(item.idDrink || `api-${Date.now()}-${index}`),
        name: item.strDrink,
        ingredients: ingredientsList,
        instructions: item.strInstructions || 'Інструкція приготування відсутня.',
        category: 'cocktails',
        typeText: item.strAlcoholic || 'Коктейль',
        badgeClass: isNonAlcoholic ? 'badge--smoothies' : 'badge--cocktails',
        alcohol: !isNonAlcoholic,
        timeMinutes: 5,
        difficulty: 'Середній',
        imgSrc: item.strDrinkThumb || 'assets/img/mojito.jpg'
    };
}

// Повторно використовувані функції рендеру карток і списків

/**
 * Створення DOM-елемент картки напою з SPA-посиланням на /cocktails/:id
 * та кнопкою дії (зберегти в IndexedDB або видалити)
 */
function createDrinkCardElement(drink, options = {}){
    const { showSaveBtn = false, showDeleteBtn = false, onSave, onDelete } = options;

    const card = document.createElement('article');
    card.classList.add('recipe-card');
    if (!drink.alcohol) {
        card.classList.add('non-alcoholic');
    }
    card.dataset.time = `${drink.timeMinutes || 5} хв`;

    const imgWrapper = document.createElement('div');
    imgWrapper.classList.add('card-image-wrapper');

    const badge = document.createElement('span');
    badge.classList.add('badge', drink.badgeClass || 'badge--cocktails');
    badge.textContent = drink.typeText || 'Коктейлі';

    const img = document.createElement('img');
    img.src = drink.imgSrc || 'assets/img/cappuccino.jpg';
    img.alt = `Напій ${drink.name}`;

    imgWrapper.append(badge, img);

    const content = document.createElement('div');
    content.classList.add('card-content');

    // Назва картки — клієнтське посилання data-link на маршрут /cocktails/:id
    const title = document.createElement('h4');
    const detailLink = document.createElement('a');
    detailLink.href = `#/cocktails/${encodeURIComponent(drink.id)}`;
    detailLink.setAttribute('data-link', '');
    detailLink.textContent = drink.name;
    detailLink.style.color = 'inherit';
    detailLink.style.textDecoration = 'none';
    title.append(detailLink);

    const meta = document.createElement('div');
    meta.classList.add('recipe-meta');
    meta.innerHTML = `<span>⏱️ ${drink.timeMinutes || 5} хв</span> <span>•</span> <span>📊 ${drink.difficulty || 'Легкий'}</span>`;

    const desc = document.createElement('p');
    const shortText = drink.instructions ? drink.instructions.slice(0, 95) + (drink.instructions.length > 95 ? '...' : '') : '';
    desc.textContent = shortText;

    // Кнопка відкриття детальної сторінки рецепта
    const openBtn = document.createElement('a');
    openBtn.href = `#/cocktails/${encodeURIComponent(drink.id)}`;
    openBtn.setAttribute('data-link', '');
    openBtn.textContent = '📖 Відкрити рецепт';
    openBtn.style.cssText = 'display: inline-block; margin-top: 10px; padding: 7px 12px; background-color: #2b2d42; color: #fff; border-radius: 6px; text-decoration: none; font-size: 0.85rem; font-weight: 600; text-align: center;';

    content.append(title, meta, desc, openBtn);

    if (showSaveBtn && typeof onSave === 'function'){
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.textContent = '💾 Зберегти рецепт';
        saveBtn.style.cssText = 'margin-top: 8px; background-color: #2b8a3e; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-weight: 600; width: 100%;';
        saveBtn.addEventListener('click', () => onSave(drink));
        content.append(saveBtn);
    }

    if (showDeleteBtn && typeof onDelete === 'function'){
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.textContent = '🗑️ Видалити зі сховища';
        delBtn.style.cssText = 'margin-top: 8px; background-color: #e03131; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-weight: 600; width: 100%;';
        delBtn.addEventListener('click', () => onDelete(drink.id));
        content.append(delBtn);
    }

    card.append(imgWrapper, content);
    return card;
}

/**
 * Рендеринг масива карток у переданий контейнер
 */
function renderDrinkListIntoContainer(container, drinks, options = {}){
    container.innerHTML = '';
    if (!drinks || drinks.length === 0){
        const emptyMsg = document.createElement('p');
        emptyMsg.textContent = 'Список рецептів порожній.';
        emptyMsg.style.color = '#666';
        container.append(emptyMsg);
        return;
    }

    drinks.forEach(drink => {
        container.append(createDrinkCardElement(drink, options));
    });
}


// View-функції для кожного маршруту Варіанта 15

/**
 * Маршрут "/": Головна сторінка (пошук API, фільтр, форма та каталог)
 */
async function renderHomeView() {
    const appContainer = document.querySelector('#app');
    const savedDrinks = await getAllCocktailsFromDB();

    appContainer.innerHTML = `
        <section id="api-section">
            <h2>🌐 Пошук коктейлів через TheCocktailDB API</h2>
            <div class="api-controls">
                <input type="text" id="api-search-input" placeholder="Введіть назву (наприклад: margarita, mojito)" value="${appState.apiQuery}">
                <button id="fetch-api-btn" type="button">🔍 Шукати в API</button>
                <button id="refresh-api-btn" type="button">🔄 Оновити</button>
            </div>
            <div id="loading-indicator" style="display: none;">⏳ Завантаження даних з сервера...</div>
            <div id="error-message" style="display: none;"></div>
            <div id="storage-notice" style="display: none; background-color: #e6fcf5; color: #087f5b; padding: 10px 12px; border-radius: 6px; border: 1px solid #087f5b; margin-top: 10px;"></div>
            <div id="api-results-wrapper" style="margin-top: 16px;">
                <div id="api-results-grid" class="category-grid"></div>
            </div>
        </section>

        <section id="filters">
            <h2>🔍 Фільтр каталогу</h2>
            <form id="filter-form">
                <label for="type-select">Тип напою:</label>
                <select id="type-select">
                    <option value="all" ${appState.selectedCategory === 'all' ? 'selected' : ''}>Усі категорії</option>
                    <option value="coffee" ${appState.selectedCategory === 'coffee' ? 'selected' : ''}>Кава</option>
                    <option value="tea" ${appState.selectedCategory === 'tea' ? 'selected' : ''}>Чай</option>
                    <option value="smoothies" ${appState.selectedCategory === 'smoothies' ? 'selected' : ''}>Смузі та фреші</option>
                    <option value="cocktails" ${appState.selectedCategory === 'cocktails' ? 'selected' : ''}>Коктейлі</option>
                    <option value="lemonades" ${appState.selectedCategory === 'lemonades' ? 'selected' : ''}>Лимонади</option>
                </select>

                <div style="margin-top: 10px;">
                    <label for="non-alcoholic-filter">
                        <input type="checkbox" id="non-alcoholic-filter" ${appState.onlyNonAlcoholic ? 'checked' : ''}>
                        Лише безалкогольні
                    </label>
                </div>
            </form>
        </section>

        <section id="add-recipe-section">
            <h2>➕ Додати новий рецепт у сховище</h2>
            <form id="add-recipe-form">
                <div>
                    <label for="recipe-name">Назва рецепта:</label>
                    <input type="text" id="recipe-name" required placeholder="Наприклад: Лимонад з імбиром">
                </div>
                <div>
                    <label for="recipe-type">Категорія:</label>
                    <select id="recipe-type" required>
                        <option value="coffee">Кава</option>
                        <option value="tea">Чай</option>
                        <option value="smoothies">Смузі та фреші</option>
                        <option value="cocktails">Коктейлі</option>
                        <option value="lemonades">Лимонади</option>
                    </select>
                </div>
                <div>
                    <label for="recipe-time">Час приготування (хв):</label>
                    <input type="number" id="recipe-time" min="1" value="5" required>
                </div>
                <div>
                    <label for="recipe-alcohol">
                        <input type="checkbox" id="recipe-alcohol">
                        Містить алкоголь
                    </label>
                </div>
                <button type="submit">Зберегти рецепт</button>
            </form>
        </section>

        <section id="recipes">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <h2>Каталог напоїв</h2>
                <a href="#/saved" data-link style="color: #E85D04; font-weight: 600;">Перейти до збережених рецептів (${savedDrinks.length}) →</a>
            </div>
            <p id="drinks-count"></p>
            <div id="catalog-grid" class="category-grid"></div>
        </section>
    `;

    const noticeEl = document.querySelector('#storage-notice');
    const showNotice = (text) => {
        noticeEl.textContent = text;
        noticeEl.style.display = 'block';
    };

    const handleSaveDrink = async (drink) => {
        await putCocktailToDB(drink);
        const updated = await getAllCocktailsFromDB();
        saveToLocalStorage(updated);
        showNotice(`💾 Рецепт «${drink.name}» збережено в IndexedDB! Переглянути можна на вкладці «Збережені».`);
    };

    // Рендер кешованих результатів пошуку API, якщо вони вже є
    const apiGrid = document.querySelector('#api-results-grid');
    if (appState.apiResults.length > 0) {
        renderDrinkListIntoContainer(apiGrid, appState.apiResults, {
            showSaveBtn: true,
            onSave: handleSaveDrink
        });
    }

    // Функція оновлення відфільтрованого каталогу на головній
    const updateCatalogGrid = async () => {
        const allItems = await getAllCocktailsFromDB();
        const filtered = allItems.filter(item => {
            const matchAlc = appState.onlyNonAlcoholic ? !item.alcohol : true;
            const matchCat = appState.selectedCategory === 'all' ? true : item.category === appState.selectedCategory;
            return matchAlc && matchCat;
        });

        const nonAlcCount = filtered.filter(i => !i.alcohol).length;
        document.querySelector('#drinks-count').textContent = `Безалкогольних рецептів: ${nonAlcCount} | Показано: ${filtered.length}`;
        renderDrinkListIntoContainer(document.querySelector('#catalog-grid'), filtered);
    };

    await updateCatalogGrid();

    // Обробники фільтрів
    document.querySelector('#type-select').addEventListener('change', (e) => {
        appState.selectedCategory = e.target.value;
        updateCatalogGrid();
    });

    document.querySelector('#non-alcoholic-filter').addEventListener('change', (e) => {
        appState.onlyNonAlcoholic = e.target.checked;
        updateCatalogGrid();
    });

    // Обробник пошуку в API
    const runApiSearch = async () => {
        const input = document.querySelector('#api-search-input');
        const query = input.value.trim();
        if (!query) {
            return;
        }
        appState.apiQuery = query;

        const loader = document.querySelector('#loading-indicator');
        const errBox = document.querySelector('#error-message');
        loader.style.display = 'block';
        errBox.style.display = 'none';

        try {
            const response = await fetch(`${API_SEARCH_URL}${encodeURIComponent(query)}`);
            if (!response.ok) {
                throw new Error(`Помилка сервера: ${response.status}`);
            }
            const data = await response.json();
            if (!data.drinks) {
                throw new Error('Рецептів за такою назвою не знайдено');
            }

            appState.apiResults = data.drinks.map((d, idx) => mapApiDrinkToModel(d, idx));
            renderDrinkListIntoContainer(apiGrid, appState.apiResults, {
                showSaveBtn: true,
                onSave: handleSaveDrink
            });
        } catch (err){
            errBox.textContent = `⚠️ ${err.message}`;
            errBox.style.display = 'block';
        } finally{
            loader.style.display = 'none';
        }
    };

    document.querySelector('#fetch-api-btn').addEventListener('click', runApiSearch);
    document.querySelector('#refresh-api-btn').addEventListener('click', runApiSearch);

    // Обробник додавання нового рецепта (Практикум 8 + 11)
    document.querySelector('#add-recipe-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.querySelector('#recipe-name').value.trim();
        const category = document.querySelector('#recipe-type').value;
        const timeMinutes = Number(document.querySelector('#recipe-time').value);
        const alcohol = document.querySelector('#recipe-alcohol').checked;
        const meta = categoryMeta[category] || { typeText: 'Напій', badgeClass: 'badge--coffee' };

        const newDrink = {
            id: `custom-${Date.now()}`,
            name,
            category,
            typeText: meta.typeText,
            badgeClass: meta.badgeClass,
            alcohol,
            timeMinutes,
            difficulty: 'Легкий',
            ingredients: ['Авторські інгредієнти за смаком'],
            instructions: 'Домашній авторський рецепт, доданий через форму.',
            imgSrc: 'assets/img/cappuccino.jpg'
        };

        await putCocktailToDB(newDrink);
        const updated = await getAllCocktailsFromDB();
        saveToLocalStorage(updated);
        e.target.reset();
        showNotice(`✅ Рецепт «${newDrink.name}» додано до каталогу та IndexedDB!`);
        await updateCatalogGrid();
    });
}

/**
 * Маршрут "/saved": Збережені рецепти зі сховища "cocktails" для офлайн-перегляду
 */
async function renderSavedView() {
    const appContainer = document.querySelector('#app');
    const savedDrinks = await getAllCocktailsFromDB();

    appContainer.innerHTML = `
        <section id="recipes">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 16px;">
                <h2>💾 Збережені рецепти (IndexedDB — сховище "cocktails")</h2>
                <a href="#/" data-link style="padding: 8px 14px; background-color: #2b2d42; color: #fff; border-radius: 6px; text-decoration: none; font-weight: 600;">
                    ← Повернутися до пошуку
                </a>
            </div>
            <p id="saved-summary" style="margin-bottom: 16px; font-weight: 600;">
                Всього збережено рецептів для офлайн-доступу: ${savedDrinks.length}
            </p>
            <div id="saved-drinks-grid" class="category-grid"></div>
        </section>
    `;

    const grid = document.querySelector('#saved-drinks-grid');

    const handleDeleteDrink = async (id) => {
        await deleteCocktailFromDB(id);
        const updated = await getAllCocktailsFromDB();
        saveToLocalStorage(updated);
        // Перемалювання поточного маршруту без перезавантаження
        renderSavedView();
    };

    renderDrinkListIntoContainer(grid, savedDrinks, {
        showDeleteBtn: true,
        onDelete: handleDeleteDrink
    });
}

/**
 * Маршрут "/cocktails/:id": Сторінка деталей конкретного рецепта (ingredients, instructions)
 * + CSS-анімація «наливання» напою
 */
async function renderCocktailDetailView(params) {
    const appContainer = document.querySelector('#app');
    const drinkId = decodeURIComponent(params.id);

    appContainer.innerHTML = `<section><p>⏳ Завантаження деталей рецепта #${drinkId}...</p></section>`;

    // 1. Пошук рецепта в сховищі "cocktails"
    let drink = await getCocktailByIdFromDB(drinkId);

    // 2. Якщо немає в IndexedDB — шукаємо в поточних результатах пошуку API
    if (!drink) {
        drink = appState.apiResults.find(item => String(item.id) === String(drinkId));
    }

    // 3. Якщо відкрито пряме посилання на коктейль з API — підтягуємо за ID через lookup.php
    if (!drink && /^\d+$/.test(drinkId)){
        try{
            const resp = await fetch(`${API_LOOKUP_URL}${encodeURIComponent(drinkId)}`);
            if (resp.ok) {
                const data = await resp.json();
                if (data.drinks && data.drinks[0]){
                    drink = mapApiDrinkToModel(data.drinks[0]);
                }
            }
        } catch (e){
            console.error('Помилка завантаження коктейлю за ID:', e);
        }
    }

    // Якщо напій із таким :id не знайдено — показуємо сторінку 404
    if (!drink){
        renderNotFoundView();
        return;
    }

    const ingredientsCount = drink.ingredients ? drink.ingredients.length : 2;
    const fillRatio = Math.min(0.92, Math.max(0.45, 0.40 + ingredientsCount * 0.08 + (drink.timeMinutes || 5) * 0.015)).toFixed(2);
    const liquidClass = `liquid--${drink.category || 'cocktails'}`;
    const ingredientsHtml = (drink.ingredients && drink.ingredients.length > 0)
        ? drink.ingredients.map(i => `<li>${i}</li>`).join('')
        : '<li>Інгредієнти не вказано</li>';

    appContainer.innerHTML = `
        <section style="background: #fff; padding: 24px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08);">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 20px;">
                <a href="#/" data-link style="padding: 8px 14px; background-color: #2b2d42; color: #fff; border-radius: 6px; text-decoration: none; font-weight: 600;">
                    ← Назад до каталогу
                </a>
                <button id="detail-save-btn" type="button" style="padding: 8px 16px; background-color: #2b8a3e; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">
                    💾 Зберегти в IndexedDB
                </button>
            </div>

            <div id="detail-notice" style="display: none; background-color: #e6fcf5; color: #087f5b; padding: 10px 12px; border-radius: 6px; border: 1px solid #087f5b; margin-bottom: 16px;"></div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 24px; align-items: start;">
                <div>
                    <img src="${drink.imgSrc || 'assets/img/cappuccino.jpg'}" alt="${drink.name}" style="width: 100%; max-height: 340px; object-fit: cover; border-radius: 10px;">
                    
                    <!-- CSS-анімація наливання напою (Практикум 12) -->
                    <div class="drink-glass-wrapper">
                        <div class="drink-glass" id="detail-glass">
                            <div class="drink-stream ${liquidClass}"></div>
                            <div class="drink-liquid ${liquidClass}" id="detail-liquid" style="transform: scaleY(0);"></div>
                        </div>
                        <p class="pour-caption">Наповнення келиха: <strong>${Math.round(fillRatio * 100)}%</strong></p>
                        <div class="pour-controls">
                            <button type="button" class="pour-btn" id="replay-pour-btn">🥤 Налити знову</button>
                        </div>
                    </div>
                </div>

                <div>
                    <span class="badge ${drink.badgeClass || 'badge--cocktails'}">${drink.typeText || 'Коктейль'}</span>
                    <h2 style="margin-top: 10px;">${drink.name}</h2>
                    <p style="color: #555; margin-bottom: 16px;">
                        <strong>ID рецепта:</strong> <code>${drink.id}</code> | 
                        <strong>Тип:</strong> ${drink.alcohol ? 'Алкогольний' : 'Безалкогольний'} | 
                        <strong>Час:</strong> ${drink.timeMinutes || 5} хв
                    </p>

                    <h3>Інгредієнти (ingredients)</h3>
                    <ul style="margin: 10px 0 20px 20px; line-height: 1.6;">
                        ${ingredientsHtml}
                    </ul>

                    <h3>Інструкція приготування (instructions)</h3>
                    <p style="line-height: 1.6; background: #f8f9fa; padding: 14px; border-radius: 8px; border-left: 4px solid #E85D04;">
                        ${drink.instructions}
                    </p>
                </div>
            </div>
        </section>
    `;

    // Запуск CSS-анімації «наливання» при відкритті сторінки рецепта
    const triggerPour = () => {
        const glass = document.querySelector('#detail-glass');
        const liquid = document.querySelector('#detail-liquid');
        if (!glass || !liquid) {
            return;
        }
        glass.classList.remove('is-pouring');
        liquid.style.transform = 'scaleY(0)';
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                glass.classList.add('is-pouring');
                liquid.style.transform = `scaleY(${fillRatio})`;
            });
        });
    };

    triggerPour();
    document.querySelector('#replay-pour-btn').addEventListener('click', triggerPour);

    document.querySelector('#detail-save-btn').addEventListener('click', async () => {
        await putCocktailToDB(drink);
        const updated = await getAllCocktailsFromDB();
        saveToLocalStorage(updated);
        const notice = document.querySelector('#detail-notice');
        notice.textContent = `💾 Рецепт «${drink.name}» збережено в IndexedDB!`;
        notice.style.display = 'block';
    });
}


// Сторінка 404 для неіснуючих маршрутів (коли matchRoute() повертає null)
function renderNotFoundView() {
    const appContainer = document.querySelector('#app');
    appContainer.innerHTML = `
        <section style="text-align: center; padding: 48px 20px; background: #fff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08);">
            <h2 style="font-size: 2rem; color: #9D0208; margin-bottom: 12px;">404 — Сторінку не знайдено</h2>
            <p style="color: #555; margin-bottom: 24px;">
                Маршрут <code>${location.hash || '/'}</code> не існує в нашому застосунку.
            </p>
            <a href="#/" data-link style="display: inline-block; padding: 10px 20px; background-color: #E85D04; color: #fff; border-radius: 6px; text-decoration: none; font-weight: 600;">
                🏠 Повернутися на головну
            </a>
        </section>
    `;
}


// Таблиця маршрутів та клієнтський роутер

// Таблиця маршрутів застосунку
const routes = [
    { path: '/', view: renderHomeView },
    { path: '/saved', view: renderSavedView },
    { path: '/cocktails/:id', view: renderCocktailDetailView }
];


// Зіставлення поточного шляху із патернами в routes і витягування динамічних параметрів
function matchRoute(path) {
    const pathParts = path.split('/').filter(Boolean);

    for (const route of routes){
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

        if (isMatch) {
            return { view: route.view, params };
        }
    }

    return null; // Маршрут не знайдено -> сторінка 404
}


// Підсвічування активного пункту в головному меню навігації
function updateActiveNavLink(currentPath) {
    const navHome = document.querySelector('#nav-home');
    const navSaved = document.querySelector('#nav-saved');
    if (navHome){
        navHome.style.textDecoration = currentPath === '/' ? 'underline' : 'none';
    }
    if (navSaved){
        navSaved.style.textDecoration = currentPath === '/saved' ? 'underline' : 'none';
    }
}

// Головна функція маршрутизатора: визначає поточний шлях з location.hash і викликає view
async function router() {
    await ensureStorageInitialized();

    const rawHash = location.hash.slice(1);
    const currentPath = rawHash || '/';

    updateActiveNavLink(currentPath);

    const matched = matchRoute(currentPath);
    if (matched) {
        await matched.view(matched.params);
    } else {
        renderNotFoundView();
    }
}

// Програмний перехід на вказаний маршрут без перезавантаження сторінки
function navigate(href) {
    if (location.hash === href) {
        router();
    } else {
        location.hash = href;
    }
}

// Перехоплення кліків по внутрішніх посиланнях із атрибутом data-link
document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-link]');
    if (!link) {
        return;
    }

    event.preventDefault();
    const href = link.getAttribute('href');
    navigate(href);
});

// Реакція на зміну хешу (включаючи кнопки браузера «Назад» і «Вперед») та завантаження сторінки
window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);