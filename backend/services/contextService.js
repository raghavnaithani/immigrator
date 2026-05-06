const { getLocationChain } = require('./hierarchyService');
const { getSignals } = require('./signalService');
const { groupSignalsByLevel, computeImportance } = require('./aiService');
const db = require('../db/database');
const util = require('util');

const dbGet = util.promisify(db.get.bind(db));

// Fetch cached knowledge for a specific area+category
const getKnowledgeForArea = async (areaId, category) => {
  const query = `SELECT content, updated_at FROM knowledge_base WHERE area_id = ? AND category = ? ORDER BY updated_at DESC LIMIT 1`;
  const row = await dbGet(query, [areaId, category]);
  if (!row) return null;

  const now = new Date();
  const updatedDate = new Date(row.updated_at);
  const diffDays = (now - updatedDate) / (1000 * 60 * 60 * 24);
  if (diffDays > 30) return null; // expired
  return row.content;
};

const getContextualInsights = async (area_id) => {
  // 1. Get hierarchy chain
  const chain = await getLocationChain(area_id);
  if (!chain || chain.length === 0) return null;

  const stateNode = chain.find(c => c.level === 'state');
  const cityNode = chain.find(c => c.level === 'city');

  // 2. Fetch signals (already weighted by signalService)
  const signals = await getSignals(area_id);

  // 3. Group by level + cap
  const grouped = groupSignalsByLevel(signals);

  // 4. Compute importance (deterministic math)
  const importance = computeImportance(grouped);

  // 5. Fetch state-level knowledge (laws, culture)
  let stateKnowledge = {};
  if (stateNode) {
    const laws = await getKnowledgeForArea(stateNode.id, 'Laws');
    if (laws) stateKnowledge.laws = laws;
  }
  if (cityNode) {
    const culture = await getKnowledgeForArea(cityNode.id, 'Culture');
    if (culture) stateKnowledge.culture = culture;
  }

  // 6. Compute confidence (deterministic)
  const confidence = parseFloat((
    (grouped.locality.length > 0 ? 0.5 : 0) +
    (grouped.district.length > 0 ? 0.3 : 0) +
    (Object.keys(stateKnowledge).length > 0 ? 0.2 : 0)
  ).toFixed(2));

  // 7. Build the isolated contextData structure
  return {
    locality: {
      signals: grouped.locality,
      importance: importance.locality
    },
    district: {
      signals: grouped.district,
      importance: importance.district
    },
    state: {
      knowledge: stateKnowledge,
      importance: importance.city // city weight maps to state background
    },
    confidence,
    chain: chain.map(c => ({ level: c.level, name: c.name, id: c.id }))
  };
};

module.exports = { getContextualInsights };
