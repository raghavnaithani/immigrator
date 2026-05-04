import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Search, Navigation, ListChecks } from 'lucide-react';

// Fix leaflet default icon in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Component to handle map clicks and centering
function MapController({ onMapClick, center }) {
  const map = useMap();
  
  useEffect(() => {
    if (center) {
      map.flyTo(center, map.getZoom());
    }
  }, [center, map]);

  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function Home() {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('single'); // 'single' or 'compare'
  const [pins, setPins] = useState([]);
  const [mapCenter, setMapCenter] = useState([30.2672, -97.7431]); // Default Austin
  const [purpose, setPurpose] = useState('Worker');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query) return;
    try {
      const res = await axios.get(`https://nominatim.openstreetmap.org/search?format=json&q=${query}`);
      if (res.data && res.data.length > 0) {
        const { lat, lon, display_name } = res.data[0];
        const newPin = { 
          lat: parseFloat(lat), 
          lng: parseFloat(lon), 
          name: display_name, 
          country: display_name.split(',').pop().trim() 
        };
        
        if (mode === 'single') {
          setPins([newPin]);
        } else if (pins.length < 3) {
          setPins([...pins, newPin]);
        }
        
        setMapCenter([parseFloat(lat), parseFloat(lon)]);
        setQuery(display_name); // Update search bar to match exact result
      } else {
        alert("Location not found.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMapClick = async (lat, lng) => {
    try {
      const res = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
      const name = res.data.display_name || "Unknown Location";
      const country = res.data.address?.country || name.split(',').pop().trim();
      const newPin = { lat, lng, name, country };

      if (mode === 'single') {
        setPins([newPin]);
        setQuery(name);
      } else {
        if (pins.length < 3) {
          setPins([...pins, newPin]);
        } else {
          alert("You can only compare 3 locations at once.");
        }
      }
      
      // Do not update mapCenter here to prevent the map from re-centering on every click if we don't want to.
      // Actually, updating mapCenter here might be annoying if they are trying to click around.
      // So we leave mapCenter alone on clicks.
    } catch (err) {
      console.error(err);
    }
  };

  const handleGoAhead = async () => {
    if (pins.length === 0) return;
    setLoading(true);
    try {
      if (mode === 'single') {
        const { name, lat, lng, country } = pins[0];
        const res = await axios.post('http://localhost:5001/api/areas/find-or-create', { name, lat, lng, country });
        navigate(`/area/${res.data.id}`);
      } else {
        const ids = [];
        for (const pin of pins) {
          const res = await axios.post('http://localhost:5001/api/areas/find-or-create', { 
            name: pin.name, lat: pin.lat, lng: pin.lng, country: pin.country 
          });
          ids.push(res.data.id);
        }
        navigate(`/compare?ids=${ids.join(',')}`);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to process location.");
    } finally {
      setLoading(false);
    }
  };

  const handleChecklist = () => {
    if (pins.length === 0) return;
    navigate(`/checklist?country=${pins[0].country}&purpose=${purpose}`);
  };

  const clearPins = () => {
    setPins([]);
    setQuery('');
  };

  return (
    <div className="flex flex-col items-center h-[calc(100vh-100px)]">
      
      {/* Unified Header Controls */}
      <div className="w-full max-w-6xl flex flex-wrap items-center gap-4 mb-6">
        
        {/* Search Bar */}
        <form onSubmit={handleSearch} className="flex-1 min-w-[300px]">
          <div className="flex items-center w-full h-12 rounded-lg glass focus-within:ring-2 focus-within:ring-blue-500 overflow-hidden px-4">
            <Search className="w-5 h-5 text-gray-400 mr-3" />
            <input
              type="text"
              className="w-full h-full bg-transparent border-none outline-none text-white placeholder-gray-400"
              placeholder="Search or click the map..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="hidden">Search</button>
          </div>
        </form>

        {/* Action Controls Group */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          
          {/* Checklist Area (Only in Single Mode) */}
          {mode === 'single' && (
            <div className="flex bg-slate-800 rounded-lg border border-slate-700 h-12 items-center px-1">
              <select 
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="bg-transparent text-sm text-gray-300 px-2 py-1 outline-none cursor-pointer border-r border-slate-700 h-full"
              >
                <option value="Worker">Worker</option>
                <option value="Student">Student</option>
                <option value="Tourist">Tourist</option>
                <option value="Retiree">Retiree</option>
              </select>
              <button 
                onClick={handleChecklist}
                disabled={pins.length === 0}
                className="px-3 py-1 text-sm font-medium text-purple-400 hover:text-purple-300 disabled:opacity-50 transition-colors flex items-center h-full"
              >
                <ListChecks className="w-4 h-4 mr-1" />
                Checklist
              </button>
            </div>
          )}

          {/* Main Action Button */}
          <button 
            onClick={handleGoAhead}
            disabled={loading || pins.length === 0 || (mode === 'compare' && pins.length < 2)}
            className={`h-12 px-6 rounded-lg font-bold flex items-center justify-center transition-colors border ${
              pins.length > 0 && !(mode === 'compare' && pins.length < 2)
                ? 'bg-blue-600 border-blue-500 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20' 
                : 'bg-slate-800 border-blue-900/50 text-blue-400/50 cursor-not-allowed'
            }`}
          >
            <Navigation className="w-4 h-4 mr-2" />
            {mode === 'single' ? 'Analyze Location' : `Compare ${pins.length} Locations`}
          </button>

          {/* Mode Toggle */}
          <div className="flex bg-slate-800 rounded-lg p-1 border border-slate-700 h-12 items-center ml-2">
            <button 
              onClick={() => { setMode('single'); clearPins(); }}
              className={`px-3 h-full rounded text-sm font-medium transition-colors ${mode === 'single' ? 'bg-slate-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'}`}
            >
              Single Pin
            </button>
            <button 
              onClick={() => { setMode('compare'); clearPins(); }}
              className={`px-3 h-full rounded text-sm font-medium transition-colors ${mode === 'compare' ? 'bg-slate-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'}`}
            >
              Compare 3 Pins
            </button>
          </div>
        </div>
      </div>

      {/* Map Container (80% Height) */}
      <div className="w-full max-w-6xl flex-1 rounded-2xl overflow-hidden border border-slate-700 shadow-2xl relative">
        <MapContainer center={mapCenter} zoom={4} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <MapController onMapClick={handleMapClick} center={mapCenter} />
          {pins.map((pin, idx) => (
            <Marker key={idx} position={[pin.lat, pin.lng]} />
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
