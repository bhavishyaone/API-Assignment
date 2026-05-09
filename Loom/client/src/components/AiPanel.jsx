import { useState, useEffect } from 'react';
import api from '../api/axios';
import {
  Sparkles, CheckSquare, Square, Lightbulb, AlertTriangle, Loader2, ChevronDown
} from 'lucide-react';

function Section({ icon: Icon, title, count, color, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-white/8 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2.5 px-4 py-3 bg-surface-800/40 hover:bg-surface-800/60 transition-colors"
      >
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-sm font-semibold text-white flex-1 text-left">{title}</span>
        {count !== undefined && (
          <span className="text-xs text-gray-500 bg-surface-700 px-2 py-0.5 rounded-full">{count}</span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-4 py-3 space-y-2">{children}</div>}
    </div>
  );
}

export default function AiPanel({ videoId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data: d } = await api.get(`/videos/${videoId}/ai`);
        setData(d);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
    // Poll every 15s until summary appears
    const interval = setInterval(async () => {
      const { data: d } = await api.get(`/videos/${videoId}/ai`).catch(() => ({ data: null }));
      if (d?.summary) { setData(d); clearInterval(interval); }
    }, 15000);
    return () => clearInterval(interval);
  }, [videoId]);

  const toggleItem = async (itemId) => {
    await api.post(`/videos/${videoId}/action-items/${itemId}/toggle`);
    const { data: d } = await api.get(`/videos/${videoId}/ai`);
    setData(d);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3">
        <Loader2 className="w-8 h-8 text-primary-400 animate-spin" />
        <p className="text-gray-400 text-sm">Loading AI analysis...</p>
      </div>
    );
  }

  if (!data?.summary) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center p-6">
        <Sparkles className="w-10 h-10 text-primary-400/50" />
        <p className="text-gray-400 text-sm font-medium">AI analysis in progress</p>
        <p className="text-gray-600 text-xs">
          Summary and action items will appear here after transcription completes.
          {!import.meta.env.VITE_GEMINI_CONFIGURED && (
            <span className="block mt-1 text-yellow-600">Add GEMINI_API_KEY to .env to enable.</span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-3">
      {/* Summary */}
      <Section icon={Sparkles} title="AI Summary" color="text-primary-400">
        {data.aiTitle && (
          <p className="text-primary-300 font-semibold text-sm mb-2">{data.aiTitle}</p>
        )}
        <p className="text-gray-300 text-sm leading-relaxed">{data.summary}</p>
      </Section>

      {/* Action Items */}
      <Section
        icon={CheckSquare}
        title="Action Items"
        count={data.actionItems?.length || 0}
        color="text-blue-400"
      >
        {data.actionItems?.length === 0 ? (
          <p className="text-gray-600 text-sm">No action items extracted.</p>
        ) : (
          data.actionItems?.map((item) => (
            <div
              key={item._id}
              className="flex items-start gap-2.5 py-1.5 group"
            >
              <button
                onClick={() => toggleItem(item._id)}
                className="mt-0.5 flex-shrink-0 text-gray-500 hover:text-primary-400 transition-colors"
              >
                {item.status === 'DONE'
                  ? <CheckSquare className="w-4 h-4 text-green-400" />
                  : <Square className="w-4 h-4" />
                }
              </button>
              <div className="flex-1">
                <p className={`text-sm ${item.status === 'DONE' ? 'text-gray-600 line-through' : 'text-gray-300'}`}>
                  {item.description}
                </p>
                {item.assigneeName && (
                  <p className="text-xs text-primary-400 mt-0.5">→ {item.assigneeName}</p>
                )}
                {item.dueDate && (
                  <p className="text-xs text-gray-600 mt-0.5">
                    Due {new Date(item.dueDate).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </Section>

      {/* Decisions */}
      {data.decisions?.length > 0 && (
        <Section icon={Lightbulb} title="Decisions" count={data.decisions.length} color="text-green-400">
          {data.decisions.map((d) => (
            <div key={d._id} className="flex gap-2.5 items-start py-1">
              <span className="text-green-400 flex-shrink-0 mt-0.5">✓</span>
              <p className="text-sm text-gray-300">{d.content}</p>
            </div>
          ))}
        </Section>
      )}

      {/* Blockers */}
      {data.blockers?.length > 0 && (
        <Section icon={AlertTriangle} title="Blockers" count={data.blockers.length} color="text-red-400">
          {data.blockers.map((b) => (
            <div key={b._id} className="flex gap-2.5 items-start py-1">
              <span className="text-red-400 flex-shrink-0 mt-0.5">⚠</span>
              <p className="text-sm text-gray-300">{b.content}</p>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
