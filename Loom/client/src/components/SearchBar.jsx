import { useState, useCallback, useRef, useEffect } from 'react';
import { debounce } from 'lodash';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { Search, X, Play, Clock } from 'lucide-react';

function formatMs(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function SearchBar({ workspaceId }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const containerRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (!containerRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const doSearch = useCallback(
    debounce(async (q) => {
      if (!q.trim() || q.length < 2) { setResults([]); setOpen(false); return; }
      setLoading(true);
      try {
        const { data } = await api.get('/search', { params: { q, workspaceId } });
        setResults(data);
        setOpen(true);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }, 400),
    [workspaceId]
  );

  const handleChange = (e) => {
    setQuery(e.target.value);
    doSearch(e.target.value);
  };

  const clear = () => { setQuery(''); setResults([]); setOpen(false); };

  const goToResult = (r) => {
    navigate(`/video/${r.videoId}?t=${r.startMs}`);
    clear();
  };

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md">
      <div className="relative">
        {loading
          ? <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          : <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        }
        <input
          id="global-search"
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Search videos, transcripts..."
          className="input-field pl-9 pr-8 py-2 text-sm"
        />
        {query && (
          <button onClick={clear} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Results dropdown */}
      {open && (
        <div className="absolute top-full mt-2 w-full glass rounded-xl shadow-2xl z-50 overflow-hidden border border-white/10 animate-slide-up max-h-80 overflow-y-auto">
          {results.length === 0 ? (
            <div className="p-4 text-center text-gray-500 text-sm">No results for "{query}"</div>
          ) : (
            <>
              <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between">
                <span className="text-xs text-gray-500">{results.length} results</span>
                <span className="text-xs text-gray-600">semantic search</span>
              </div>
              {results.map((r) => (
                <button
                  key={r._id || `${r.videoId}-${r.startMs}`}
                  onClick={() => goToResult(r)}
                  className="w-full flex items-start gap-3 p-3 hover:bg-white/5 transition-colors text-left border-b border-white/5 last:border-0"
                >
                  <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Play className="w-3.5 h-3.5 text-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {r.video?.aiTitle || r.video?.title || 'Video'}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{r.text}</p>
                    {r.startMs > 0 && (
                      <span className="flex items-center gap-1 text-xs text-primary-400 mt-1 font-mono">
                        <Clock className="w-2.5 h-2.5" />{formatMs(r.startMs)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
