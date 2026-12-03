import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  X,
  SendHorizontal,
  Sparkles,
  MapPin,
  Navigation,
  ArrowRight,
  RotateCcw,
  Loader2
} from 'lucide-react';
import { chatApi } from '../../api/chat.api';
import { useTheme } from '../../context/ThemeContext';
import { useUserLocation } from '../../context/LocationContext';
import { useAuth } from '../../context/AuthContext';
import { formatEventDate } from '../../utils/date';
import { formatDistanceLabel } from '../../utils/geo';

function createGreeting(user, userLocation) {
  const firstName = user?.fullName ? user.fullName.split(' ')[0] : null;
  const locText = userLocation?.label ? ` around ${userLocation.label}` : '';
  return {
    id: 'greeting',
    role: 'assistant',
    text: `${firstName ? `Hi ${firstName}! ` : 'Hi! '}Ask me about live shows${locText}, ticket prices, 10-minute holds, or your bookings & QR passes.`,
    events: [],
    quickLinks: []
  };
}

export default function ChatWidget() {
  const { isDark } = useTheme();
  const { userLocation } = useUserLocation();
  const { user, isAuthenticated } = useAuth();

  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState(() => [createGreeting(user, userLocation)]);

  const scrollEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'greeting' ? [createGreeting(user, userLocation)] : prev
    );
  }, [user?._id, user?.fullName, userLocation?.label]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, messages.length, sending]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const starterPrompts = [
    userLocation ? `Shows near ${userLocation.cityName || 'me'}` : 'Concerts in Mumbai',
    'Events this weekend',
    isAuthenticated ? 'Check my bookings & tickets' : 'How do 10-min holds work?',
    'How do QR passes work?'
  ];

  const handleReset = () => {
    setMessages([createGreeting(user, userLocation)]);
    setInputText('');
  };

  const submitMessage = async (rawText) => {
    const text = String(rawText ?? inputText).trim();
    if (!text || sending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      events: [],
      quickLinks: []
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'greeting')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setSending(true);

    try {
      const res = await chatApi.sendMessage({
        message: text,
        history: historyPayload,
        userLocation: userLocation
          ? {
              lat: Number(userLocation.lat),
              lng: Number(userLocation.lng),
              label: userLocation.label || null
            }
          : null
      });

      const payload = res.data || {};
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: payload.reply || 'Here is what I found on ReserveX.',
          events: Array.isArray(payload.events) ? payload.events : [],
          quickLinks: Array.isArray(payload.quickLinks) ? payload.quickLinks : [],
          provider: payload.provider
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Sorry, the concierge is temporarily unreachable. You can browse all live events directly below.',
          events: [],
          quickLinks: [{ label: 'Browse All Events', to: '/events' }]
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitMessage();
  };

  return (
    <>
      {/* Expandable Concierge Drawer */}
      {open && (
        <section
          aria-label="ReserveX Concierge chat"
          className={`fixed bottom-20 right-4 sm:right-5 z-50 w-[370px] max-w-[calc(100vw-2rem)] h-[500px] max-h-[calc(100vh-7rem)] rounded-2xl border flex flex-col overflow-hidden animate-modal-in backdrop-blur-2xl ${
            isDark
              ? 'bg-[#0C0F18]/95 border-white/15 text-[#F4F1EA] shadow-[0_24px_60px_rgba(0,0,0,0.8)]'
              : 'bg-white border-slate-200 text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.18)]'
          }`}
        >
          {/* Header */}
          <div
            className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
              isDark ? 'bg-white/[0.04] border-white/10' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                data-photo-overlay="true"
                className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF4D2D] to-[#D9381E] flex items-center justify-center text-white shrink-0 shadow-sm"
              >
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-slate-950'}`}>
                  ReserveX Concierge
                </h2>
                <p className={`text-[11px] font-mono truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {userLocation ? `Near ${userLocation.label}` : 'Live Events • Holds • QR Help'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Reset conversation"
                aria-label="Reset conversation"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:text-white hover:bg-white/10'
                    : 'text-slate-500 hover:text-slate-950 hover:bg-slate-200/70'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close concierge chat"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:text-white hover:bg-white/10'
                    : 'text-slate-500 hover:text-slate-950 hover:bg-slate-200/70'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}>
                  <div
                    data-photo-overlay={isUser ? 'true' : undefined}
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-[#D9381E] text-white rounded-br-sm shadow-sm'
                        : isDark
                        ? 'bg-white/[0.06] border border-white/10 text-slate-100 rounded-bl-sm'
                        : 'bg-slate-100 border border-slate-200 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {/* Grounded Live Event Recommendation Cards */}
                  {!isUser && msg.events?.length > 0 && (
                    <div className="w-full space-y-1.5 pt-0.5">
                      {msg.events.map((ev) => {
                        const distLabel = formatDistanceLabel(ev.distanceKm);
                        return (
                          <Link
                            key={ev._id}
                            to={`/events/${ev._id}`}
                            onClick={() => setOpen(false)}
                            className={`block rounded-xl border p-2.5 transition-all hover:-translate-y-0.5 ${
                              isDark
                                ? 'bg-[#121624] border-white/10 hover:border-[#FF4D2D]/50 text-white'
                                : 'bg-white border-slate-200 hover:border-[#D9381E]/60 text-slate-900 shadow-sm'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-bold line-clamp-1">{ev.title}</p>
                              <span
                                className={`font-mono text-[11px] font-bold shrink-0 ${
                                  isDark ? 'text-[#FDBA74]' : 'text-[#D9381E]'
                                }`}
                              >
                                {ev.minPriceFormatted}
                              </span>
                            </div>
                            <div
                              className={`mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] ${
                                isDark ? 'text-slate-400' : 'text-slate-600'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1 truncate max-w-[175px]">
                                <MapPin className="w-3 h-3 shrink-0 text-[#D9381E]" />
                                <span className="truncate">{ev.venue}</span>
                              </span>
                              <span>•</span>
                              <span>{formatEventDate(ev.startsAt, 'dd MMM')}</span>
                              {distLabel && (
                                <span
                                  className={`inline-flex items-center gap-1 font-mono font-semibold ${
                                    isDark ? 'text-[#7DD3FC]' : 'text-[#0369A1]'
                                  }`}
                                >
                                  <Navigation className="w-2.5 h-2.5" />
                                  {distLabel}
                                </span>
                              )}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}

                  {/* Quick Navigation Links */}
                  {!isUser && msg.quickLinks?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.quickLinks.map((ql) => (
                        <Link
                          key={ql.to}
                          to={ql.to}
                          onClick={() => setOpen(false)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors ${
                            isDark
                              ? 'bg-white/[0.05] border-white/15 text-[#7DD3FC] hover:bg-white/10'
                              : 'bg-slate-50 border-slate-200 text-[#0369A1] hover:bg-slate-100'
                          }`}
                        >
                          <span>{ql.label}</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="flex items-start">
                <div
                  className={`inline-flex items-center gap-2 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs border ${
                    isDark
                      ? 'bg-white/[0.06] border-white/10 text-slate-300'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D9381E]" />
                  <span>Checking ReserveX...</span>
                </div>
              </div>
            )}

            {/* Starter Suggestion Chips when conversation is fresh */}
            {messages.length === 1 && !sending && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitMessage(prompt)}
                    className={`px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition-all active:scale-95 cursor-pointer ${
                      isDark
                        ? 'bg-white/[0.04] border-white/15 text-slate-200 hover:border-[#FF4D2D]/50 hover:text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-[#D9381E] hover:text-[#D9381E] shadow-sm'
                    }`}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleFormSubmit}
            className={`p-3 border-t flex items-center gap-2 ${
              isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              maxLength={500}
              aria-label="Ask ReserveX Concierge"
              placeholder="Ask about shows, cities, or holds..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={sending}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-[#090A0E] border-white/15 text-white placeholder-slate-400 focus:border-[#FF4D2D] focus:ring-[#FF4D2D]/20'
                  : 'bg-white border-slate-200 text-slate-900 placeholder-slate-500 focus:border-[#D9381E] focus:ring-[#D9381E]/15'
              }`}
            />
            <button
              type="submit"
              data-photo-overlay="true"
              disabled={!inputText.trim() || sending}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-[#D9381E] hover:bg-[#C92C12] disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer shadow-sm"
            >
              <SendHorizontal className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        data-photo-overlay="true"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Close ReserveX Concierge' : 'Open ReserveX Concierge'}
        className={`fixed bottom-5 right-4 sm:right-5 z-50 inline-flex items-center gap-2 px-4 py-3 rounded-full font-semibold text-xs sm:text-sm text-white transition-all duration-200 active:scale-95 cursor-pointer shadow-[0_12px_32px_rgba(217,56,30,0.4)] ${
          open
            ? 'bg-slate-900 hover:bg-slate-800 border border-white/20'
            : 'bg-gradient-to-r from-[#FF4D2D] to-[#D9381E] hover:from-[#FF6246] hover:to-[#E63E20]'
        }`}
      >
        {open ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
        <span className="hidden sm:inline">{open ? 'Close' : 'Ask ReserveX'}</span>
      </button>
    </>
  );
}
