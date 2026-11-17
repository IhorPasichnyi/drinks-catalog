// ===================================================
// Каталог рецептів напоїв — Варіант 15
// ===================================================

// ==========================================================================
// Практична робота №10.
/* Було обрано Vue 3, оскільки його легко підключити через CDN без збірки,
    він має простий шаблон, вбудовану систему реактивності та зручну роботу з props. */
// ==========================================================================

// Константа базового URL API TheCocktailDB
const API_BASE_URL = 'https://www.thecocktaildb.com/api/json/v1/1/search.php?s=';

/* --------------------------------------------------------------------------
   Крок 7: функцію ручного рендеру renderDrinks() через createElement та 
   querySelector видалено. Тепер список оновлюється
   декларативно за допомогою Vue-компонента DrinkCard та директиви v-for.
   -------------------------------------------------------------------------- */

// Крок 4: окремий компонент картки напою згідно з варіантом 15
const DrinkCard = {
    props: {
        name: { type: String, required: true },
        type: { type: String, required: true },
        timeMinutes: { type: Number, required: true },
        alcohol: { type: Boolean, required: true },
        badgeClass: { type: String, default: 'badge--coffee' },
        difficulty: { type: String, default: 'Легкий' },
        description: { type: String, default: '' },
        imgSrc: { type: String, default: 'assets/img/cappuccino.jpg' }
    },
    template: `
        <article class="recipe-card" :class="{ 'non-alcoholic': !alcohol }" :data-time="timeMinutes + ' хв'">
            <div class="card-image-wrapper">
                <span class="badge" :class="badgeClass">{{ type }}</span>
                <img :src="imgSrc" :alt="'Напій ' + name">
            </div>
            <div class="card-content">
                <h4>{{ name }}</h4>
                <div class="recipe-meta">
                    <span>⏱️ {{ timeMinutes }} хв</span>
                    <span>•</span>
                    <span>📊 {{ difficulty }}</span>
                </div>
                <p>{{ description }}</p>
            </div>
        </article>
    `
};

// Створення додатку Vue 3
const { createApp } = Vue;

createApp({
    components: {
        DrinkCard
    },
    // Крок 3: перенесення масиву даних у реактивний стан data()
    data() {
        return {
            recipes: [
                { 
                    id: 1,
                    name: 'Класичний капучино', 
                    category: 'coffee', 
                    typeText: 'Кава',
                    badgeClass: 'badge--coffee', 
                    alcohol: false, 
                    timeMinutes: 3, 
                    difficulty: 'Середній',
                    description: 'Ідеальний баланс еспресо та ніжнішої збитої молочної пінки.',
                    imgSrc: 'assets/img/cappuccino.jpg' 
                },
                { 
                    id: 2,
                    name: 'Матча лате', 
                    category: 'tea', 
                    typeText: 'Чай',
                    badgeClass: 'badge--tea', 
                    alcohol: false, 
                    timeMinutes: 5, 
                    difficulty: 'Легкий',
                    description: 'Японський зелений чай із шовковистим молоком.',
                    imgSrc: 'assets/img/matcha.jpg' 
                },
                { 
                    id: 3,
                    name: 'Ягідний смузі', 
                    category: 'smoothies', 
                    typeText: 'Смузі та фреші',
                    badgeClass: 'badge--smoothies', 
                    alcohol: false, 
                    timeMinutes: 5, 
                    difficulty: 'Легкий',
                    description: 'Густий вітамінний напій на основі свіжих лісових ягід та банана.',
                    imgSrc: 'assets/img/berry-smoothie.jpg' 
                },
                { 
                    id: 4,
                    name: 'Безалкогольний Мохіто', 
                    category: 'cocktails', 
                    typeText: 'Коктейлі',
                    badgeClass: 'badge--cocktails', 
                    alcohol: false, 
                    timeMinutes: 7, 
                    difficulty: 'Легкий',
                    description: 'Освіжаючий класичний коктейль з лаймом, м\'ятою та содовою.',
                    imgSrc: 'assets/img/mojito.jpg' 
                },
                { 
                    id: 5,
                    name: 'Піна колада', 
                    category: 'cocktails', 
                    typeText: 'Коктейлі',
                    badgeClass: 'badge--cocktails', 
                    alcohol: true, 
                    timeMinutes: 10, 
                    difficulty: 'Легкий',
                    description: 'Тропічний солодкий коктейль з ананасовим соком, кокосовим молоком та ромом.',
                    imgSrc: 'assets/img/pina-colada.jpg' 
                },
                { 
                    id: 6,
                    name: 'М\'ятно-лаймовий лимонад', 
                    category: 'lemonades', 
                    typeText: 'Лимонади',
                    badgeClass: 'badge--lemonades', 
                    alcohol: false, 
                    timeMinutes: 15, 
                    difficulty: 'Легкий',
                    description: 'Домашній освіжаючий лимонад із листям свіжої м\'яти.',
                    imgSrc: 'assets/img/mint-lime-lemonade.jpg' 
                }
            ],
            // Стан для фільтрів
            onlyNonAlcoholic: false,
            selectedCategory: 'all',

            // Стан для форми додавання
            newRecipeForm: {
                name: '',
                category: 'coffee',
                timeMinutes: 5,
                alcohol: false
            },

            // Стан для API
            apiQuery: 'margarita',
            isLoading: false,
            errorMessage: '',

            categoryMeta: {
                coffee: { typeText: 'Кава', badgeClass: 'badge--coffee' },
                tea: { typeText: 'Чай', badgeClass: 'badge--tea' },
                smoothies: { typeText: 'Смузі та фреші', badgeClass: 'badge--smoothies' },
                cocktails: { typeText: 'Коктейлі', badgeClass: 'badge--cocktails' },
                lemonades: { typeText: 'Лимонади', badgeClass: 'badge--lemonades' }
            }
        };
    },
    // Обчислювані властивості, які автоматично реагують на зміни даних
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
    methods: {
        getRecipesByCategory(categoryName) {
            return this.filteredRecipes.filter(recipe => recipe.category === categoryName);
        },
        // Валідація часу приготування з Практичної 8
        validateTimeInput(event) {
            const input = event.target;
            if (Number(input.value) <= 0) {
                input.setCustomValidity('Час приготування має бути більшим за 0 хв!');
            } else {
                input.setCustomValidity('');
            }
        },
        // Додавання нового рецепта в реактивний масив
        addRecipe() {
            const meta = this.categoryMeta[this.newRecipeForm.category] || { typeText: 'Напій', badgeClass: 'badge--coffee' };
            
            this.recipes.push({
                id: Date.now(), // Унікальний id для :key
                name: this.newRecipeForm.name,
                category: this.newRecipeForm.category,
                typeText: meta.typeText,
                badgeClass: meta.badgeClass,
                alcohol: this.newRecipeForm.alcohol,
                timeMinutes: Number(this.newRecipeForm.timeMinutes),
                difficulty: 'Легкий',
                description: 'Свіжододаний домашній авторський рецепт.',
                imgSrc: 'assets/img/cappuccino.jpg'
            });

            // Очищення форми
            this.newRecipeForm.name = '';
            this.newRecipeForm.timeMinutes = 5;
            this.newRecipeForm.alcohol = false;
        },
        // Завантаження даних з API TheCocktailDB
        async loadCocktailsFromAPI() {
            if (!this.apiQuery)
                return;

            this.isLoading = true;
            this.errorMessage = '';

            try {
                const response = await fetch(`${API_BASE_URL}${encodeURIComponent(this.apiQuery)}`);
                if (!response.ok) {
                    throw new Error(`Сервер відповів кодом: ${response.status}`);
                }

                const data = await response.json();
                if (!data.drinks) {
                    throw new Error('Рецептів за такою назвою не знайдено');
                }

                this.recipes = data.drinks.map((item, index) => {
                    const isNonAlcoholic = item.strAlcoholic === 'Non alcoholic';
                    return {
                        id: item.idDrink || Date.now() + index,
                        name: item.strDrink,
                        category: 'cocktails',
                        typeText: item.strAlcoholic || 'Коктейль',
                        badgeClass: isNonAlcoholic ? 'badge--smoothies' : 'badge--cocktails',
                        alcohol: !isNonAlcoholic,
                        timeMinutes: Math.floor(Math.random() * 8) + 3,
                        difficulty: 'Середній',
                        description: item.strInstructions ? item.strInstructions.slice(0, 100) + '...' : 'Смачний рецепт напою.',
                        imgSrc: item.strDrinkThumb
                    };
                });

                this.selectedCategory = 'all';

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