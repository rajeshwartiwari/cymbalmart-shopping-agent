import { useEffect, useRef, useState } from 'react';
import {
  MessageSquare,
  X,
  Send,
  RotateCcw,
  Plus,
  Check,
  ArrowRight,
  Mic,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CATALOG_BY_ID } from '../data/catalog';
import type { AssistantMessage } from '../agent/assistantEngine';
import type { CatalogItem, NavTab, PlanItem, PlannerStage } from '../types';
import { ItemArt } from './ItemArt';
import { useVoiceControl } from '../hooks/useVoiceControl';

interface AssistantWidgetProps {
  messages: AssistantMessage[];
  planItems: PlanItem[];
  onSend: (text: string) => void;
  onAddItem: (item: CatalogItem) => void;
  onNavigate: (tab?: NavTab, stage?: PlannerStage) => void;
  onReset: () => void;
}

const QUICK_PROMPTS = [
  "What's my budget status?",
  'Vegan snack ideas',
  'How much ice do I need?',
  'Align to budget',
  'Pickup & delivery fees',
];

export function AssistantWidget({
  messages,
  planItems,
  onSend,
  onAddItem,
  onNavigate,
  onReset,
}: AssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastSpokenIdRef = useRef<string | null>(
    messages.length > 0 ? messages[messages.length - 1].id : null
  );

  const voice = useVoiceControl({
    onFinalTranscript: (transcript) => {
      setDraft('');
      onSend(transcript);
    },
  });

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      voice.stopListening();
      voice.stopSpeaking();
    }
    // Only react to drawer open/close and new message arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, messages.length]);

  // Read newest assistant reply aloud when hands-free auto-speak is enabled
  useEffect(() => {
    const newest = messages[messages.length - 1];
    if (!newest || newest.id === lastSpokenIdRef.current) return;
    lastSpokenIdRef.current = newest.id;
    if (open && autoSpeak && newest.role === 'assistant' && voice.synthesisSupported) {
      voice.speak(newest.text, newest.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, open, autoSpeak]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    voice.clearError();
    onSend(cleaned);
    setDraft('');
  };

  const inPlanSet = new Set(planItems.map((p) => p.itemId));

  return (
    <div className="fixed bottom-5 right-5 z-40 no-print flex flex-col items-end gap-3">
      {open && (
        <section
          role="dialog"
          aria-label="CymbalMart Assistant"
          className="w-[390px] max-w-[calc(100vw-2.5rem)] h-[560px] max-h-[calc(100vh-7rem)] bg-white border border-[#D1D1C9] rounded-xl shadow-xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-[#E4E4DF] bg-[#FAFAF8] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold text-[#16181A] flex items-center gap-2 truncate">
                <MessageSquare className="w-4 h-4 text-[#1D4D42] shrink-0" />
                <span>CymbalMart Assistant</span>
              </h2>
              <p className="text-[11px] text-[#6C727A]">
                Voice &amp; text · Built-in rules · No API key
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {voice.synthesisSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (autoSpeak) voice.stopSpeaking();
                    setAutoSpeak((v) => !v);
                  }}
                  aria-pressed={autoSpeak}
                  title={autoSpeak ? 'Turn off read-aloud' : 'Read replies aloud'}
                  aria-label={autoSpeak ? 'Turn off read-aloud' : 'Read replies aloud'}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    autoSpeak
                      ? 'bg-[#E9F0EE] text-[#1D4D42]'
                      : 'text-[#6C727A] hover:bg-[#EFEFEB] hover:text-[#16181A]'
                  }`}
                >
                  {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  voice.stopSpeaking();
                  onReset();
                }}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="p-1.5 rounded-lg text-[#6C727A] hover:bg-[#EFEFEB] hover:text-[#16181A] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close CymbalMart Assistant"
                className="p-1.5 rounded-lg text-[#6C727A] hover:bg-[#EFEFEB] hover:text-[#16181A] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.map((msg) => {
              const speakingThis = voice.isSpeaking && voice.speakingId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`space-y-1.5 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}
                >
                  <div
                    className={`inline-block max-w-[92%] rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed text-left ${
                      msg.role === 'user'
                        ? 'bg-[#1D4D42] text-white'
                        : 'bg-[#F7F7F5] border border-[#E4E4DF] text-[#16181A]'
                    }`}
                  >
                    <p>{msg.text}</p>

                    {msg.changes && msg.changes.length > 0 && (
                      <ul className="mt-2 pt-2 border-t border-[#E4E4DF] space-y-1 text-[12px] text-[#4B5056]">
                        {msg.changes.map((c, idx) => (
                          <li key={idx}>· {c}</li>
                        ))}
                      </ul>
                    )}

                    {msg.recommendedIds && msg.recommendedIds.length > 0 && (
                      <div className="mt-2.5 space-y-1.5">
                        {msg.recommendedIds.map((id) => {
                          const item = CATALOG_BY_ID[id];
                          if (!item) return null;
                          const added = inPlanSet.has(item.id);
                          return (
                            <div
                              key={item.id}
                              className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-[#E4E4DF]"
                            >
                              <div className="w-11 h-9 rounded overflow-hidden shrink-0 border border-[#E4E4DF]">
                                <ItemArt variant={item.art} tone={item.tone} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[12px] font-semibold text-[#16181A] truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] font-mono tabular-nums text-[#6C727A]">
                                  ${item.price.toFixed(2)} · {item.aisle.split(' · ')[0]}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onAddItem(item)}
                                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                                  added
                                    ? 'bg-[#E9F0EE] text-[#1D4D42]'
                                    : 'bg-[#16181A] hover:bg-[#1D4D42] text-white'
                                }`}
                              >
                                {added ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>+1</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3 h-3" />
                                    <span>Add</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.action && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(msg.action?.tab, msg.action?.stage);
                          if (window.innerWidth < 640) setOpen(false);
                        }}
                        className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-[#1D4D42] hover:underline cursor-pointer"
                      >
                        <span>{msg.action.label}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div
                    className={`flex items-center gap-2 text-[11px] text-[#6C727A] ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <span>{msg.timestamp}</span>
                    {msg.role === 'assistant' && voice.synthesisSupported && (
                      <button
                        type="button"
                        onClick={() => voice.speak(msg.text, msg.id)}
                        className="inline-flex items-center gap-1 hover:text-[#1D4D42] transition-colors cursor-pointer"
                        aria-label={speakingThis ? 'Stop reading aloud' : 'Read message aloud'}
                      >
                        {speakingThis ? (
                          <>
                            <Square className="w-2.5 h-2.5 fill-current" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>Speak</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          {/* Quick Replies + Voice Status + Composer */}
          <div className="px-3.5 py-3 border-t border-[#E4E4DF] bg-[#FAFAF8] space-y-2">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => onSend(qp)}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-white border border-[#E4E4DF] hover:border-[#1D4D42] text-[#4B5056] hover:text-[#1D4D42] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {qp}
                </button>
              ))}
            </div>

            {voice.isListening && (
              <p
                role="status"
                aria-live="polite"
                className="text-[12px] text-[#1D4D42] bg-[#E9F0EE] px-2.5 py-1.5 rounded-md flex items-center justify-between gap-2"
              >
                <span className="truncate">
                  {voice.interimText ? `Heard: "${voice.interimText}"` : 'Listening — speak now...'}
                </span>
                <button
                  type="button"
                  onClick={voice.stopListening}
                  className="font-semibold underline shrink-0 cursor-pointer"
                >
                  Stop
                </button>
              </p>
            )}

            {(voice.error || !voice.recognitionSupported) && !voice.isListening && (
              <p className="text-[11px] text-[#6C727A] leading-snug">
                {voice.error ||
                  'Voice recognition is unavailable in this browser — type your message below.'}
              </p>
            )}

            <form onSubmit={handleSubmit} className="flex gap-1.5">
              <label htmlFor="cm-assistant-input" className="sr-only">
                Message CymbalMart Assistant
              </label>
              <input
                ref={inputRef}
                id="cm-assistant-input"
                type="text"
                value={voice.isListening && voice.interimText ? voice.interimText : draft}
                onChange={(e) => {
                  if (voice.isListening) voice.stopListening();
                  setDraft(e.target.value);
                }}
                placeholder={
                  voice.recognitionSupported
                    ? 'Speak or type a request...'
                    : 'Type about items, budget, or pickup...'
                }
                className="flex-1 h-10 px-3 rounded-lg bg-white border border-[#D1D1C9] text-[13px] text-[#16181A] placeholder:text-[#6C727A] focus:border-[#1D4D42] focus:outline-none min-w-0"
              />
              {voice.recognitionSupported && (
                <button
                  type="button"
                  onClick={voice.toggleListening}
                  aria-pressed={voice.isListening}
                  aria-label={voice.isListening ? 'Stop voice input' : 'Start voice input'}
                  title={voice.isListening ? 'Stop listening' : 'Speak hands-free'}
                  className={`h-10 w-10 rounded-lg border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    voice.isListening
                      ? 'bg-[#8F3F49] border-[#8F3F49] text-white'
                      : 'bg-white border-[#D1D1C9] text-[#16181A] hover:border-[#1D4D42] hover:text-[#1D4D42]'
                  }`}
                >
                  {voice.isListening ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="submit"
                aria-label="Send message"
                className="h-10 px-3.5 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Compact Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Hide CymbalMart Assistant' : 'Open CymbalMart Assistant'}
        className="h-12 px-4 sm:px-5 rounded-xl bg-[#1D4D42] hover:bg-[#163C33] text-white shadow-lg inline-flex items-center gap-2.5 text-[14px] font-semibold transition-transform active:scale-[0.98] whitespace-nowrap cursor-pointer"
      >
        {open ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
        <span className="hidden sm:inline">CymbalMart Assistant</span>
        <span className="sm:hidden">Assistant</span>
      </button>
    </div>
  );
}
