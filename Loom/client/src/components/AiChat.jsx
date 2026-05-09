import { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import { Bot, Send, X, Loader2, Video, Sparkles, AlertCircle } from 'lucide-react';

function formatMs(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function AiChat({ workspaceId, onClose }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi! Ask me anything about your team's videos — I'll search through transcripts to answer." }
  ]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || streaming) return;

    const history = messages.map(m => ({ role: m.role, content: m.content }));

    // Add user message
    const userMsg = { role: 'user', content: text };
    const assistantMsg = { role: 'assistant', content: '', streaming: true, citations: [] };

    setMessages(prev => [...prev, userMsg, assistantMsg]);
    setInput('');
    setStreaming(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
        },
        body: JSON.stringify({ message: text, workspaceId, history }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: 'Server error' }));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));

            if (data.text) {
              accumulated += data.text;
              const acc = accumulated; // capture for closure
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { ...updated[updated.length - 1], content: acc };
                return updated;
              });
            }

            if (data.error) {
              throw new Error(data.error);
            }

            if (data.done) {
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...updated[updated.length - 1],
                  streaming: false,
                  citations: data.citations || [],
                };
                return updated;
              });
            }
          } catch (parseErr) {
            // skip malformed lines
          }
        }
      }
    } catch (err) {
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: 'assistant',
          content: `Sorry, something went wrong: ${err.message}`,
          streaming: false,
          citations: [],
          error: true,
        };
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  };

  const SUGGESTIONS = [
    'What decisions were made recently?',
    'What are the open action items?',
    'Summarize the product roadmap',
  ];

  return (
    <div className="fixed bottom-6 right-6 w-96 h-[540px] glass rounded-2xl shadow-2xl border border-white/10 flex flex-col z-50 animate-slide-up">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/5 flex-shrink-0">
        <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">AI Knowledge Assistant</p>
          <p className="text-xs text-gray-500">Searches your video library</p>
        </div>
        <button id="ai-chat-close" onClick={onClose}
          className="text-gray-500 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-primary-600/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                {msg.error
                  ? <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                  : <Bot className="w-3.5 h-3.5 text-primary-400" />
                }
              </div>
            )}
            <div className={`max-w-[85%] flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`px-3 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap
                ${msg.role === 'user'
                  ? 'bg-primary-600 text-white rounded-tr-sm'
                  : msg.error
                    ? 'bg-red-500/10 border border-red-500/20 text-red-400 rounded-tl-sm'
                    : 'bg-surface-800/60 text-gray-300 rounded-tl-sm border border-white/5'
                }`}>
                {msg.streaming && !msg.content ? (
                  <span className="flex gap-1 items-center py-0.5">
                    {[0, 150, 300].map(d => (
                      <span key={d} className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                        style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </span>
                ) : msg.content}
              </div>

              {/* Citations */}
              {msg.citations?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {msg.citations.map((c, j) => (
                    <a key={j} href={`/video/${c.videoId}?t=${c.startMs}`}
                      className="flex items-center gap-1 text-xs bg-primary-600/20 border border-primary-500/20 text-primary-300 px-2 py-1 rounded-full hover:bg-primary-600/30 transition-colors">
                      <Video className="w-3 h-3" />
                      Source {j + 1} · {formatMs(c.startMs)}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Suggestions (only on first message) */}
        {messages.length === 1 && (
          <div className="space-y-2">
            <p className="text-xs text-gray-600 text-center">Try asking:</p>
            {SUGGESTIONS.map(s => (
              <button key={s}
                onClick={() => { setInput(s); inputRef.current?.focus(); }}
                className="w-full text-left text-xs text-gray-400 bg-surface-800/40 hover:bg-surface-800/70 border border-white/5 rounded-xl px-3 py-2 transition-colors">
                {s}
              </button>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-white/5 p-3 flex-shrink-0">
        <form onSubmit={send} className="flex gap-2 items-end">
          <textarea
            ref={inputRef}
            id="ai-chat-input"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Ask about your team's videos..."
            rows={2}
            disabled={streaming}
            className="input-field resize-none text-sm py-2 flex-1"
          />
          <button id="ai-chat-send" type="submit"
            disabled={streaming || !input.trim()}
            className="btn-primary p-2.5 flex-shrink-0">
            {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}
