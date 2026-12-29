const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Секретный пароль администратора (проверяется ТОЛЬКО на сервере)
const ADMIN_TOKEN = 'SECRET_ADMIN_TOKEN_10V';
const DATA_FILE = path.join(__dirname, 'data.json');

// Позволяем серверу принимать JSON данные
app.use(express.json());
// Раздаем статику из папки public
app.use(express.static(path.join(__dirname, 'public')));

// --- API ДЛЯ ПОЛУЧЕНИЯ РАСПИСАНИЯ ---
app.get('/api/schedule', (req, res) => {
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка чтения файла данных' });
        }
        try {
            res.json(JSON.parse(data));
        } catch (e) {
            res.status(500).json({ error: 'Файл данных поврежден' });
        }
    });
});

// --- API ДЛЯ СОХРАНЕНИЯ РАСПИСАНИЯ (ТОЛЬКО ДЛЯ АДМИНА) ---
app.post('/api/schedule', (req, res) => {
    const token = req.headers.authorization || (req.body && req.body.token);

    if (token !== ADMIN_TOKEN) {
        return res.status(403).json({ error: 'Доступ запрещен' });
    }

    const { startDate, forceMode, vacationUntil, resumeMode, subjectLinks, scheduleData } = req.body || {};

    if (!scheduleData || typeof scheduleData !== 'object') {
        return res.status(400).json({ error: 'Некорректные данные расписания' });
    }

    const regularModes = ['auto', 'online', 'offline'];
    const cleanData = {
        startDate: startDate || '2026-09-01',
        forceMode: regularModes.includes(forceMode) ? forceMode : 'auto',
        subjectLinks: subjectLinks || {},
        scheduleData
    };
    if (forceMode === 'vacation') {
        const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' });
        const date = new Date(vacationUntil + 'T00:00:00Z');
        if (typeof vacationUntil !== 'string' || isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== vacationUntil || vacationUntil <= today) {
            return res.status(400).json({ error: 'Вкажіть перший день занять після канікул' });
        }
        cleanData.forceMode = 'vacation';
        cleanData.vacationUntil = vacationUntil;
        cleanData.resumeMode = regularModes.includes(resumeMode) ? resumeMode : 'auto';
    }

    fs.writeFile(DATA_FILE, JSON.stringify(cleanData, null, 2) + '\n', 'utf8', (err) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка сохранения файла' });
        }
        res.json({ success: true, message: 'Данные сохранены!' });
    });
});

app.listen(PORT, () => {
    console.log(`✅ Сервер запущен! Открой в браузере: http://localhost:${PORT}`);
});
