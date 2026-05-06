const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { generateInsight, generateComparison, generateContextInsight } = require('../services/aiService');
const { getContextualInsights } = require('../services/contextService');

// GET /api/areas - Search areas
router.get('/', (req, res) => {
  const { query } = req.query;
  let sql = 'SELECT * FROM areas';
  let params = [];
  
  if (query) {
    sql += ' WHERE name LIKE ? OR city LIKE ?';
    params = [`%${query}%`, `%${query}%`];
  }
  
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

const { parseLocation } = require('../services/locationService');
const { ensureHierarchy } = require('../services/hierarchyService');

// POST /api/areas/find-or-create
router.post('/find-or-create', async (req, res) => {
  try {
    const { lat, lng } = req.body;
    if (!lat || !lng) return res.status(400).json({ error: 'Missing lat or lng' });

    // 1. Parse location via Nominatim to get strict hierarchy
    const locationObj = await parseLocation(lat, lng);
    if (!locationObj) {
      return res.status(400).json({ error: 'Could not resolve location coordinates.' });
    }

    // 2. Build or fetch the hierarchy in the database
    const hierarchyResult = await ensureHierarchy(locationObj);
    if (!hierarchyResult || !hierarchyResult.locality_id) {
      return res.status(500).json({ error: 'Failed to build location hierarchy.' });
    }

    // 3. Return the deepest node's ID back to the frontend
    res.json({ 
      id: hierarchyResult.locality_id, 
      chain: hierarchyResult.full_chain_ids,
      isNew: true // We can assume it's created or fetched, frontend just needs ID
    });
  } catch (err) {
    console.error("Find-or-create Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/areas/:id - Get specific area details with scores and cost
router.get('/:id', (req, res) => {
  const id = req.params.id;
  const sql = `
    SELECT a.*, 
           s.safety, s.cost as cost_score, s.infrastructure, s.sentiment, s.overall, s.confidence,
           c.avg_rent, c.trend, c.overpay_index
    FROM areas a
    LEFT JOIN scores s ON a.id = s.area_id
    LEFT JOIN cost_data c ON a.id = c.area_id
    WHERE a.id = ?
  `;
  
  db.get(sql, [id], async (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Area not found' });
    
    // Add Cost Prediction logic
    if (row.avg_rent && row.trend) {
      let multiplier = 1.03;
      if (row.trend === 'Overpriced') multiplier = 0.98;
      else if (row.trend === 'Cheap') multiplier = 1.08;
      row.predicted_rent_1yr = Math.round(row.avg_rent * multiplier);
    }

    // Context-aware scoring adjustment
    try {
      const contextData = await getContextualInsights(parseInt(id));
      if (contextData && row.overall) {
        let adjustment = 0;
        
        // District negative signals → negative adjustment
        const districtNeg = contextData.district.signals.filter(s => {
          const name = (s.signal_name || s.signal || '').toLowerCase();
          return name.includes('crime') || name.includes('unsafe') || name.includes('gang')
            || name.includes('violence') || name.includes('scam') || name.includes('theft')
            || name.includes('mugging') || name.includes('shooting') || name.includes('robbery');
        });
        if (districtNeg.length >= 5) adjustment -= 1.0;
        else if (districtNeg.length >= 2) adjustment -= 0.5;
        
        // State knowledge exists → stability bonus
        if (Object.keys(contextData.state.knowledge).length > 0) adjustment += 0.5;

        row.context_adjustment = adjustment;
        row.adjusted_overall = parseFloat(Math.max(0, Math.min(10, row.overall + adjustment)).toFixed(1));
      }
    } catch (e) {
      // Context adjustment is optional — don't break the response
      console.error('Context adjustment error:', e.message);
    }

    res.json(row);
  });
});

// GET /api/areas/:id/reviews - Get reviews for an area
router.get('/:id/reviews', (req, res) => {
  const id = req.params.id;
  db.all('SELECT * FROM reviews WHERE area_id = ? ORDER BY created_at DESC', [id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// POST /api/areas/:id/reviews - Add a review
router.post('/:id/reviews', (req, res) => {
  const id = req.params.id;
  const { text, water_score, safety_score, sentiment } = req.body;
  
  const sql = 'INSERT INTO reviews (area_id, text, water_score, safety_score, sentiment) VALUES (?, ?, ?, ?, ?)';
  db.run(sql, [id, text, water_score, safety_score, sentiment], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, message: 'Review added successfully' });
  });
});

// POST /api/areas/compare - Compare multiple areas
router.post('/compare', (req, res) => {
  const { areaIds } = req.body;
  if (!areaIds || !Array.isArray(areaIds) || areaIds.length < 2) {
    return res.status(400).json({ error: 'Please provide at least 2 area IDs to compare' });
  }

  const placeholders = areaIds.map(() => '?').join(',');
  const sql = `
    SELECT a.*, 
           s.safety, s.cost as cost_score, s.infrastructure, s.sentiment, s.overall, s.confidence,
           c.avg_rent, c.trend, c.overpay_index
    FROM areas a
    LEFT JOIN scores s ON a.id = s.area_id
    LEFT JOIN cost_data c ON a.id = c.area_id
    WHERE a.id IN (${placeholders})
  `;
  
  db.all(sql, areaIds, async (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length < 2) return res.status(404).json({ error: 'Some areas not found' });
    
    try {
      const summary = await generateComparison(rows);
      res.json({ areas: rows, aiSummary: summary });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

// --- V1 RAG ENDPOINTS ---

// GET /api/areas/:id/risk-summary
router.get('/:id/risk-summary', (req, res) => {
  const id = req.params.id;
  db.get('SELECT name FROM areas WHERE id = ?', [id], async (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Area not found' });
    try {
      const summary = await generateInsight(id, row.name, 'Risk Summary');
      res.json({ content: summary });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

// GET /api/areas/:id/culture
router.get('/:id/culture', (req, res) => {
  const id = req.params.id;
  db.get('SELECT name FROM areas WHERE id = ?', [id], async (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Area not found' });
    try {
      const culture = await generateInsight(id, row.name, 'Culture');
      res.json({ content: culture });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

// GET /api/areas/:id/laws
router.get('/:id/laws', (req, res) => {
  const id = req.params.id;
  const userType = req.query.userType;
  db.get('SELECT name FROM areas WHERE id = ?', [id], async (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Area not found' });
    try {
      const laws = await generateInsight(id, row.name, 'Laws', userType);
      res.json({ content: laws });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

// GET /api/areas/:id/explain
router.get('/:id/explain', (req, res) => {
  const id = req.params.id;
  db.get('SELECT name FROM areas WHERE id = ?', [id], async (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Area not found' });
    try {
      const explanation = await generateInsight(id, row.name, 'Explanation');
      res.json({ content: explanation });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

// GET /api/areas/:id/hidden-risks
router.get('/:id/hidden-risks', (req, res) => {
  const id = req.params.id;
  db.get('SELECT name FROM areas WHERE id = ?', [id], async (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Area not found' });
    try {
      const risks = await generateInsight(id, row.name, 'Hidden Risks');
      res.json({ content: risks });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

// GET /api/areas/:id/context — Multi-level contextual intelligence
router.get('/:id/context', (req, res) => {
  const id = req.params.id;
  db.get('SELECT name FROM areas WHERE id = ?', [id], async (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Area not found' });
    try {
      const contextData = await getContextualInsights(parseInt(id));
      if (!contextData) {
        return res.status(404).json({ error: 'Could not build context for this area.' });
      }
      const insight = await generateContextInsight(contextData, row.name);
      res.json(insight);
    } catch (error) {
      console.error('Context endpoint error:', error);
      res.status(500).json({ error: error.message });
    }
  });
});

module.exports = router;
