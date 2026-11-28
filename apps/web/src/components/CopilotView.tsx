import React, { useRef, useState } from 'react';
import { Bot, Send, User, ShieldCheck, Info } from 'lucide-react';
import { api, ApiError } from '../api';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  citations?: string[];
  source?: 'gemini' | 'deterministic';
  sourceNote?: string;
}

const QUICK_PROMPTS = [
  'What should I prioritize today?',
  'What do I have tomorrow?',
  'Where do my meetings overlap?',
  'Can I finish everything in time?',
];

export const CopilotView: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: 'Ask me about your own tasks, deadlines and commitments. I answer only from what is stored in Campus Diary — I will not invent a task or a deadline.',
      source: 'deterministic',
      sourceNote: 'Deterministic summary. Numbers always come from your saved data.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const send = async (query?: string) => {
    const text = (query ?? input).trim();
    if (!text || loading) return;

    setMessages((previous) => [...previous, { role: 'user', text }]);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const response = await api.queryCopilot(text);
      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          text: response.answer,
          citations: response.citations,
          source: response.source,
          sourceNote: response.sourceNote,
        },
      ]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not answer that question.');
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
      });
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-4">
      <div className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-teal-600 flex items-center justify-center text-white">
            <Bot size={19} aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-bold text-base text-ink-900">Copilot</h1>
            <p className="text-xs text-ink-500">
              Read-only answers grounded in your saved tasks, events and conflicts.
            </p>
          </div>
        </div>

        <span className="flex items-center gap-1.5 text-xs text-teal-700 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-200">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Read-only · no writes</span>
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => send(prompt)}
            disabled={loading}
            className="px-3 py-1.5 rounded-md bg-paper border border-ink-200 text-ink-700 hover:border-teal-500 hover:text-teal-700 text-xs font-medium disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
        >
          {error}
        </div>
      )}

      <div
        ref={logRef}
        className="bg-paper rounded-xl border border-ink-100 p-4 sm:p-5 space-y-4 max-h-[55vh] overflow-y-auto"
        aria-live="polite"
        aria-label="Conversation"
      >
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex gap-2.5 text-xs ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {message.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-teal-600 flex items-center justify-center text-white shrink-0 mt-0.5">
                <Bot size={14} aria-hidden="true" />
              </div>
            )}

            <div
              className={`p-3.5 rounded-xl max-w-[85%] ${
                message.role === 'user'
                  ? 'bg-teal-600 text-white'
                  : 'bg-offwhite border border-ink-100 text-ink-900'
              }`}
            >
              <p className="whitespace-pre-wrap leading-relaxed">{message.text}</p>

              {message.citations && message.citations.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-ink-200 flex flex-wrap gap-1.5">
                  <span className="font-bold text-ink-500 uppercase text-[10px] self-center">
                    From your data:
                  </span>
                  {message.citations.map((citation, citationIndex) => (
                    <span
                      key={citationIndex}
                      className="px-1.5 py-0.5 bg-paper rounded border border-ink-200 text-ink-700 font-mono text-[10px]"
                    >
                      {citation}
                    </span>
                  ))}
                </div>
              )}

              {message.role === 'assistant' && message.sourceNote && (
                <p className="mt-2 text-[10px] text-ink-500 flex items-start gap-1">
                  <Info size={11} className="mt-px shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">
                      {message.source === 'gemini' ? 'Gemini' : 'Rule-based'}:
                    </span>{' '}
                    {message.sourceNote}
                  </span>
                </p>
              )}
            </div>

            {message.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-ink-800 flex items-center justify-center text-white shrink-0 mt-0.5">
                <User size={14} aria-hidden="true" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <p className="text-xs text-ink-500 italic flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-teal-600 flex items-center justify-center text-white shrink-0 animate-pulse">
              <Bot size={14} aria-hidden="true" />
            </span>
            Checking your saved data…
          </p>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        className="flex gap-2"
      >
        <label htmlFor="copilot-input" className="sr-only">
          Ask the copilot a question
        </label>
        <input
          id="copilot-input"
          type="text"
          placeholder="e.g. What is due before Friday?"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          disabled={loading}
          className="flex-1 px-4 py-3 bg-paper border border-ink-200 rounded-xl text-xs text-ink-900 focus:border-teal-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-2 disabled:opacity-50"
        >
          <Send size={14} aria-hidden="true" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};
