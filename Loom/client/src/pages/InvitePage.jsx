import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Video, CheckCircle, Loader2, AlertCircle } from 'lucide-react';

export default function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, refetchMe } = useAuth();
  const [status, setStatus] = useState('loading'); // loading|success|error
  const [message, setMessage] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');

  useEffect(() => {
    if (!user) {
      // Not logged in — redirect to register with invite token preserved
      navigate(`/register?invite=${token}`, { replace: true });
      return;
    }
    acceptInvite();
  }, [user]);

  const acceptInvite = async () => {
    try {
      const { data } = await api.post(`/invites/${token}/accept`);
      setWorkspaceName(data.workspaceName);
      await refetchMe(); // refresh workspace list in AuthContext
      setStatus('success');
      setTimeout(() => navigate('/dashboard'), 2000);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Failed to accept invite');
      setStatus('error');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary-600/20 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-primary-500/10 rounded-full blur-3xl animate-pulse-slow" />
      </div>

      <div className="glass rounded-2xl p-10 w-full max-w-sm text-center shadow-2xl animate-slide-up relative z-10">
        <div className="w-14 h-14 bg-gradient-to-br from-primary-500 to-primary-700 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg shadow-primary-900/40">
          <Video className="w-7 h-7 text-white" />
        </div>

        {status === 'loading' && (
          <>
            <Loader2 className="w-8 h-8 text-primary-400 animate-spin mx-auto mb-3" />
            <p className="text-white font-medium">Accepting invitation...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle className="w-10 h-10 text-green-400 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-white mb-2">You're in! 🎉</h2>
            <p className="text-gray-400 text-sm">Welcome to <strong className="text-white">{workspaceName}</strong></p>
            <p className="text-gray-600 text-xs mt-2">Redirecting to dashboard...</p>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-white mb-2">Invalid Invite</h2>
            <p className="text-red-400 text-sm mb-5">{message}</p>
            <button onClick={() => navigate('/dashboard')} className="btn-primary text-sm">
              Go to Dashboard
            </button>
          </>
        )}
      </div>
    </div>
  );
}
