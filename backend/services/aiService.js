const { Embeddings } = require('@langchain/core/embeddings');
const { pipeline } = require('@xenova/transformers');
const { HNSWLib } = require('@langchain/community/vectorstores/hnswlib');
const { ChatGroq } = require('@langchain/groq');
const path = require('path');
const fs = require('fs');

class LocalEmbeddings extends Embeddings {
  constructor() {
    super({});
    this.modelName = 'Xenova/all-MiniLM-L6-v2';
    this.pipelinePromise = pipeline('feature-extraction', this.modelName);
  }

  async embedDocuments(texts) {
    const pipe = await this.pipelinePromise;
    const embeddings = [];
    for (const text of texts) {
      const output = await pipe(text, { pooling: 'mean', normalize: true });
      embeddings.push(Array.from(output.data));
    }
    return embeddings;
  }

  async embedQuery(text) {
    const docs = await this.embedDocuments([text]);
    return docs[0];
  }
}

const embeddings = new LocalEmbeddings();
const vectorStorePath = path.resolve(__dirname, '../db/vectorstore');

let vectorStore;
let vectorStorePromise = null;

const getVectorStore = async () => {
  if (vectorStore) return vectorStore;
  if (vectorStorePromise) return vectorStorePromise;
  
  vectorStorePromise = (async () => {
    if (fs.existsSync(vectorStorePath)) {
      try {
        const store = await HNSWLib.load(vectorStorePath, embeddings);
        console.log('Loaded HNSWLib vector store.');
        return store;
      } catch (err) {
        console.error('Failed to load vector store:', err);
        return await HNSWLib.fromTexts(['Initial system startup.'], [{ type: 'system' }], embeddings);
      }
    } else {
      const store = await HNSWLib.fromTexts(['Initial system startup.'], [{ type: 'system' }], embeddings);
      await store.save(vectorStorePath);
      return store;
    }
  })();

  vectorStore = await vectorStorePromise;
  return vectorStore;
};

const getLLM = () => {
  if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'dummy-key') {
    return null;
  }
  return new ChatGroq({
    apiKey: process.env.GROQ_API_KEY,
    model: 'llama-3.1-8b-instant',
    temperature: 0.2
  });
};

const db = require('../db/database');
const util = require('util');
const { getParent, getLevel } = require('./hierarchyService');
const { getSignals } = require('./signalService');

const dbRun = util.promisify(db.run.bind(db));
const dbGet = util.promisify(db.get.bind(db));

// Knowledge Base Helpers
const getCachedKnowledge = async (areaId, category, userType = null) => {
  let currentId = areaId;
  while (currentId) {
    const query = `SELECT content, updated_at FROM knowledge_base WHERE area_id = ? AND category = ? AND (user_type = ? OR user_type IS NULL) ORDER BY updated_at DESC LIMIT 1`;
    const row = await dbGet(query, [currentId, category, userType]);
    
    if (row) {
      const now = new Date();
      const updatedDate = new Date(row.updated_at);
      const diffDays = (now - updatedDate) / (1000 * 60 * 60 * 24);
      
      const isStable = category === 'Laws' || category === 'Culture' || category === 'Explanation';
      const ttl = isStable ? 30 : 7;

      if (diffDays <= ttl) {
        return row.content;
      }
    }
    
    const parentRow = await getParent(currentId);
    if (!parentRow) break;
    currentId = parentRow.id;
  }
  
  return null;
};

const saveCachedKnowledge = async (areaId, category, userType, content) => {
  const level = await getLevel(areaId);
  await dbRun(
    `INSERT INTO knowledge_base (area_id, level, category, user_type, content, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    [areaId, level, category, userType, content]
  );
};

// Group signals by their source level for the LLM
// Cap each level to top 10 signals (by mention_count) to prevent volume bias
const groupSignalsByLevel = (signals) => {
  const grouped = { locality: [], district: [], city: [] };
  for (const s of signals) {
    if (s.weight === 1.0) grouped.locality.push(s);
    else if (s.weight === 0.7) grouped.district.push(s);
    else if (s.weight === 0.5) grouped.city.push(s);
  }
  // Sort each level by mention_count descending, keep top 10
  const cap = (arr) => arr.sort((a, b) => (b.mention_count || b.mentions || 0) - (a.mention_count || a.mentions || 0)).slice(0, 10);
  grouped.locality = cap(grouped.locality);
  grouped.district = cap(grouped.district);
  grouped.city = cap(grouped.city);
  return grouped;
};

// Programmatic weight enforcement — math decides importance, not the LLM
const computeImportance = (grouped) => {
  const parseConf = (s) => {
    let c = parseFloat(s.confidence);
    if (isNaN(c)) {
      if (s.confidence === 'High') c = 0.9;
      else if (s.confidence === 'Medium') c = 0.6;
      else if (s.confidence === 'Low') c = 0.3;
      else c = 0.5;
    }
    return c;
  };

  const localityScore = grouped.locality.reduce((sum, s) => sum + parseConf(s) * 1.0, 0);
  const districtScore = grouped.district.reduce((sum, s) => sum + parseConf(s) * 0.7, 0);
  const cityScore = grouped.city.reduce((sum, s) => sum + parseConf(s) * 0.5, 0);

  const total = localityScore + districtScore + cityScore;
  if (total === 0) {
    return { locality: 0, district: 0, city: 0 };
  }

  return {
    locality: parseFloat((localityScore / total).toFixed(2)),
    district: parseFloat((districtScore / total).toFixed(2)),
    city: parseFloat((cityScore / total).toFixed(2))
  };
};

// Signal Extraction Layer
const formatWithLLM = async (llm, areaName, topic, signalsData) => {
  const grouped = groupSignalsByLevel(signalsData);
  const importance = computeImportance(grouped);

  const prompt = `You are a STRICT data formatter. You ONLY format the structured data provided below into markdown. You are formatting a ${topic} report for ${areaName}.

ABSOLUTE RULES:
1. DO NOT invent ANY facts. DO NOT use your training data. DO NOT add external knowledge.
2. If a level has NO signals, write EXACTLY: "Insufficient data available for this level."
3. If ALL levels have no signals, write: "⚠️ Insufficient data to generate a ${topic}. More user reports are needed."
4. Use nuanced phrasing ONLY when signals exist (e.g. "Many users reported...", "Some users mentioned...").
5. If signals CONTRADICT between levels, you MUST explicitly surface this: "Note: Local signals suggest X, but broader district data indicates Y."
6. Use the IMPORTANCE SCORES below to guide your interpretation. These are pre-computed mathematically and are FINAL — do NOT override them:
   - Locality importance: ${importance.locality} — this defines the PRIMARY narrative in your final_summary
   - District importance: ${importance.district} — this MODIFIES but does NOT override locality unless importance is close (within 0.1)
   - City importance: ${importance.city} — broad background context ONLY
   Do NOT infer importance from the number of signals. The math has already decided.

Return EXACTLY a valid JSON object with this structure (no markdown fences, no extra text):
{
  "locality": { "summary": "markdown string" },
  "district": { "summary": "markdown string" },
  "state": { "summary": "markdown string" },
  "final_summary": "markdown string"
}

--- STRUCTURED DATA (THIS IS YOUR ONLY SOURCE OF TRUTH) ---
LOCALITY SIGNALS (importance: ${importance.locality}): ${JSON.stringify(grouped.locality)}
DISTRICT SIGNALS (importance: ${importance.district}): ${JSON.stringify(grouped.district)}
CITY SIGNALS (importance: ${importance.city}): ${JSON.stringify(grouped.city)}
--- END DATA ---
`;

  const response = await llm.invoke(prompt);
  try {
     let raw = response.content.replace(/```json/g, '').replace(/```/g, '').trim();
     const start = raw.indexOf('{');
     if (start === -1) throw new Error('No JSON object found');
     let depth = 0;
     let end = -1;
     for (let i = start; i < raw.length; i++) {
       if (raw[i] === '{') depth++;
       else if (raw[i] === '}') depth--;
       if (depth === 0) { end = i; break; }
     }
     if (end === -1) throw new Error('Unbalanced JSON');
     const jsonStr = raw.substring(start, end + 1);
     const obj = JSON.parse(jsonStr);
     return JSON.stringify(obj);
  } catch (e) {
     console.error("LLM failed to format JSON:", e.message);
     return JSON.stringify({ final_summary: response.content });
  }
};

const generateInsight = async (areaId, areaName, topic, userType = null) => {
  const llm = getLLM();
  if (!llm) {
    return JSON.stringify({ final_summary: "⚠️ **Error:** `GROQ_API_KEY` is missing." });
  }

  const cached = await getCachedKnowledge(areaId, topic, userType);
  if (cached) {
    console.log(`[CACHE HIT] Loaded ${topic} for area ${areaId} from memory.`);
    return cached;
  }

  console.log(`[CACHE MISS] Generating ${topic} for area ${areaId}`);
  
  const hierarchicalSignals = await getSignals(areaId);
  
  // For Risk topics: if no signals exist in DB, extract them first via LLM
  if (topic === 'Risk Summary' || topic === 'Hidden Risks') {
    if (hierarchicalSignals.length === 0) {
      const store = await getVectorStore();
      const queryStr = `${topic} in ${areaName}`;
      const results = await store.similaritySearch(queryStr, 5);
      const context = results.map(r => r.pageContent).join('\n\n');

      const extractPrompt = `Extract a JSON array of signals from these reviews about ${areaName}. 
Focus on ${topic}. Format EXACTLY as: [{"signal": "issue name", "mentions": 5, "confidence": "Low|Medium|High"}].
If there is NO relevant data, return an empty array: []
Context: ${context}`;
      const extRes = await llm.invoke(extractPrompt);
      try {
        const jsonStr = extRes.content.replace(/```json/g, '').replace(/```/g, '').trim();
        const extracted = JSON.parse(jsonStr);
        const level = await getLevel(areaId);
        for (const s of extracted) {
           await dbRun(`INSERT INTO signals (area_id, level, signal_name, mention_count, confidence) VALUES (?, ?, ?, ?, ?)`,
             [areaId, level, s.signal, s.mentions, s.confidence]);
           hierarchicalSignals.push({...s, weight: 1.0});
        }
      } catch(e) {
        console.error("Signal extraction parse error:", e.message);
      }
    }
  }

  // Format the signals — the LLM receives ONLY structured signal data, no raw context
  const formattedOutput = await formatWithLLM(llm, areaName, topic, hierarchicalSignals);

  await saveCachedKnowledge(areaId, topic, userType, formattedOutput);
  
  return formattedOutput;
};

const generateComparison = async (areas) => {
  const llm = getLLM();
  if (!llm) {
    return "⚠️ **Error:** `GROQ_API_KEY` is missing.";
  }

  const store = await getVectorStore();
  
  let context = '';
  const names = areas.map(a => a.name).join(' and ');
  
  for (const area of areas) {
    const query = `General review, risk, culture, and cost of ${area.name}`;
    const results = await store.similaritySearch(query, 4);
    context += `\n\nData for ${area.name}:\n` + results.map(r => r.pageContent).join('\n');
  }

  const prompt = `You are an AI relocation assistant comparing ${names}.
Using the context below, generate a comparative summary focusing on Cost, Risk, and Lifestyle.
Be direct, helpful, and objective. Format the response in Markdown.
Context:
${context}`;

  const response = await llm.invoke(prompt);
  return response.content;
};

const generateChecklist = async (country, purpose) => {
  const llm = getLLM();
  if (!llm) {
    return "⚠️ **Error:** `GROQ_API_KEY` is missing.";
  }

  const prompt = `You are an expert relocation consultant. Create a detailed, step-by-step moving checklist for someone moving to ${country} for the purpose of being a ${purpose}.
Include:
1. Required documents (visas, permits, etc.)
2. Timeline-based steps (e.g., 3 months before, 1 month before, upon arrival)
3. Key things to consider specific to ${country} for a ${purpose}.
Format your output cleanly in Markdown using standard bullet points or checkboxes.`;

  const response = await llm.invoke(prompt);
  return response.content;
};

const generateContextInsight = async (contextData, areaName) => {
  const llm = getLLM();
  if (!llm) {
    return {
      locality_insight: "⚠️ GROQ_API_KEY is missing.",
      district_context: "⚠️ GROQ_API_KEY is missing.",
      state_context: "⚠️ GROQ_API_KEY is missing.",
      final_interpretation: "⚠️ GROQ_API_KEY is missing.",
      confidence: 0
    };
  }

  const prompt = `You are an analysis engine. You are given structured signals at three levels for ${areaName}.
Your job is to format ONLY the provided data. DO NOT invent facts. DO NOT use training data.

INPUT LEVELS:
1. LOCALITY (PRIMARY — importance: ${contextData.locality.importance})
   Signals: ${JSON.stringify(contextData.locality.signals)}

2. DISTRICT (SUPPLEMENTARY — importance: ${contextData.district.importance})
   Signals: ${JSON.stringify(contextData.district.signals)}

3. STATE (BACKGROUND — importance: ${contextData.state.importance})
   Knowledge: ${JSON.stringify(contextData.state.knowledge)}

RULES:
- Do NOT assume missing data. If a level has no signals/knowledge, write: "Insufficient data available."
- Do NOT mix levels. Locality text must NOT mention district data. District text must NOT mention locality data.
- Do NOT override importance scores. They are pre-computed mathematically.
- Locality defines the primary narrative in final_interpretation.
- District modifies context but does not override.
- State provides background only.
- If levels CONTRADICT, state this explicitly.
- Use nuanced phrasing: "Many users reported...", "Some users mentioned..."

OUTPUT (STRICT JSON, no markdown fences, no extra text):
{
  "locality_insight": "markdown string — ground reality of the local area ONLY",
  "district_context": "markdown string — surrounding district environment ONLY",
  "state_context": "markdown string — systemic state-level conditions ONLY",
  "final_interpretation": "markdown string — unified interpretation respecting importance weights"
}`;

  const response = await llm.invoke(prompt);
  try {
    let raw = response.content.replace(/```json/g, '').replace(/```/g, '').trim();
    // Extract first complete JSON object using balanced brace counting
    const start = raw.indexOf('{');
    if (start === -1) throw new Error('No JSON object found');
    let depth = 0;
    let end = -1;
    for (let i = start; i < raw.length; i++) {
      if (raw[i] === '{') depth++;
      else if (raw[i] === '}') depth--;
      if (depth === 0) { end = i; break; }
    }
    if (end === -1) throw new Error('Unbalanced JSON');
    const jsonStr = raw.substring(start, end + 1);
    const parsed = JSON.parse(jsonStr);
    parsed.confidence = contextData.confidence;
    return parsed;
  } catch (e) {
    console.error("Context LLM parse error:", e.message);
    return {
      locality_insight: response.content,
      district_context: "Parse error.",
      state_context: "Parse error.",
      final_interpretation: response.content,
      confidence: contextData.confidence
    };
  }
};

module.exports = { getVectorStore, generateInsight, generateComparison, generateChecklist, generateContextInsight, groupSignalsByLevel, computeImportance, embeddings, LocalEmbeddings };
