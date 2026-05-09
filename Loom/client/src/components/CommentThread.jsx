import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Send, Loader2, MessageSquare, Clock } from 'lucide-react';

function formatMs(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function Avatar({ name }) {
  return (
    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0">
      <span className="text-xs font-bold text-white">{name?.[0]?.toUpperCase()}</span>
    </div>
  );
}

function CommentBubble({ comment, currentTimeMs, onSeek }) {
  return (
    <div className="flex gap-2.5">
      <Avatar name={comment.authorId?.name} />
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold text-white">{comment.authorId?.name}</span>
          {comment.timestampMs != null && (
            <button
              onClick={() => onSeek?.(comment.timestampMs / 1000)}
              className="flex items-center gap-1 text-xs text-primary-400 hover:text-primary-300 transition-colors font-mono"
            >
              <Clock className="w-2.5 h-2.5" />
              {formatMs(comment.timestampMs)}
            </button>
          )}
          <span className="text-xs text-gray-600">
            {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div className="bg-surface-800/60 rounded-xl rounded-tl-sm px-3 py-2">
          <p className="text-sm text-gray-300 leading-relaxed">{comment.content}</p>
        </div>

        {/* Reactions */}
        {comment.reactions?.length > 0 && (
          <div className="flex gap-1 mt-1.5 flex-wrap">
            {Object.entries(
              comment.reactions.reduce((acc, r) => {
                acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                return acc;
              }, {})
            ).map(([emoji, count]) => (
              <span
                key={emoji}
                className="text-xs bg-surface-800 border border-white/8 rounded-full px-2 py-0.5 cursor-pointer hover:border-primary-500/40 transition-colors"
              >
                {emoji} {count}
              </span>
            ))}
          </div>
        )}

        {/* Replies */}
        {comment.replies?.length > 0 && (
          <div className="ml-2 mt-2 space-y-2 border-l-2 border-white/5 pl-3">
            {comment.replies.map((r) => (
              <div key={r._id} className="flex gap-2">
                <Avatar name={r.authorId?.name} />
                <div>
                  <span className="text-xs font-semibold text-gray-400 mr-2">{r.authorId?.name}</span>
                  <p className="text-sm text-gray-400">{r.content}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CommentThread({ videoId, currentTimeMs, onSeek }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [anchorTime, setAnchorTime] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get(`/videos/${videoId}/comments`)
      .then(({ data }) => setComments(data))
      .catch(console.error);

    // Socket.io real-time
    // Connect to same host in production, localhost in dev
    const socketUrl = import.meta.env.PROD ? window.location.origin : 'http://localhost:5000';
    const socket = io(socketUrl);
    socket.emit('join-video', videoId);
    if (user?._id) socket.emit('join-user', user._id);

    socket.on('new-comment', (c) => {
      setComments((prev) => [...prev, c]);
    });

    return () => {
      socket.emit('leave-video', videoId);
      socket.disconnect();
    };
  }, [videoId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const submit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    setSubmitting(true);
    try {
      await api.post(`/videos/${videoId}/comments`, {
        content: input.trim(),
        timestampMs: anchorTime ? currentTimeMs : null,
      });
      setInput('');
      setAnchorTime(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Comments list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
            <MessageSquare className="w-10 h-10 text-gray-700" />
            <p className="text-gray-500 text-sm">No comments yet</p>
            <p className="text-gray-600 text-xs">Start the conversation below</p>
          </div>
        ) : (
          comments.map((c) => (
            <CommentBubble key={c._id} comment={c} currentTimeMs={currentTimeMs} onSeek={onSeek} />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-white/5 p-4">
        {/* Timestamp anchor toggle */}
        <button
          onClick={() => setAnchorTime(!anchorTime)}
          className={`flex items-center gap-1.5 text-xs mb-2 transition-colors ${
            anchorTime ? 'text-primary-400' : 'text-gray-600 hover:text-gray-400'
          }`}
        >
          <Clock className="w-3 h-3" />
          {anchorTime ? `Anchored at ${formatMs(currentTimeMs)}` : 'Add timestamp anchor'}
        </button>

        <form onSubmit={submit} className="flex gap-2 items-end">
          <div className="flex-1">
            <textarea
              id="comment-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(e); }
              }}
              placeholder="Write a comment... @mention teammates"
              rows={2}
              className="input-field resize-none text-sm py-2.5"
            />
          </div>
          <button
            id="comment-submit"
            type="submit"
            disabled={submitting || !input.trim()}
            className="btn-primary p-2.5 flex-shrink-0"
          >
            {submitting
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Send className="w-4 h-4" />
            }
          </button>
        </form>
      </div>
    </div>
  );
}
