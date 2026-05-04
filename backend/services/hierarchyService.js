const db = require('../db/database');
const util = require('util');

const dbRun = util.promisify(db.run.bind(db));
const dbGet = util.promisify(db.get.bind(db));
const dbAll = util.promisify(db.all.bind(db));

// Core function to find or create a location at a specific level
const findOrCreateLevel = async (name, normalized_name, level, parent_id, lat, lng) => {
  if (!normalized_name) return null; // Skip if this level doesn't exist

  // For finding, parent_id can be null at the country level.
  let query = 'SELECT id FROM areas WHERE normalized_name = ? AND level = ?';
  let params = [normalized_name, level];

  if (parent_id) {
    query += ' AND parent_id = ?';
    params.push(parent_id);
  } else {
    query += ' AND parent_id IS NULL';
  }

  const row = await dbGet(query, params);
  
  if (row) {
    return row.id;
  }

  // If not found, create it
  const insertId = await new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO areas (name, normalized_name, level, parent_id, lat, lng) VALUES (?, ?, ?, ?, ?, ?)',
      [name, normalized_name, level, parent_id || null, lat, lng],
      function (err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });

  // Since we're creating a new area, let's also give it basic synthetic scores/cost
  const safe = (Math.random() * 4 + 6).toFixed(1);
  const cost = (Math.random() * 4 + 5).toFixed(1);
  const infra = (Math.random() * 4 + 6).toFixed(1);
  const overall = ((parseFloat(safe) + parseFloat(cost) + parseFloat(infra)) / 3).toFixed(1);
  
  await dbRun('INSERT INTO scores (area_id, safety, cost, infrastructure, sentiment, overall, confidence) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [insertId, safe, cost, infra, 7.0, overall, 'Low']);

  const rent = Math.floor(Math.random() * 2000 + 1000);
  await dbRun('INSERT INTO cost_data (area_id, avg_rent, trend, overpay_index) VALUES (?, ?, ?, ?)',
    [insertId, rent, 'Stable', 0]);

  return insertId;
};

const ensureHierarchy = async (locationObj) => {
  if (!locationObj) return null;
  const { country, state, city, district, locality, lat, lng } = locationObj;

  const chain_ids = {};

  // 1. Country
  const countryId = await findOrCreateLevel(country.name, country.normalized_name, 'country', null, lat, lng);
  if (countryId) chain_ids.country = countryId;

  // 2. State
  let stateId = null;
  if (countryId && state && state.normalized_name) {
    stateId = await findOrCreateLevel(state.name, state.normalized_name, 'state', countryId, lat, lng);
    chain_ids.state = stateId;
  }

  // 3. City
  let cityId = null;
  const cityParent = stateId || countryId; 
  if (cityParent && city && city.normalized_name) {
    cityId = await findOrCreateLevel(city.name, city.normalized_name, 'city', cityParent, lat, lng);
    chain_ids.city = cityId;
  }

  // 4. District
  let districtId = null;
  const distParent = cityId || stateId || countryId;
  if (distParent && district && district.normalized_name) {
    districtId = await findOrCreateLevel(district.name, district.normalized_name, 'district', distParent, lat, lng);
    chain_ids.district = districtId;
  }

  // 5. Locality
  let localityId = null;
  const locParent = districtId || cityId || stateId || countryId;
  if (locParent && locality && locality.normalized_name) {
    localityId = await findOrCreateLevel(locality.name, locality.normalized_name, 'locality', locParent, lat, lng);
    chain_ids.locality = localityId;
  }

  // The lowest available level is the target ID
  const lowest_id = localityId || districtId || cityId || stateId || countryId;

  return {
    locality_id: lowest_id, // We just call it locality_id as the deepest node
    full_chain_ids: chain_ids
  };
};

// Hierarchy Helpers
const getLocationChain = async (area_id) => {
  const chain = [];
  let currentId = area_id;
  while (currentId) {
    const row = await dbGet('SELECT id, name, level, parent_id FROM areas WHERE id = ?', [currentId]);
    if (!row) break;
    chain.unshift(row); // Add to beginning to get top-down order
    currentId = row.parent_id;
  }
  return chain; // e.g. [{level: 'country'}, {level: 'state'}, ...]
};

const getParent = async (area_id) => {
  const row = await dbGet('SELECT parent_id FROM areas WHERE id = ?', [area_id]);
  if (!row || !row.parent_id) return null;
  return await dbGet('SELECT id, name, level, parent_id FROM areas WHERE id = ?', [row.parent_id]);
};

const getLevel = async (area_id) => {
  const row = await dbGet('SELECT level FROM areas WHERE id = ?', [area_id]);
  return row ? row.level : null;
};

module.exports = { ensureHierarchy, getLocationChain, getParent, getLevel };
