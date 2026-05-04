const express = require('express');
const router = express.Router();
const { getVectorStore } = require('../services/aiService');
const { ChatGroq } = require('@langchain/groq');

router.post('/', async (req, res) => {
  const { areaId, areaName, message, history } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  try {
    if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'dummy-key') {
      return res.json({ reply: "⚠️ **Error:** `GROQ_API_KEY` is missing." });
    }

    const llm = new ChatGroq({
      apiKey: process.env.GROQ_API_KEY,
      model: 'llama-3.1-8b-instant',
      temperature: 0.5
    });

    const store = await getVectorStore();
    const query = `${message} regarding ${areaName}`;
    const results = await store.similaritySearch(query, 3);
    const context = results.map(r => r.pageContent).join('\n\n');

    const formattedHistory = (history || []).map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`).join('\n');

    const prompt = `You are Immigrator's AI relocation assistant. You are currently helping a user who is looking at ${areaName}.
Use the provided context to answer their question. If the context does not contain the answer, use your general knowledge but mention that it's a general assumption. Be concise and helpful.

Context about ${areaName}:
${context}

Chat History:
${formattedHistory}

User: ${message}
Assistant:`;

    const response = await llm.invoke(prompt);
    res.json({ reply: response.content });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
