import React, { useState } from 'react';
import { Bot, Send, Sparkles, User, ShieldCheck } from 'lucide-react';
import { api } from '../api';

export const CopilotView: React.FC = () => {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; citations?: string[] }>>([
    {
      role: 'assistant',
      text: "Hello Aarav! I'm your Campus AI Copilot. I'm strictly grounded in your real assignments, exams, and class schedule. Ask me anything about your upcoming deadlines or priority trade-offs!",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const quickPrompts = [
    'What should I prioritize today?',
    'Can I finish everything before Friday?',
    'Where do my meetings overlap?',
    'Why is my assignment at risk?',
  ];

  const handleSend = async (queryText?: string) => {
    const q = queryText || input;
    if (!q.trim() || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (!queryText) setInput('');
    setLoading(true);

    try {
      const res = await api.queryCopilot(q);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.answer, citations: res.citations },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Sorry, I encountered an error: ${err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6 flex flex-col h-[calc(100vh-64px)]">
      {/* Header */}
      <div className="bg-white rounded-xl border border-ink-100 p-5 shadow-sm flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center text-white">
            <Bot size={20} />
          </div>
          <div>
            <h1 className="font-bold text-base text-ink-900">Campus AI Copilot</h1>
            <p className="text-xs text-ink-500">
              Grounded in your real tasks, classes, and deadlines using DeepSeek V4 Flash
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
          <ShieldCheck size={14} />
          <span>Grounded in DB</span>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2 shrink-0">
        {quickPrompts.map((qp, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(qp)}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-white border border-ink-100 text-ink-700 hover:border-teal-500 hover:text-teal-700 text-xs font-medium shadow-sm transition-colors"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div className="flex-1 bg-white rounded-xl border border-ink-100 p-6 overflow-y-auto space-y-4 shadow-sm">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex gap-3 text-xs leading-relaxed ${
              m.role === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            {m.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-teal-600 flex items-center justify-center text-white shrink-0 mt-0.5">
                <Bot size={15} />
              </div>
            )}

            <div
              className={`p-4 rounded-xl max-w-xl ${
                m.role === 'user'
                  ? 'bg-teal-600 text-white rounded-br-none'
                  : 'bg-offwhite border border-ink-100 text-ink-900 rounded-bl-none'
              }`}
            >
              <div className="whitespace-pre-wrap">{m.text}</div>

              {m.citations && m.citations.length > 0 && (
                <div className="mt-3 pt-2 border-t border-ink-200/50 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="font-bold text-ink-600 uppercase">Grounded In:</span>
                  {m.citations.map((c, cIdx) => (
                    <span key={cIdx} className="px-1.5 py-0.5 bg-white rounded border border-ink-200 text-ink-700 font-mono">
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {m.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-ink-800 flex items-center justify-center text-white shrink-0 mt-0.5">
                <User size={15} />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 text-xs items-center text-ink-500">
            <div className="w-7 h-7 rounded-full bg-teal-600 flex items-center justify-center text-white shrink-0 animate-pulse">
              <Bot size={15} />
            </div>
            <span className="italic">DeepSeek is analyzing your academic workload...</span>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex gap-2 shrink-0"
      >
        <input
          type="text"
          placeholder="Ask a question about your deadlines, meetings, or priority order..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          className="flex-1 px-4 py-3 bg-white border border-ink-100 rounded-xl text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-sm"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <Send size={15} />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};
