import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Sparkles, MapPin, TrendingDown, TrendingUp } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import ScoreDisplay from '../components/ScoreDisplay';

export default function CompareAreas() {
  const [searchParams] = useSearchParams();
  const idsParam = searchParams.get('ids');
  const [areas, setAreas] = useState([]);
  const [aiSummary, setAiSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!idsParam) {
      setError('No areas selected for comparison.');
      setLoading(false);
      return;
    }

    const ids = idsParam.split(',').map(id => parseInt(id, 10));
    
    const fetchComparison = async () => {
      try {
        const res = await axios.post('http://localhost:5001/api/areas/compare', { areaIds: ids });
        setAreas(res.data.areas);
        setAiSummary(res.data.aiSummary);
      } catch (err) {
        console.error(err);
        setError('Failed to load comparison data.');
      } finally {
        setLoading(false);
      }
    };

    fetchComparison();
  }, [idsParam]);

  if (loading) return <div className="flex justify-center items-center h-64">Loading comparison...</div>;
  if (error) return <div className="text-center text-red-400">{error}</div>;

  return (
    <div className="max-w-7xl mx-auto pb-20">
      <Link to="/" className="inline-flex items-center text-blue-400 hover:text-blue-300 mb-8 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Search
      </Link>

      <h1 className="text-4xl font-bold mb-8 text-white">Area Comparison</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
        {areas.map(area => (
          <div key={area.id} className="glass-card p-6 flex flex-col">
            <h2 className="text-2xl font-bold mb-1 flex items-center">
              <MapPin className="mr-2 text-blue-500 w-5 h-5" />
              {area.name}
            </h2>
            <p className="text-gray-400 mb-6">{area.city}, {area.state}</p>

            <div className="bg-slate-800/50 rounded-xl p-4 mb-6 text-center border border-slate-700/50">
              <div className="text-sm text-gray-400 uppercase tracking-wider mb-1">Overall Liveability</div>
              <div className="text-4xl font-bold text-white">{area.overall?.toFixed(1)}</div>
            </div>

            <h3 className="font-semibold text-gray-300 mb-4 border-b border-slate-700/50 pb-2">Scores</h3>
            <div className="space-y-3 mb-6 flex-grow">
              <ScoreDisplay category="safety" value={area.safety} />
              <ScoreDisplay category="cost" value={area.cost_score} />
              <ScoreDisplay category="infrastructure" value={area.infrastructure} />
              <ScoreDisplay category="sentiment" value={area.sentiment} />
            </div>

            <h3 className="font-semibold text-gray-300 mb-4 border-b border-slate-700/50 pb-2">Financials</h3>
            <div className="bg-slate-800/30 rounded-lg p-4">
              <div className="text-2xl font-bold mb-1">${area.avg_rent} <span className="text-sm text-gray-400 font-normal">/mo</span></div>
              <div className={`text-sm font-semibold flex items-center ${
                  area.trend === 'Overpriced' ? 'text-red-400' : 'text-green-400'
                }`}>
                  {area.trend === 'Overpriced' ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
                  {area.trend}
              </div>
            </div>
            
            <Link to={`/area/${area.id}`} className="mt-6 w-full text-center py-2 bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 rounded-lg transition-colors border border-blue-500/30">
              View Full Details
            </Link>
          </div>
        ))}
      </div>

      <div className="glass-card p-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-blue-500 to-purple-500"></div>
        <div className="flex items-center mb-6 border-b border-slate-700/50 pb-4">
          <Sparkles className="w-6 h-6 text-blue-400 mr-3" />
          <h2 className="text-2xl font-bold">AI Comparative Summary</h2>
        </div>
        <div className="prose prose-invert prose-lg max-w-none text-gray-300">
          {aiSummary ? (
            <ReactMarkdown>{aiSummary}</ReactMarkdown>
          ) : (
            <p className="text-gray-500 italic">Generating comparison...</p>
          )}
        </div>
      </div>
    </div>
  );
}
