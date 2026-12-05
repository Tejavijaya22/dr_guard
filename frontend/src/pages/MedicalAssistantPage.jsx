import React, { useState } from 'react';
import { MessageSquareHeart, Send, Loader2, ShieldAlert, AlertTriangle } from 'lucide-react';
import { chatWithAssistant } from '../services/api';
import { useLangA11y } from '../context/LanguageAccessibilityContext';

const STARTER_PROMPTS = [
  'What is Diabetic Retinopathy and what are its 5 stages?',
  'How does OpenCV Image Quality Assessment help retinal screening?',
  'What does a Grad-CAM heatmap show and what are its limitations?',
  'How can people with diabetes help prevent diabetic retinopathy?',
];

export default function MedicalAssistantPage() {
  const { language } = useLangA11y();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hello! I am the DR-Guard Educational Medical Information Assistant. Ask me general questions about diabetic retinopathy, its stages, retinal imaging, eye health prevention, or how DR-Guard works. I cannot diagnose patients, interpret uploaded images, or prescribe medications.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sendMessage = async (text) => {
    const clean = text.trim();
    if (!clean || loading) return;
    setError('');
    const nextHistory = [...messages, { role: 'user', content: clean }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await chatWithAssistant({
        message: clean,
        history: messages,
        language,
      });
      setMessages([...nextHistory, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setError(err.message || 'Educational assistant is currently unavailable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <MessageSquareHeart className="w-6 h-6 text-violet-600" />
          <span>Educational Medical Information Assistant</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Powered by Gemini API • Supports English, Telugu, and Hindi based on your selected header language.
        </p>
      </div>

      {/* Starter questions */}
      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => sendMessage(q)}
            className="text-xs px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:border-violet-400 text-slate-700 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col h-[500px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-violet-600 text-white rounded-br-sm'
                    : 'bg-slate-100 text-slate-800 rounded-bl-sm border border-slate-200'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
              <span>Generating educational explanation...</span>
            </div>
          )}
        </div>

        {error && (
          <div className="mx-4 mb-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a general question about Diabetic Retinopathy or DR-Guard..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-violet-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
