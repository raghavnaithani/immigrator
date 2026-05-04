import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import Home from './pages/Home';
import AreaDetail from './pages/AreaDetail';
import CompareAreas from './pages/CompareAreas';
import Checklist from './pages/Checklist';

function App() {
  return (
    <Router>
      <div className="min-h-screen">
        <nav className="glass sticky top-0 z-50 px-6 py-4 flex justify-between items-center">
          <Link to="/" className="text-xl font-bold text-gradient">🌍 Immigrator Platform</Link>
          <div className="flex gap-6 font-medium text-sm">
            <Link to="/compare" className="text-gray-300 hover:text-white transition-colors">Compare</Link>
            <Link to="/checklist" className="text-gray-300 hover:text-white transition-colors">Checklist</Link>
          </div>
        </nav>
        <main className="container mx-auto px-4 py-8">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/area/:id" element={<AreaDetail />} />
            <Route path="/compare" element={<CompareAreas />} />
            <Route path="/checklist" element={<Checklist />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
