import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, MapPin, AlertTriangle, TrendingDown, TrendingUp, AlertCircle, ShieldAlert, Globe, Gavel, HelpCircle, EyeOff, Layers, ChevronDown, ChevronUp } from 'lucide-react';
import ScoreDisplay from '../components/ScoreDisplay';
import ReviewList from '../components/ReviewList';
import AIInsightCard from '../components/AIInsightCard';
import AIAssistant from '../components/AIAssistant';
import ReactMarkdown from 'react-markdown';

function ContextIntelligence({ areaId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    const fetchContext = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`http://localhost:5001/api/areas/${areaId}/context`);
        setData(res.data);
      } catch (err) {
        console.error(err);
        setError('Failed to load contextual intelligence.');
      } finally {
        setLoading(false);
      }
    };
    fetchContext();
  }, [areaId]);

  const confidenceColor = (c) => {
    if (c >= 0.7) return 'text-green-400 bg-green-500/10 border-green-500/30';
    if (c >= 0.4) return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
    return 'text-red-400 bg-red-500/10 border-red-500/30';
  };

  const confidenceLabel = (c) => {
    if (c >= 0.7) return 'High';
    if (c >= 0.4) return 'Medium';
    return 'Low';
  };

  return (
    <div className="glass-card overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-6 hover:bg-slate-800/30 transition-colors"
      >
        <div className="flex items-center">
          <span className="bg-gradient-to-r from-indigo-500 to-cyan-500 rounded-lg p-2 mr-3">
            <Layers className="w-5 h-5 text-white" />
          </span>
          <div className="text-left">
            <h2 className="text-xl font-bold text-white">Contextual Intelligence</h2>
            <p className="text-xs text-gray-400 mt-0.5">Multi-level analysis • Signals separated by hierarchy</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {data && (
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${confidenceColor(data.confidence)}`}>
              {confidenceLabel(data.confidence)} Confidence
            </span>
          )}
          {expanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
        </div>
      </button>

      {/* Body */}
      {expanded && (
        <div className="px-6 pb-6 space-y-4">
          {loading ? (
            <div className="animate-pulse space-y-4">
              {[1,2,3,4].map(i => (
                <div key={i} className="bg-slate-800/40 rounded-lg p-4 space-y-2">
                  <div className="h-3 bg-slate-700/50 rounded w-1/4"></div>
                  <div className="h-2 bg-slate-700/50 rounded w-3/4"></div>
                  <div className="h-2 bg-slate-700/50 rounded w-full"></div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex items-center text-red-400">
              <AlertCircle className="w-4 h-4 mr-2" />
              {error}
            </div>
          ) : data ? (
            <>
              {/* Locality */}
              <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-4">
                <h4 className="text-blue-400 font-semibold mb-2 flex items-center text-sm uppercase tracking-wider">
                  <span className="mr-2">📍</span> Local Area
                </h4>
                <div className="text-sm text-gray-300 prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{data.locality_insight}</ReactMarkdown>
                </div>
              </div>

              {/* District */}
              <div className="bg-purple-500/5 border border-purple-500/20 rounded-lg p-4">
                <h4 className="text-purple-400 font-semibold mb-2 flex items-center text-sm uppercase tracking-wider">
                  <span className="mr-2">🏙️</span> District Context
                </h4>
                <div className="text-sm text-gray-300 prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{data.district_context}</ReactMarkdown>
                </div>
              </div>

              {/* State */}
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-4">
                <h4 className="text-emerald-400 font-semibold mb-2 flex items-center text-sm uppercase tracking-wider">
                  <span className="mr-2">🏛️</span> State Overview
                </h4>
                <div className="text-sm text-gray-300 prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{data.state_context}</ReactMarkdown>
                </div>
              </div>

              {/* Final Interpretation */}
              <div className="bg-slate-800/60 border border-slate-600/30 rounded-lg p-4 mt-2">
                <h4 className="text-white font-semibold mb-2 flex items-center text-sm uppercase tracking-wider">
                  <span className="mr-2">📋</span> Final Interpretation
                </h4>
                <div className="text-sm text-gray-200 prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{data.final_interpretation}</ReactMarkdown>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default function AreaDetail() {
  const { id } = useParams();
  const [area, setArea] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchArea = async () => {
      try {
        const res = await axios.get(`http://localhost:5001/api/areas/${id}`);
        setArea(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchArea();
  }, [id]);

  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (!area) return <div className="text-center text-red-400">Area not found.</div>;

  return (
    <div className="max-w-5xl mx-auto pb-20">
      <Link to="/" className="inline-flex items-center text-blue-400 hover:text-blue-300 mb-8 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Search
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Hero & Score */}
        <div className="lg:col-span-2 space-y-8">
          <div className="glass-card p-8">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-4xl font-bold mb-2 flex items-center">
                  <MapPin className="mr-2 text-blue-500" />
                  {area.name}
                </h1>
                <p className="text-xl text-gray-400">{area.city}, {area.state}</p>
              </div>
              <div className="text-center bg-blue-600/20 border border-blue-500/30 rounded-2xl p-4 min-w-[120px]">
                <div className="text-sm text-blue-300 font-medium uppercase tracking-wider mb-1">Overall</div>
                <div className="text-4xl font-bold text-white">{(area.adjusted_overall ?? area.overall)?.toFixed(1)}</div>
                {area.context_adjustment != null && area.context_adjustment !== 0 && (
                  <div className={`text-xs mt-1 font-medium ${area.context_adjustment > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {area.context_adjustment > 0 ? '+' : ''}{area.context_adjustment} context
                  </div>
                )}
              </div>
            </div>
            
            <div className="mt-8 pt-8 border-t border-slate-700/50">
              <h3 className="text-xl font-semibold mb-6">Liveability Breakdown</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                <ScoreDisplay category="safety" value={area.safety} />
                <ScoreDisplay category="cost" value={area.cost_score} />
                <ScoreDisplay category="infrastructure" value={area.infrastructure} />
                <ScoreDisplay category="sentiment" value={area.sentiment} />
              </div>
              <div className="mt-8">
                <AIInsightCard 
                  areaId={area.id} 
                  title="Score Explanation" 
                  icon={HelpCircle} 
                  endpoint="explain" 
                  delay={6000}
                />
              </div>
            </div>
          </div>

          {/* Context Intelligence — NEW */}
          <ContextIntelligence areaId={area.id} />

          {/* AI Insights Section */}
          <div className="mt-8 mb-8">
            <h2 className="text-2xl font-bold mb-6 flex items-center text-white">
              <span className="bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg p-2 mr-3">
                <Globe className="w-5 h-5 text-white" />
              </span>
              AI-Powered Local Insights
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AIInsightCard 
                areaId={area.id} 
                title="Risk Summary" 
                icon={ShieldAlert} 
                endpoint="risk-summary" 
                delay={0}
              />
              <AIInsightCard 
                areaId={area.id} 
                title="Cultural Norms" 
                icon={Globe} 
                endpoint="culture" 
                delay={1500}
              />
              <AIInsightCard 
                areaId={area.id} 
                title="Local Laws & Regulations" 
                icon={Gavel} 
                endpoint="laws" 
                delay={3000}
              />
              <AIInsightCard 
                areaId={area.id} 
                title="Hidden Risks" 
                icon={EyeOff} 
                endpoint="hidden-risks" 
                delay={4500}
              />
            </div>
          </div>

          <ReviewList areaId={area.id} />
        </div>

        {/* Right Column: Cost & Insights */}
        <div className="space-y-8">
          {/* Cost Card */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-300">Cost & Rent</h3>
            <div className="text-3xl font-bold mb-1">${area.avg_rent} <span className="text-base font-normal text-gray-400">/mo</span></div>
            <p className="text-sm text-gray-400 mb-6">Average Rent</p>
            
            <div className="bg-slate-800/50 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-400">Market Trend</span>
                <span className={`text-sm font-semibold flex items-center ${
                  area.trend === 'Overpriced' ? 'text-red-400' : 'text-green-400'
                }`}>
                  {area.trend === 'Overpriced' ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
                  {area.trend}
                </span>
              </div>
              
              {area.predicted_rent_1yr && (
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-700/50">
                  <span className="text-sm text-gray-400">12mo Forecast</span>
                  <span className="text-sm font-semibold text-blue-400">${area.predicted_rent_1yr}</span>
                </div>
              )}
              {area.trend === 'Overpriced' && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start">
                  <AlertCircle className="w-5 h-5 text-red-400 mr-2 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-200">
                    You're likely overpaying by <span className="font-bold">{area.overpay_index}%</span> compared to city averages.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Data Confidence */}
          <div className="glass-card p-6 bg-gradient-to-br from-slate-800/80 to-slate-900/80">
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">System Note</h3>
            <div className="flex items-center">
              <AlertTriangle className={`w-5 h-5 mr-3 ${
                area.confidence === 'High' ? 'text-green-400' : 
                area.confidence === 'Medium' ? 'text-yellow-400' : 'text-red-400'
              }`} />
              <div>
                <div className="font-medium">Data Confidence: {area.confidence}</div>
                <p className="text-xs text-gray-400 mt-1">Based on volume of recent data points.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AIAssistant areaId={area.id} areaName={area.name} />
    </div>
  );
}
