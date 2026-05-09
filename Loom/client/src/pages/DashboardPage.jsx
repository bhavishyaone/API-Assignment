import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import VideoUpload from '../components/VideoUpload';
import Recorder from '../components/Recorder';
import SearchBar from '../components/SearchBar';
import AiChat from '../components/AiChat';
import {
  Video, Plus, LogOut, Hash, ChevronDown, Clock,
  Users, Play, LayoutGrid, List, Bell, Settings,
  Sparkles, Monitor, X, User
} from 'lucide-react';

function formatDuration(seconds) {
  if (!seconds) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
function timeAgo(date) {
  const diff = (Date.now() - new Date(date)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function VideoCard({ video, view }) {
  const thumb = video.thumbnailUrl;
  if (view === 'list') {
    return (
      <Link to={`/video/${video._id}`} id={`video-${video._id}`}
        className="flex items-center gap-4 p-4 rounded-xl glass border border-transparent hover:border-white/10 transition-all duration-200 group">
        <div className="relative w-24 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-surface-800">
          {thumb && <img src={thumb} alt={video.title} className="w-full h-full object-cover" onError={e => e.target.style.display = 'none'} />}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
            <Play className="w-4 h-4 text-white" />
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-white truncate">{video.aiTitle || video.title || 'Untitled'}</p>
          <p className="text-xs text-gray-500 mt-0.5">{video.uploaderId?.name} · {timeAgo(video.createdAt)}</p>
        </div>
        <div className="text-xs text-gray-500 flex-shrink-0">{formatDuration(video.duration)}</div>
      </Link>
    );
  }
  return (
    <Link to={`/video/${video._id}`} id={`video-${video._id}`}
      className="group rounded-xl overflow-hidden glass border border-transparent hover:border-primary-500/20 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-video bg-surface-800">
        {thumb && <img src={thumb} alt={video.title} className="w-full h-full object-cover" onError={e => e.target.style.display = 'none'} />}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
            <Play className="w-5 h-5 text-white ml-0.5" />
          </div>
        </div>
        {video.duration && (
          <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded">{formatDuration(video.duration)}</div>
        )}
        {video.aiTitle && (
          <div className="absolute top-2 left-2">
            <div className="flex items-center gap-1 bg-primary-600/80 backdrop-blur-sm text-white text-xs px-1.5 py-0.5 rounded">
              <Sparkles className="w-2.5 h-2.5" />AI
            </div>
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="text-sm font-medium text-white truncate">{video.aiTitle || video.title || 'Untitled'}</p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <div className="w-5 h-5 rounded-full bg-primary-600/40 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-medium text-primary-300">{video.uploaderId?.name?.[0]}</span>
          </div>
          <p className="text-xs text-gray-500 truncate">{video.uploaderId?.name} · {timeAgo(video.createdAt)}</p>
        </div>
      </div>
    </Link>
  );
}

// Sidebar filter modes
const FILTER_ALL = 'all';
const FILTER_RECENT = 'recent';
const FILTER_MINE = 'mine';

export default function DashboardPage() {
  const { user, workspaces, activeWorkspace, setActiveWorkspace, logout } = useAuth();
  const navigate = useNavigate();
  const [channels, setChannels] = useState([]);
  const [allVideos, setAllVideos] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [filter, setFilter] = useState(FILTER_ALL);
  const [showUpload, setShowUpload] = useState(false);
  const [showRecorder, setShowRecorder] = useState(false);
  const [showAiChat, setShowAiChat] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showMembersPanel, setShowMembersPanel] = useState(false);
  const [members, setMembers] = useState([]);
  const [view, setView] = useState('grid');
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const userMenuRef = useRef(null);

  useEffect(() => {
    if (activeWorkspace) { fetchWorkspaceData(); fetchVideos(); fetchNotifications(); }
  }, [activeWorkspace]);
  useEffect(() => { if (activeWorkspace) fetchVideos(); }, [activeChannel]);

  // Close user menu on outside click
  useEffect(() => {
    const h = (e) => { if (!userMenuRef.current?.contains(e.target)) setShowUserMenu(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  async function fetchWorkspaceData() {
    try {
      const { data } = await api.get(`/workspaces/${activeWorkspace.id}`);
      setChannels(data.channels || []);
    } catch (e) { console.error(e); }
  }

  async function fetchVideos() {
    setLoading(true);
    try {
      const params = { workspaceId: activeWorkspace.id };
      if (activeChannel) params.channelId = activeChannel._id;
      const { data } = await api.get('/videos', { params });
      setAllVideos(data.videos || []);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }

  async function fetchNotifications() {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.filter(n => !n.read));
    } catch { /* ignore */ }
  }

  async function fetchMembers() {
    try {
      const { data } = await api.get(`/workspaces/${activeWorkspace.id}/members`);
      setMembers(data);
    } catch (e) { console.error(e); }
  }

  // Apply sidebar filter
  const videos = (() => {
    if (filter === FILTER_RECENT) {
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      return allVideos.filter(v => new Date(v.createdAt) > cutoff);
    }
    if (filter === FILTER_MINE) {
      return allVideos.filter(v => v.uploaderId?._id === user?.id || v.uploaderId === user?.id);
    }
    return allVideos;
  })();

  const filterLabel = {
    [FILTER_ALL]: 'All Videos',
    [FILTER_RECENT]: 'Recent (Last 7 Days)',
    [FILTER_MINE]: 'My Videos',
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  const handleTeamMembersClick = async () => {
    setShowMembersPanel(true);
    if (members.length === 0) await fetchMembers();
  };

  const handleRecentClick = () => {
    setFilter(FILTER_RECENT);
    setActiveChannel(null);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-surface-950">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 flex flex-col border-r border-white/5 bg-surface-900/50">
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center">
            <span className="text-xl font-extrabold bg-gradient-to-r from-primary-400 via-primary-300 to-white bg-clip-text text-transparent tracking-tight">
              Gossip
            </span>
          </div>
        </div>

        {/* Workspace selector */}
        <div className="p-3 border-b border-white/5">
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl glass-hover cursor-pointer">
            <div className="w-7 h-7 bg-primary-600/30 rounded-md flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-primary-300">{activeWorkspace?.name?.[0]}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{activeWorkspace?.name}</p>
              <p className="text-xs text-gray-500 capitalize">{activeWorkspace?.role?.toLowerCase()}</p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          <button
            id="filter-all"
            onClick={() => { setFilter(FILTER_ALL); setActiveChannel(null); }}
            className={`sidebar-item w-full ${filter === FILTER_ALL && !activeChannel ? 'sidebar-item-active' : ''}`}>
            <LayoutGrid className="w-4 h-4 flex-shrink-0" />All Videos
          </button>
          <button
            id="filter-recent"
            onClick={handleRecentClick}
            className={`sidebar-item w-full ${filter === FILTER_RECENT ? 'sidebar-item-active' : ''}`}>
            <Clock className="w-4 h-4 flex-shrink-0" />Recent
          </button>
          <button
            id="filter-mine"
            onClick={() => { setFilter(FILTER_MINE); setActiveChannel(null); }}
            className={`sidebar-item w-full ${filter === FILTER_MINE ? 'sidebar-item-active' : ''}`}>
            <User className="w-4 h-4 flex-shrink-0" />My Videos
          </button>
          <button
            id="team-members-btn"
            onClick={handleTeamMembersClick}
            className="sidebar-item w-full">
            <Users className="w-4 h-4 flex-shrink-0" />Team Members
          </button>
          <Link to="/settings" id="settings-link" className="sidebar-item w-full flex">
            <Settings className="w-4 h-4 flex-shrink-0" />Settings
          </Link>

          {channels.length > 0 && (
            <>
              <div className="pt-4 pb-1 px-3">
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Channels</span>
              </div>
              {channels.map(ch => (
                <button key={ch._id} onClick={() => { setActiveChannel(ch); setFilter(FILTER_ALL); }}
                  className={`sidebar-item w-full ${activeChannel?._id === ch._id ? 'sidebar-item-active' : ''}`}>
                  <Hash className="w-4 h-4 flex-shrink-0" />{ch.name}
                </button>
              ))}
            </>
          )}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-white/5" ref={userMenuRef}>
          {showUserMenu && (
            <div className="mb-2 glass rounded-xl overflow-hidden border border-white/10 shadow-xl animate-slide-up">
              <Link to="/settings" onClick={() => setShowUserMenu(false)}
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
                <Settings className="w-4 h-4" />Settings
              </Link>
              <button onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors border-t border-white/5">
                <LogOut className="w-4 h-4" />Sign Out
              </button>
            </div>
          )}
          <button id="user-avatar-btn" onClick={() => setShowUserMenu(v => !v)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 transition-colors">
            <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-700 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-white">{user?.name?.[0]?.toUpperCase()}</span>
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 truncate">{user?.email}</p>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex items-center gap-4 px-6 py-4 border-b border-white/5 bg-surface-900/30">
          <SearchBar workspaceId={activeWorkspace?.id} />
          <button id="ai-chat-btn" onClick={() => setShowAiChat(!showAiChat)}
            className={`flex items-center gap-2 text-sm px-3 py-2 rounded-xl border transition-all duration-200 ${showAiChat ? 'bg-primary-600/20 border-primary-500/30 text-primary-300' : 'border-white/10 text-gray-400 hover:text-white hover:bg-white/5'}`}>
            <Sparkles className="w-4 h-4" />Ask AI
          </button>
          <button className="text-gray-500 hover:text-white transition-colors relative">
            <Bell className="w-5 h-5" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">{notifications.length}</span>
            )}
          </button>
          <div className="flex items-center bg-surface-800 rounded-xl p-1 gap-1">
            <button onClick={() => setView('grid')} className={`p-1.5 rounded-lg transition-colors ${view === 'grid' ? 'bg-surface-600 text-white' : 'text-gray-500 hover:text-white'}`}><LayoutGrid className="w-4 h-4" /></button>
            <button onClick={() => setView('list')} className={`p-1.5 rounded-lg transition-colors ${view === 'list' ? 'bg-surface-600 text-white' : 'text-gray-500 hover:text-white'}`}><List className="w-4 h-4" /></button>
          </div>
          <div className="relative">
            <button id="add-btn" onClick={() => setShowAddMenu(!showAddMenu)} className="btn-primary flex items-center gap-2 text-sm whitespace-nowrap">
              <Plus className="w-4 h-4" />New Video<ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showAddMenu && (
              <div className="absolute right-0 top-full mt-2 w-48 glass rounded-xl shadow-2xl border border-white/10 overflow-hidden z-40 animate-slide-up">
                <button id="upload-btn" onClick={() => { setShowUpload(true); setShowAddMenu(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-3 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
                  <Plus className="w-4 h-4 text-primary-400" />Upload File
                </button>
                <button id="record-btn" onClick={() => { setShowRecorder(true); setShowAddMenu(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-3 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors border-t border-white/5">
                  <Monitor className="w-4 h-4 text-red-400" />Record Screen
                </button>
              </div>
            )}
          </div>
        </header>
        {showAddMenu && <div className="fixed inset-0 z-30" onClick={() => setShowAddMenu(false)} />}

        {/* Video grid */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">
              {activeChannel ? `#${activeChannel.name}` : filterLabel[filter]}
              {!loading && <span className="text-gray-500 text-sm font-normal ml-2">({videos.length})</span>}
            </h2>
            {filter !== FILTER_ALL && (
              <button onClick={() => setFilter(FILTER_ALL)} className="text-xs text-gray-500 hover:text-white transition-colors flex items-center gap-1">
                <X className="w-3.5 h-3.5" />Clear filter
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24">
              <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : videos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 bg-surface-800 rounded-2xl flex items-center justify-center mb-4">
                <Video className="w-8 h-8 text-gray-600" />
              </div>
              <h3 className="text-white font-medium mb-1">
                {filter === FILTER_RECENT ? 'No videos in the last 7 days' : filter === FILTER_MINE ? 'You haven\'t uploaded any videos yet' : 'No videos yet'}
              </h3>
              <p className="text-gray-500 text-sm mb-5">Upload or record your first video to get started.</p>
              <div className="flex gap-3">
                <button onClick={() => setShowUpload(true)} className="btn-primary flex items-center gap-2 text-sm">
                  <Plus className="w-4 h-4" />Upload Video
                </button>
                <button onClick={() => setShowRecorder(true)} className="btn-secondary flex items-center gap-2 text-sm">
                  <Monitor className="w-4 h-4" />Record Screen
                </button>
              </div>
            </div>
          ) : view === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {videos.map(v => <VideoCard key={v._id} video={v} view="grid" />)}
            </div>
          ) : (
            <div className="space-y-2">
              {videos.map(v => <VideoCard key={v._id} video={v} view="list" />)}
            </div>
          )}
        </div>
      </main>

      {/* Team Members slide-over panel */}
      {showMembersPanel && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40 animate-fade-in" onClick={() => setShowMembersPanel(false)} />
          <div className="fixed right-0 top-0 h-full w-80 bg-surface-900 border-l border-white/10 z-50 flex flex-col animate-slide-up shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-white/5">
              <h2 className="font-semibold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-primary-400" />Team Members
              </h2>
              <button onClick={() => setShowMembersPanel(false)} className="text-gray-500 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {members.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-gray-500 text-sm">Loading...</div>
              ) : members.map(m => (
                <div key={m._id} className="flex items-center gap-3 p-3 rounded-xl glass">
                  <div className="w-9 h-9 rounded-full bg-primary-600/30 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-primary-300">{m.userId?.name?.[0]?.toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{m.userId?.name}</p>
                    <p className="text-xs text-gray-500 truncate">{m.userId?.email}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${m.role === 'OWNER' ? 'bg-yellow-500/20 text-yellow-400' : m.role === 'ADMIN' ? 'bg-blue-500/20 text-blue-400' : 'bg-gray-500/20 text-gray-400'}`}>
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-white/5">
              <Link to="/settings?tab=invites" onClick={() => setShowMembersPanel(false)}
                className="btn-primary w-full text-sm flex items-center justify-center gap-2">
                <Plus className="w-4 h-4" />Invite Members
              </Link>
            </div>
          </div>
        </>
      )}

      {/* Modals */}
      {showUpload && (
        <VideoUpload workspaceId={activeWorkspace?.id} channelId={activeChannel?._id}
          onSuccess={v => setAllVideos(p => [v, ...p])} onClose={() => setShowUpload(false)} />
      )}
      {showRecorder && (
        <Recorder workspaceId={activeWorkspace?.id} channelId={activeChannel?._id}
          onSuccess={v => setAllVideos(p => [v, ...p])} onClose={() => setShowRecorder(false)} />
      )}
      {showAiChat && (
        <AiChat workspaceId={activeWorkspace?.id} onClose={() => setShowAiChat(false)} />
      )}
    </div>
  );
}
