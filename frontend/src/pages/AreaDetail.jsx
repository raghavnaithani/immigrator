import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, MapPin, AlertTriangle, TrendingDown, TrendingUp, AlertCircle, ShieldAlert, Globe, Gavel, HelpCircle, EyeOff } from 'lucide-react';
import ScoreDisplay from '../components/ScoreDisplay';
import ReviewList from '../components/ReviewList';
import AIInsightCard from '../components/AIInsightCard';
import AIAssistant from '../components/AIAssistant';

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
                <div className="text-4xl font-bold text-white">{area.overall?.toFixed(1)}</div>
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
