import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Loader2, AlertCircle } from 'lucide-react';

function formatMs(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function TranscriptPanel({ segments = [], status, currentTimeMs, onSeek, onRetry, retrying }) {
  const activeIdx = segments.findLastIndex((s) => currentTimeMs >= s.startMs);
  const activeRef = useRef(null);
  const [waited, setWaited] = useState(0);

  // Auto-scroll to active segment
  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeIdx]);

  // Count up while waiting for transcription
  useEffect(() => {
    if (status !== 'PENDING' && status !== 'PROCESSING') return;
    const t = setInterval(() => setWaited(w => w + 1), 1000);
    return () => clearInterval(t);
  }, [status]);

  // Reset counter when status changes
  useEffect(() => { setWaited(0); }, [status]);

  if (status === 'PENDING' || status === 'PROCESSING') {
    const isLong = waited > 50;
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center p-6">
        <div className="w-10 h-10 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        <div>
          <p className="text-gray-300 text-sm font-medium">Transcribing audio...</p>
          <p className="text-gray-600 text-xs mt-1">This may take 1–2 minutes for longer videos</p>
          {waited > 10 && (
            <p className="text-gray-700 text-xs mt-1 font-mono">{waited}s elapsed</p>
          )}
        </div>
        {isLong && (
          <div className="max-w-xs space-y-3 animate-fade-in">
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-xs text-yellow-400 text-left">
              <p className="font-medium mb-1">Taking longer than expected?</p>
              <p className="text-yellow-600">This can happen if the video was uploaded before the API key was configured.</p>
            </div>
            <button
              id="retry-transcript-btn"
              onClick={onRetry}
              disabled={retrying}
              className="flex items-center justify-center gap-2 w-full text-sm py-2.5 px-4 rounded-xl bg-primary-600/20 hover:bg-primary-600/30 text-primary-300 border border-primary-500/20 transition-all"
            >
              {retrying
                ? <><Loader2 className="w-4 h-4 animate-spin" />Retrying...</>
                : <><RefreshCw className="w-4 h-4" />Force Retry Transcription</>
              }
            </button>
          </div>
        )}
      </div>
    );
  }

  if (status === 'FAILED') {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-6">
        <AlertCircle className="w-8 h-8 text-red-400" />
        <p className="text-red-400 text-sm text-center">Transcription failed.</p>
        <button
          id="retry-failed-btn"
          onClick={onRetry}
          disabled={retrying}
          className="flex items-center gap-2 text-sm btn-secondary py-2 px-4"
        >
          {retrying ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Try Again
        </button>
      </div>
    );
  }

  if (!segments.length) {
    return (
      <div className="flex items-center justify-center h-full p-6">
        <p className="text-gray-500 text-sm text-center">No transcript available yet.</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto py-2">
      {segments.map((seg, i) => (
        <button
          key={seg._id}
          ref={i === activeIdx ? activeRef : null}
          onClick={() => onSeek?.(seg.startMs / 1000)}
          className={`w-full text-left px-4 py-2.5 rounded-xl text-sm transition-all duration-150 flex gap-3 items-start
            ${i === activeIdx
              ? 'bg-primary-600/20 border border-primary-500/30 text-white'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
        >
          <span className="text-xs font-mono text-primary-400 flex-shrink-0 mt-0.5 w-10">
            {formatMs(seg.startMs)}
          </span>
          <span className="flex-1 leading-relaxed">{seg.text}</span>
        </button>
      ))}
    </div>
  );
}
