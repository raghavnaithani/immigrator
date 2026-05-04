import { useState, useEffect } from 'react';
import axios from 'axios';
import { Sparkles, AlertCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function AIInsightCard({ title, icon: Icon, endpoint, areaId, delay = 0 }) {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userType, setUserType] = useState('Worker');

  useEffect(() => {
    const fetchInsight = async () => {
      try {
        setLoading(true);
        if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
        const url = endpoint === 'laws' 
          ? `http://localhost:5001/api/areas/${areaId}/${endpoint}?userType=${userType}`
          : `http://localhost:5001/api/areas/${areaId}/${endpoint}`;
        const res = await axios.get(url);
        setContent(res.data.content);
      } catch (err) {
        console.error(err);
        setError('Failed to load AI insight.');
      } finally {
        setLoading(false);
      }
    };
    fetchInsight();
  }, [areaId, endpoint, userType]);

  return (
    <div className="glass-card p-6 relative overflow-hidden group">
      {/* Dynamic background effect */}
      <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-400/20 transition-all duration-500"></div>
      
      <div className="flex items-center justify-between mb-4 border-b border-slate-700/50 pb-3">
        <div className="flex items-center">
          <Icon className="w-5 h-5 text-blue-400 mr-2" />
          <h3 className="text-lg font-semibold">{title}</h3>
        </div>
        <div className="flex items-center">
          {endpoint === 'laws' && (
            <select 
              value={userType} 
              onChange={(e) => setUserType(e.target.value)}
              className="bg-slate-800 text-xs text-gray-300 border border-slate-600 rounded px-2 py-1 mr-3 focus:outline-none focus:border-blue-500 transition-colors cursor-pointer"
            >
              <option value="Worker">Worker</option>
              <option value="Student">Student</option>
              <option value="Tourist">Tourist</option>
            </select>
          )}
          <Sparkles className="w-4 h-4 text-yellow-400 opacity-70" />
        </div>
      </div>

      <div className="text-sm text-gray-300 min-h-[100px]">
        {loading ? (
          <div className="animate-pulse space-y-3 mt-2">
            <div className="h-2 bg-slate-700/50 rounded w-3/4"></div>
            <div className="h-2 bg-slate-700/50 rounded w-full"></div>
            <div className="h-2 bg-slate-700/50 rounded w-5/6"></div>
          </div>
        ) : error ? (
          <div className="flex items-center text-red-400 mt-2">
            <AlertCircle className="w-4 h-4 mr-2" />
            {error}
          </div>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none ai-content-markdown">
            {renderHierarchicalContent()}
          </div>
        )}
      </div>
    </div>
  );
}
