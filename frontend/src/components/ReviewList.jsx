import { useState, useEffect } from 'react';
import axios from 'axios';
import { MessageSquare, Droplets, ShieldAlert } from 'lucide-react';

export default function ReviewList({ areaId }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [text, setText] = useState('');
  const [waterScore, setWaterScore] = useState(5);
  const [safetyScore, setSafetyScore] = useState(5);
  const [sentiment, setSentiment] = useState('Neutral');

  const fetchReviews = async () => {
    try {
      const res = await axios.get(`http://localhost:5001/api/areas/${areaId}/reviews`);
      setReviews(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [areaId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`http://localhost:5001/api/areas/${areaId}/reviews`, {
        text,
        water_score: waterScore,
        safety_score: safetyScore,
        sentiment
      });
      setText('');
      setWaterScore(5);
      setSafetyScore(5);
      setSentiment('Neutral');
      fetchReviews(); // refresh
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div>Loading reviews...</div>;

  return (
    <div className="mt-8">
      <h3 className="text-2xl font-bold mb-6 flex items-center">
        <MessageSquare className="mr-3 text-blue-400" />
        Community Reviews
      </h3>

      {/* Submit Review */}
      <div className="glass-card p-6 mb-8">
        <h4 className="text-lg font-semibold mb-4">Add a Review</h4>
        <form onSubmit={handleSubmit}>
          <textarea
            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl p-3 mb-4 text-white focus:ring-2 focus:ring-blue-500 outline-none"
            rows="3"
            placeholder="Share your experience living here..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
          ></textarea>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm text-gray-400 mb-1 flex items-center">
                <Droplets className="w-4 h-4 mr-1 text-blue-300" /> Water Quality (1-10)
              </label>
              <input
                type="number" min="1" max="10"
                className="w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2"
                value={waterScore} onChange={(e) => setWaterScore(parseInt(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1 flex items-center">
                <ShieldAlert className="w-4 h-4 mr-1 text-green-300" /> Safety (1-10)
              </label>
              <input
                type="number" min="1" max="10"
                className="w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2"
                value={safetyScore} onChange={(e) => setSafetyScore(parseInt(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Overall Sentiment</label>
              <select
                className="w-full bg-slate-800/50 border border-slate-700 rounded-lg p-2"
                value={sentiment} onChange={(e) => setSentiment(e.target.value)}
              >
                <option value="Positive">Positive</option>
                <option value="Neutral">Neutral</option>
                <option value="Negative">Negative</option>
              </select>
            </div>
          </div>

          <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-lg transition-colors">
            Post Review
          </button>
        </form>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews.map((rev) => (
          <div key={rev.id} className="glass p-5 rounded-xl border border-slate-700/50">
            <p className="text-gray-200 mb-3">{rev.text}</p>
            <div className="flex gap-4 text-sm text-gray-400">
              <span className="bg-slate-800 px-2 py-1 rounded">Water: {rev.water_score}/10</span>
              <span className="bg-slate-800 px-2 py-1 rounded">Safety: {rev.safety_score}/10</span>
              <span className={`px-2 py-1 rounded font-medium ${rev.sentiment === 'Positive' ? 'text-green-400 bg-green-400/10' :
                  rev.sentiment === 'Negative' ? 'text-red-400 bg-red-400/10' :
                    'text-yellow-400 bg-yellow-400/10'
                }`}>
                {rev.sentiment}
              </span>
            </div>
          </div>
        ))}
        {reviews.length === 0 && (
          <div className="text-gray-500 text-center py-8">No reviews yet. Be the first!</div>
        )}
      </div>
    </div>
  );
}
