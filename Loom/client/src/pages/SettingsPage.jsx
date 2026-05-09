import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { Users, Link2, Trash2, Plus, Crown, Shield, User, Copy, Check, Settings, Hash, LogOut } from 'lucide-react';

const ROLE_ICONS = { OWNER: Crown, ADMIN: Shield, MEMBER: User };
const ROLE_COLORS = { OWNER: 'text-yellow-400', ADMIN: 'text-blue-400', MEMBER: 'text-gray-400' };

function TabBtn({ id, active, onClick, children }) {
  return (
    <button id={id} onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-xl transition-all ${active ? 'bg-primary-600/20 text-white border border-primary-500/20' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
      {children}
    </button>
  );
}

export default function SettingsPage() {
  const { user, activeWorkspace } = useAuth();
  const [tab, setTab] = useState('members');
  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [channels, setChannels] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [inviteLink, setInviteLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [newChannel, setNewChannel] = useState('');
  const [loading, setLoading] = useState(false);
  const [wsName, setWsName] = useState('');
  const [saving, setSaving] = useState(false);

  const wsId = activeWorkspace?.id;

  useEffect(() => {
    if (!wsId) return;
    loadAll();
  }, [wsId]);

  async function loadAll() {
    try {
      const [{ data: m }, { data: i }, { data: ws }] = await Promise.all([
        api.get(`/workspaces/${wsId}/members`),
        api.get(`/workspaces/${wsId}/invites`).catch(() => ({ data: [] })),
        api.get(`/workspaces/${wsId}`),
      ]);
      setMembers(m);
      setInvites(i);
      setChannels(ws.channels || []);
      setWsName(ws.workspace?.name || '');
    } catch (e) { console.error(e); }
  }

  const sendInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail) return;
    setLoading(true);
    try {
      const { data } = await api.post(`/workspaces/${wsId}/invite`, { email: inviteEmail, role: inviteRole });
      setInviteLink(data.inviteUrl);
      setInviteEmail('');
      await loadAll();
    } catch (err) { alert(err.response?.data?.error || 'Failed to send invite'); }
    finally { setLoading(false); }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const removeMember = async (userId) => {
    if (!window.confirm('Remove this member?')) return;
    await api.delete(`/workspaces/${wsId}/members/${userId}`);
    setMembers(m => m.filter(x => x.userId?._id !== userId));
  };

  const addChannel = async (e) => {
    e.preventDefault();
    if (!newChannel.trim()) return;
    const { data } = await api.post(`/workspaces/${wsId}/channels`, { name: newChannel });
    setChannels(c => [...c, data]);
    setNewChannel('');
  };

  const deleteChannel = async (channelId) => {
    await api.delete(`/workspaces/${wsId}/channels/${channelId}`);
    setChannels(c => c.filter(x => x._id !== channelId));
  };

  const saveWorkspaceName = async (e) => {
    e.preventDefault();
    setSaving(true);
    await api.patch(`/workspaces/${wsId}`, { name: wsName }).catch(() => {});
    setSaving(false);
  };

  return (
    <div className="min-h-screen bg-surface-950">
      <header className="border-b border-white/5 bg-surface-900/50 px-6 py-4">
        <h1 className="text-lg font-semibold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-primary-400" />
          Workspace Settings
          <span className="text-gray-500 font-normal text-sm">· {activeWorkspace?.name}</span>
        </h1>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-8">
        <div className="flex gap-2 mb-8">
          <TabBtn id="tab-general" active={tab === 'general'} onClick={() => setTab('general')}>General</TabBtn>
          <TabBtn id="tab-members" active={tab === 'members'} onClick={() => setTab('members')}>
            <span className="flex items-center gap-2"><Users className="w-3.5 h-3.5" />Members ({members.length})</span>
          </TabBtn>
          <TabBtn id="tab-invites" active={tab === 'invites'} onClick={() => setTab('invites')}>
            <span className="flex items-center gap-2"><Link2 className="w-3.5 h-3.5" />Invites</span>
          </TabBtn>
          <TabBtn id="tab-channels" active={tab === 'channels'} onClick={() => setTab('channels')}>
            <span className="flex items-center gap-2"><Hash className="w-3.5 h-3.5" />Channels</span>
          </TabBtn>
        </div>

        {/* General */}
        {tab === 'general' && (
          <div className="glass rounded-2xl p-6 space-y-5">
            <h2 className="font-semibold text-white">Workspace Details</h2>
            <form onSubmit={saveWorkspaceName} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Workspace Name</label>
                <input value={wsName} onChange={e => setWsName(e.target.value)} className="input-field" />
              </div>
              <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? 'Saving...' : 'Save Changes'}</button>
            </form>
          </div>
        )}

        {/* Members */}
        {tab === 'members' && (
          <div className="glass rounded-2xl overflow-hidden">
            {members.map(m => {
              const RoleIcon = ROLE_ICONS[m.role] || User;
              return (
                <div key={m._id} className="flex items-center gap-3 px-5 py-4 border-b border-white/5 last:border-0">
                  <div className="w-9 h-9 rounded-full bg-primary-600/30 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-primary-300">{m.userId?.name?.[0]?.toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white">{m.userId?.name}</p>
                    <p className="text-xs text-gray-500">{m.userId?.email}</p>
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-medium ${ROLE_COLORS[m.role]}`}>
                    <RoleIcon className="w-3 h-3" />{m.role}
                  </div>
                  {m.role !== 'OWNER' && activeWorkspace?.role === 'OWNER' && (
                    <button onClick={() => removeMember(m.userId?._id)} className="text-gray-600 hover:text-red-400 transition-colors p-1">
                      <LogOut className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Invites */}
        {tab === 'invites' && (
          <div className="space-y-5">
            <div className="glass rounded-2xl p-6">
              <h2 className="font-semibold text-white mb-4">Invite a Team Member</h2>
              <form onSubmit={sendInvite} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Email address</label>
                  <input id="invite-email" type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
                    placeholder="colleague@company.com" className="input-field" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Role</label>
                  <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} className="input-field">
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
                <button id="invite-submit" type="submit" disabled={loading} className="btn-primary text-sm">
                  {loading ? 'Sending...' : 'Send Invite'}
                </button>
              </form>

              {inviteLink && (
                <div className="mt-5 p-4 bg-surface-800/60 rounded-xl border border-white/8 animate-fade-in">
                  <p className="text-xs text-gray-400 mb-2 font-medium">
                    {inviteLink.includes('EMAIL_USER') ? 'Email not configured — share this link manually:' : 'Invite link (also emailed):'}
                  </p>
                  <div className="flex items-center gap-2">
                    <input readOnly value={inviteLink} className="input-field py-2 text-xs flex-1" />
                    <button onClick={copyLink} className="btn-secondary py-2 px-3 flex-shrink-0">
                      {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {invites.length > 0 && (
              <div className="glass rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-white/5">
                  <p className="text-sm font-medium text-gray-400">Pending Invites</p>
                </div>
                {invites.map(inv => (
                  <div key={inv._id} className="flex items-center gap-3 px-5 py-3 border-b border-white/5 last:border-0">
                    <div className="flex-1">
                      <p className="text-sm text-white">{inv.email}</p>
                      <p className="text-xs text-gray-500">
                        {inv.role} · Expires {new Date(inv.expiresAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button onClick={() => api.delete(`/workspaces/${wsId}/invites/${inv._id}`).then(loadAll)}
                      className="text-gray-600 hover:text-red-400 transition-colors p-1"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Channels */}
        {tab === 'channels' && (
          <div className="space-y-5">
            <div className="glass rounded-2xl p-6">
              <h2 className="font-semibold text-white mb-4">Create Channel</h2>
              <form onSubmit={addChannel} className="flex gap-3">
                <input id="new-channel" value={newChannel} onChange={e => setNewChannel(e.target.value)}
                  placeholder="e.g. engineering" className="input-field flex-1" />
                <button type="submit" className="btn-primary flex items-center gap-2 text-sm px-4">
                  <Plus className="w-4 h-4" />Add
                </button>
              </form>
            </div>
            <div className="glass rounded-2xl overflow-hidden">
              {channels.length === 0 ? (
                <div className="p-8 text-center text-gray-500 text-sm">No channels yet</div>
              ) : channels.map(ch => (
                <div key={ch._id} className="flex items-center gap-3 px-5 py-3 border-b border-white/5 last:border-0">
                  <Hash className="w-4 h-4 text-primary-400 flex-shrink-0" />
                  <span className="text-sm text-white flex-1">{ch.name}</span>
                  <button onClick={() => deleteChannel(ch._id)} className="text-gray-600 hover:text-red-400 transition-colors p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
