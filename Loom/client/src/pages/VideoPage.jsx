import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import VideoPlayer from '../components/VideoPlayer';
import TranscriptPanel from '../components/TranscriptPanel';
import AiPanel from '../components/AiPanel';
import CommentThread from '../components/CommentThread';
import {
  ArrowLeft, Video, User, Calendar, Clock,
  MessageSquare, Sparkles, AlignLeft, Share2, Trash2, Loader2, RefreshCw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function formatDuration(seconds) {
  if (!seconds) return null;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const TABS = [
  { id: 'transcript', label: 'Transcript', icon: AlignLeft },
  { id: 'ai', label: 'AI Summary', icon: Sparkles },
  { id: 'comments', label: 'Comments', icon: MessageSquare },
];

export default function VideoPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [video, setVideo] = useState(null);
  const [transcript, setTranscript] = useState({ status: 'PENDING', segments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('ai');
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [stuckSeconds, setStuckSeconds] = useState(0);

  useEffect(() => {
    Promise.all([
      api.get(`/videos/${id}`),
      api.get(`/videos/${id}/transcript`),
    ])
      .then(([{ data: v }, { data: t }]) => {
        setVideo(v);
        setTranscript(t);
        if (t?.segments?.length > 0) setActiveTab('transcript');
      })
      .catch(() => setError('Video not found or access denied.'))
      .finally(() => setLoading(false));
  }, [id]);

  // Poll transcript until done
  useEffect(() => {
    if (!video) return;
    if (transcript.status === 'COMPLETE' || transcript.status === 'FAILED') return;

    const interval = setInterval(async () => {
      try {
        const { data: t } = await api.get(`/videos/${id}/transcript`);
        setTranscript(t);
        if (t.status === 'COMPLETE') {
          setActiveTab('transcript');
          setStuckSeconds(0);
        }
        if (t.status === 'COMPLETE' || t.status === 'FAILED') clearInterval(interval);
      } catch (e) { clearInterval(interval); }
    }, 6000);

    // Track how long we've been waiting
    const stuckTimer = setInterval(() => setStuckSeconds(s => s + 1), 1000);

    return () => { clearInterval(interval); clearInterval(stuckTimer); };
  }, [video, transcript.status]);

  const retryTranscription = async () => {
    setRetrying(true);
    setStuckSeconds(0);
    try {
      await api.post(`/videos/${id}/transcribe`);
      setTranscript({ status: 'PROCESSING', segments: [] });
    } catch (err) {
      alert(err.response?.data?.error || 'Retry failed');
    } finally {
      setRetrying(false);
    }
  };

  const seekTo = (seconds) => {
    const vEl = document.getElementById('video-player');
    if (vEl) { vEl.currentTime = seconds; vEl.play(); }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this video? This cannot be undone.')) return;
    await api.delete(`/videos/${id}`);
    navigate('/dashboard');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary-400 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <Video className="w-12 h-12 text-gray-700" />
        <p className="text-red-400 font-medium">{error}</p>
        <button onClick={() => navigate('/dashboard')} className="btn-secondary flex items-center gap-2 text-sm">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>
      </div>
    );
  }

  const isOwner = video?.uploaderId?._id === user?.id || video?.uploaderId === user?.id;
  const isStuck = stuckSeconds > 60 && (transcript.status === 'PENDING' || transcript.status === 'PROCESSING');

  return (
    <div className="min-h-screen bg-surface-950 flex flex-col">
      {/* Topbar */}
      <header className="flex items-center gap-3 px-6 py-4 border-b border-white/5 bg-surface-900/50 sticky top-0 z-10">
        <button id="back-btn" onClick={() => navigate('/dashboard')}
          className="btn-secondary flex items-center gap-2 text-sm py-2 px-3">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-semibold text-white truncate">
            {video?.aiTitle || video?.title || 'Untitled Video'}
          </h1>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="flex items-center gap-1 text-xs text-gray-500">
              <User className="w-3 h-3" />{video?.uploaderId?.name}
            </span>
            <span className="flex items-center gap-1 text-xs text-gray-500">
              <Calendar className="w-3 h-3" />{new Date(video?.createdAt).toLocaleDateString()}
            </span>
            {video?.duration && (
              <span className="flex items-center gap-1 text-xs text-gray-500">
                <Clock className="w-3 h-3" />{formatDuration(video.duration)}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button id="share-btn"
            onClick={() => { navigator.clipboard.writeText(window.location.href); }}
            className="btn-secondary flex items-center gap-2 text-sm py-2 px-3" title="Copy link">
            <Share2 className="w-4 h-4" />
          </button>
          {isOwner && (
            <button id="delete-btn" onClick={handleDelete}
              className="flex items-center gap-2 text-sm py-2 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all duration-200">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left — Video player */}
        <div className="flex-1 flex flex-col overflow-y-auto">
          <div className="p-6 pb-0">
            <VideoPlayer
              videoUrl={video?.cloudinaryUrl}
              thumbnailUrl={video?.thumbnailUrl}
              onTimeUpdate={(ms) => setCurrentTimeMs(ms)}
            />
          </div>
          <div className="p-6">
            <div className="glass rounded-2xl p-5">
              <h2 className="text-lg font-semibold text-white mb-1">
                {video?.aiTitle || video?.title}
              </h2>
              {video?.summary && (
                <p className="text-gray-400 text-sm leading-relaxed mt-2">{video.summary}</p>
              )}
            </div>
          </div>
        </div>

        {/* Right panel — Tabs */}
        <div className="w-96 flex-shrink-0 flex flex-col border-l border-white/5 bg-surface-900/30">
          {/* Tab headers */}
          <div className="flex border-b border-white/5">
            {TABS.map(({ id: tabId, label, icon: Icon }) => (
              <button key={tabId} id={`tab-${tabId}`} onClick={() => setActiveTab(tabId)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-3.5 text-xs font-medium transition-all duration-150
                  ${activeTab === tabId
                    ? 'text-white border-b-2 border-primary-500 bg-primary-500/5'
                    : 'text-gray-500 hover:text-gray-300 border-b-2 border-transparent'
                  }`}>
                <Icon className="w-3.5 h-3.5" />{label}
              </button>
            ))}
          </div>

          {/* Stuck transcript banner */}
          {isStuck && activeTab === 'transcript' && (
            <div className="mx-4 mt-4 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl flex items-center gap-3 animate-fade-in">
              <div className="flex-1">
                <p className="text-xs font-medium text-yellow-300">Transcription is taking longer than expected</p>
                <p className="text-xs text-yellow-600 mt-0.5">This video may have been uploaded before the API key was set.</p>
              </div>
              <button
                id="retry-transcription"
                onClick={retryTranscription}
                disabled={retrying}
                className="flex items-center gap-1.5 text-xs text-yellow-300 bg-yellow-500/20 hover:bg-yellow-500/30 px-3 py-2 rounded-xl transition-all flex-shrink-0"
              >
                {retrying
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <RefreshCw className="w-3.5 h-3.5" />
                }
                Retry
              </button>
            </div>
          )}

          {/* Tab content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'transcript' && (
              <TranscriptPanel
                segments={transcript?.segments || []}
                status={transcript?.status}
                currentTimeMs={currentTimeMs}
                onSeek={seekTo}
                onRetry={retryTranscription}
                retrying={retrying}
              />
            )}
            {activeTab === 'ai' && <AiPanel videoId={id} />}
            {activeTab === 'comments' && (
              <CommentThread videoId={id} currentTimeMs={currentTimeMs} onSeek={seekTo} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
