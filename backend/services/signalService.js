const db = require('../db/database');
const util = require('util');
const { getParent } = require('./hierarchyService');

const dbAll = util.promisify(db.all.bind(db));

// A signal is considered weak if:
// - mention_count < 3
// OR
// - confidence < 0.4
// OR
// - last_seen is older than 30 days
const isSignalWeak = (signal) => {
  if (signal.mention_count < 3) return true;
  
  let confValue = parseFloat(signal.confidence);
  if (isNaN(confValue)) {
    if (signal.confidence === 'Low') confValue = 0.3;
    else if (signal.confidence === 'Medium') confValue = 0.6;
    else if (signal.confidence === 'High') confValue = 0.9;
    else confValue = 0.5; // fallback
  }
  if (confValue < 0.4) return true;

  const signalDate = new Date(signal.updated_at);
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  if (signalDate < thirtyDaysAgo) return true;

  return false;
};

const fetchSignalsForArea = async (area_id) => {
  const query = 'SELECT * FROM signals WHERE area_id = ?';
  return await dbAll(query, [area_id]);
};

const getSignals = async (locality_id) => {
  let finalSignals = [];
  
  // 1. Fetch Locality signals (Weight 1.0) — always primary
  const localitySignals = await fetchSignalsForArea(locality_id);
  const strongLocality = localitySignals.filter(s => !isSignalWeak(s));
  // Include strong locality signals at full weight
  finalSignals = finalSignals.concat(strongLocality.map(s => ({ ...s, weight: 1.0 })));

  // 2. Always fetch district signals (Weight 0.7) — they provide broader context
  const parentArea = await getParent(locality_id);
  if (parentArea) {
    if (parentArea.level === 'district') {
      const districtSignals = await fetchSignalsForArea(parentArea.id);
      const strongDistrict = districtSignals.filter(s => !isSignalWeak(s));
      finalSignals = finalSignals.concat(strongDistrict.map(s => ({ ...s, weight: 0.7 })));

      // 3. Always fetch city signals (Weight 0.5) — broadest context
      const cityArea = await getParent(parentArea.id);
      if (cityArea && cityArea.level === 'city') {
        const citySignals = await fetchSignalsForArea(cityArea.id);
        const strongCity = citySignals.filter(s => !isSignalWeak(s));
        finalSignals = finalSignals.concat(strongCity.map(s => ({ ...s, weight: 0.5 })));
      }
    } else if (parentArea.level === 'city') {
       const citySignals = await fetchSignalsForArea(parentArea.id);
       const strongCity = citySignals.filter(s => !isSignalWeak(s));
       finalSignals = finalSignals.concat(strongCity.map(s => ({ ...s, weight: 0.5 })));
    }
  }

  return finalSignals;
};

module.exports = { getSignals, fetchSignalsForArea, isSignalWeak };
