const express = require('express');
const router = express.Router();
const { generateChecklist } = require('../services/aiService');

router.post('/', async (req, res) => {
  const { country, purpose } = req.body;
  if (!country || !purpose) return res.status(400).json({ error: 'Country and purpose are required' });

  try {
    const checklist = await generateChecklist(country, purpose);
    res.json({ content: checklist });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
