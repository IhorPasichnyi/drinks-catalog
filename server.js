const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Завантаження локального набору рецептів із JSON-файлу
const cocktailsFilePath = path.join(__dirname, 'data', 'cocktails.json');
let cocktailsData = [];

try {
    const rawData = fs.readFileSync(cocktailsFilePath, 'utf-8');
    cocktailsData = JSON.parse(rawData);
} catch (error) {
    console.error('Помилка читання data/cocktails.json:', error.message);
}

// Роздача статичних файлів застосунку (index.html, css/, js/, assets/)
app.use(express.static(__dirname));

/* Ендпоінт 1: GET /api/cocktails?search=...
   Повертає весь список або відфільтровані за query-параметром search рецепти */
app.get('/api/cocktails', (req, res) => {
    const searchQuery = (req.query.search || '').trim().toLowerCase();

    if (!searchQuery) {
        return res.status(200).json({ drinks: cocktailsData });
    }

    const filtered = cocktailsData.filter((drink) => {
        const matchName = drink.name.toLowerCase().includes(searchQuery);
        const matchIngredients = Array.isArray(drink.ingredients)
            && drink.ingredients.some((ing) => ing.toLowerCase().includes(searchQuery));
        return matchName || matchIngredients;
    });

    return res.status(200).json({ drinks: filtered });
});

/* Ендпоінт 2: GET /api/cocktails/:id
   Повертає один рецепт за його id або код 404, якщо рецепт не знайдено */
app.get('/api/cocktails/:id', (req, res) => {
    const requestedId = String(req.params.id);
    const foundDrink = cocktailsData.find((item) => String(item.id) === requestedId);

    if (!foundDrink) {
        return res.status(404).json({
            error: `Рецепт із ідентифікатором "${requestedId}" не знайдено`
        });
    }

    return res.status(200).json({ drink: foundDrink });
});

// Обробка неіснуючих API-маршрутів (повертає 404 у форматі JSON)
app.use('/api/', (req, res) => {
    res.status(404).json({ error: 'API ендпоінт не знайдено' });
});

app.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
    console.log(`Ендпоінт пошуку: http://localhost:${PORT}/api/cocktails?search=margarita`);
    console.log(`Ендпоінт деталей: http://localhost:${PORT}/api/cocktails/11007`);
});