import { useState } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { ClipboardList, Globe, User, Loader2, Sparkles, CheckCircle } from 'lucide-react';

export default function Checklist() {
  const [country, setCountry] = useState('');
  const [purpose, setPurpose] = useState('Worker');
  const [checklist, setChecklist] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!country.trim()) return;

    setLoading(true);
    setError(null);
    setChecklist('');

    try {
      const res = await axios.post('http://localhost:5001/api/checklist', {
        country,
        purpose
      });
      setChecklist(res.data.content);
    } catch (err) {
      console.error(err);
      setError('Failed to generate checklist. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gradient mb-2">Moving Checklist</h1>
          <p className="text-gray-400">Generate a personalized step-by-step moving checklist.</p>
        </div>
        <ClipboardList className="w-12 h-12 text-blue-500 opacity-50" />
      </div>

      <div className="glass-card p-6 mb-8">
        <form onSubmit={handleGenerate} className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-gray-400 mb-1 flex items-center">
              <Globe className="w-4 h-4 mr-1 text-blue-400" /> Destination Country
            </label>
            <input 
              type="text" 
              placeholder="e.g. Germany, Japan, Canada" 
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full bg-slate-800/50 border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              required
            />
          </div>
          
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-gray-400 mb-1 flex items-center">
              <User className="w-4 h-4 mr-1 text-purple-400" /> Purpose of Move
            </label>
            <select 
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full bg-slate-800/50 border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all cursor-pointer"
            >
              <option value="Worker">Worker / Professional</option>
              <option value="Student">Student</option>
              <option value="Tourist">Tourist / Digital Nomad</option>
              <option value="Retiree">Retiree</option>
            </select>
          </div>

          <button 
            type="submit" 
            disabled={loading || !country.trim()}
            className="w-full md:w-auto bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white font-medium py-3 px-6 rounded-lg transition-colors flex items-center justify-center"
          >
            {loading ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Generating...</>
            ) : (
              <><Sparkles className="w-5 h-5 mr-2 text-yellow-400" /> Generate</>
            )}
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 mb-8">
          {error}
        </div>
      )}

      {checklist && (
        <div className="glass-card p-8 animate-fade-in">
          <div className="flex items-center mb-6 pb-4 border-b border-slate-700/50">
            <CheckCircle className="w-6 h-6 text-green-400 mr-2" />
            <h2 className="text-xl font-semibold text-white">Your Personalized Plan for {country}</h2>
          </div>
          <div className="prose prose-invert prose-blue max-w-none prose-ul:space-y-2 prose-li:marker:text-blue-500">
            <ReactMarkdown>{checklist}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}
