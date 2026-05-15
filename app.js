const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const cors = require('cors');

const indexRouter = require('./routes/index');
const usersRouter = require('./routes/users');
const apiRouter = require('./routes/api');
const authRouter = require('./routes/auth');
const { initialize } = require('./db');

const app = express();

// ── CORS : autorise le front-end Next.js à appeler l'API ──
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:3001',
    'https://kasa.vercel.app',
    'https://kasa-vercel-omega.vercel.app',
    'https://kasa-vercel-liejhcm2x-aboukrim-fullstack-26s-projects.vercel.app',
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// ── Initialisation DB sécurisée ──
let dbPromise = null;

function getDb() {
  if (app.locals.db) {
    return Promise.resolve(app.locals.db);
  }

  if (!dbPromise) {
    dbPromise = initialize()
      .then((db) => {
        app.locals.db = db;
        console.log('Database initialized');
        return db;
      })
      .catch((err) => {
        console.error('Database initialization failed:', err);
        throw err;
      });
  }

  return dbPromise;
}

// Middleware qui garantit que la DB est prête avant les routes API/Auth/Users
async function requireDb(req, res, next) {
  try {
    const db = await getDb();
    req.db = db;
    req.app.locals.db = db;
    next();
  } catch (err) {
    console.error('Database not ready:', err);

    res.status(503).json({
      error: 'Database not ready',
      details: process.env.NODE_ENV !== 'production' ? err.message : undefined,
    });
  }
}

// Route publique sans DB obligatoire
app.use('/', indexRouter);

// Routes qui ont besoin de la DB
app.use('/users', requireDb, usersRouter);
app.use('/api', requireDb, apiRouter);
app.use('/auth', requireDb, authRouter);

module.exports = app;
