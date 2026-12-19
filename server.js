// ===================================================
// Додаткове завдання
// ===================================================

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// 1. Вимкнення заголовка X-Powered-By (приховуємо інформацію про Express)
app.disable('x-powered-by');

// 2. Middleware для заголовків безпеки (nosniff та CSP)
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
        'Content-Security-Policy',
        [
            "default-src 'self'",
            "script-src 'self' 'unsafe-eval'",
            "style-src 'self'",
            "img-src 'self' data: https:",
            "connect-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "frame-ancestors 'none'"
        ].join('; ')
    );
    next();
});

// Завантаження локального набору рецептів (лежить поза public/, недоступний із браузера)
const cocktailsFilePath = path.join(__dirname, 'data', 'cocktails.json');
let cocktailsData = [];

try{
    const rawData = fs.readFileSync(cocktailsFilePath, 'utf-8');
    cocktailsData = JSON.parse(rawData);
} catch (error){
    console.error('Помилка читання data/cocktails.json:', error.message);
}

// 3. Обмеження роздачі статичних файлів виключно текою public/
app.use(express.static(path.join(__dirname, 'public')));

/*
  GET /api/cocktails?search=...
  Коректна обробка HTTP Parameter Pollution (?search=a&search=b -> 400 Bad Request)
*/
app.get('/api/cocktails', (req, res) => {
    const rawSearch = req.query.search;

    // Якщо параметр search передано кілька разів, Express перетворює його на масив
    if (Array.isArray(rawSearch)){
        return res.status(400).json({
            error: 'Параметр search має передаватися лише один раз (отримано масив значень).'
        });
    }

    if (rawSearch !== undefined && typeof rawSearch !== 'string') {
        return res.status(400).json({
            error: 'Параметр search має бути рядком.'
        });
    }

    const searchQuery = (rawSearch || '').trim().toLowerCase();

    if (!searchQuery){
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

// GET /api/cocktails/:id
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

// Обробка неіснуючих API-маршрутів (Express 5-сумісний синтаксис)
app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API ендпоінт не знайдено' });
});

app.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
});