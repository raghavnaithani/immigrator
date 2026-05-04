/**
 * V0 Basic Rule-Based Scoring Engine
 * Weights:
 * Safety -> 25%
 * Cost -> 20%
 * Infrastructure -> 20%
 * Sentiment -> 15%
 * Culture -> 10% (mocked)
 * Legal -> 10% (mocked)
 */
const calculateLiveabilityScore = (safety, cost, infrastructure, sentiment) => {
  const safetyWeight = 0.25;
  const costWeight = 0.20;
  const infraWeight = 0.20;
  const sentimentWeight = 0.15;
  
  // Base weights only sum to 0.8, we will assign an average 7.0 for culture/legal in V0
  const cultureLegalScore = 7.0 * 0.20; 

  const weightedScore = 
    (safety * safetyWeight) + 
    (cost * costWeight) + 
    (infrastructure * infraWeight) + 
    (sentiment * sentimentWeight) + 
    cultureLegalScore;

  return {
    overall: parseFloat(weightedScore.toFixed(2)),
    breakdown: {
      safety,
      cost,
      infrastructure,
      sentiment
    }
  };
};

module.exports = { calculateLiveabilityScore };
