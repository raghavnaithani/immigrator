const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    db.serialize(() => {
      db.run(`CREATE TABLE IF NOT EXISTS areas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        normalized_name TEXT,
        level TEXT,
        parent_id INTEGER,
        city TEXT,
        state TEXT,
        country TEXT,
        lat REAL,
        lng REAL,
        FOREIGN KEY(parent_id) REFERENCES areas(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS scores (
        area_id INTEGER PRIMARY KEY,
        safety REAL,
        cost REAL,
        infrastructure REAL,
        sentiment REAL,
        overall REAL,
        confidence TEXT,
        FOREIGN KEY(area_id) REFERENCES areas(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS cost_data (
        area_id INTEGER PRIMARY KEY,
        avg_rent INTEGER,
        trend TEXT,
        overpay_index INTEGER,
        FOREIGN KEY(area_id) REFERENCES areas(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        area_id INTEGER,
        text TEXT,
        water_score INTEGER,
        safety_score INTEGER,
        sentiment TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(area_id) REFERENCES areas(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS knowledge_base (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        area_id INTEGER,
        level TEXT,
        category TEXT,
        user_type TEXT,
        content TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(area_id) REFERENCES areas(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS signals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        area_id INTEGER,
        level TEXT,
        signal_name TEXT,
        mention_count INTEGER,
        confidence TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(area_id) REFERENCES areas(id)
      )`);
    });
  }
});

module.exports = db;
