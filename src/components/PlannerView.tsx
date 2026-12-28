import { useState, useRef, useEffect } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  ArrowLeftRight,
  Minus,
  Plus,
  Trash2,
  Send,
  Check,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Bookmark,
  Printer,
  Copy,
  Download,
  Mic,
  Square,
} from 'lucide-react';
import {
  CATALOG,
  CATALOG_BY_ID,
  CATEGORIES,
  DIETARY_LABELS,
  FULFILLMENT_OPTIONS,
  OCCASIONS,
  SAMPLE_PROMPTS,
  THEMES,
  getAlternatives,
} from '../data/catalog';
import { calculatePlanTotal, resolvePlanItem, type ResolvedPlanItem } from '../agent/plannerEngine';
import type {
  AgentMessage,
  CatalogItem,
  CustomItemData,
  DietaryFlag,
  FulfillmentMethod,
  OccasionId,
  OrderReceipt,
  PlanConfig,
  PlanItem,
  PlannerStage,
  ThemeId,
  Tier,
} from '../types';
import { ItemArt } from './ItemArt';
import { AddCustomItemForm } from './AddCustomItemForm';
import { useVoiceControl } from '../hooks/useVoiceControl';

interface PlannerViewProps {
  stage: PlannerStage;
  onChangeStage: (stage: PlannerStage) => void;
  config: PlanConfig;
  items: PlanItem[];
  messages: AgentMessage[];
  lastReceipt: OrderReceipt | null;
  onRunPrompt: (prompt: string) => void;
  onBuildFromBrief: (brief: PlanConfig) => void;
  onFollowUp: (text: string) => void;
  onUpdateConfig: (patch: Partial<PlanConfig>, regenerate?: boolean) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onSetQty: (itemId: string, quantity: number) => void;
  onAddCustomItem: (data: CustomItemData, quantity: number) => void;
  onUpdateCustomPrice: (itemId: string, price: number) => void;
  onRemoveItem: (itemId: string) => void;
  onSwapItem: (oldItemId: string, newItem: CatalogItem) => void;
  onOptimizeBudget: () => void;
  onUpgradeTier: () => void;
  onSavePlan: () => void;
  onResetPlan: () => void;
  onOpenCatalog: () => void;
  onOpenProduct: (item: CatalogItem) => void;
  onFinalizeOrder: (receipt: OrderReceipt) => void;
  onResetReceipt: () => void;
  onCopyList: () => void;
  onExportCsv: () => void;
}

const ALL_DIETARY: DietaryFlag[] = [
  'vegan',
  'vegetarian',
  'gluten-free',
  'nut-free',
  'non-alcoholic',
];

const BUDGET_PRESETS = [120, 180, 240, 340];

const STAGES: Array<{ id: PlannerStage; step: string; label: string; caption: string }> = [
  { id: 'define', step: '01', label: 'Define event', caption: 'Type, theme, budget & guests' },
  { id: 'review', step: '02', label: 'Review list', caption: 'Align items with budget' },
  { id: 'checkout', step: '03', label: 'Refine & checkout', caption: 'Constraints & finalize plan' },
];

export function PlannerView({
  stage,
  onChangeStage,
  config,
  items,
  messages,
  lastReceipt,
  onRunPrompt,
  onBuildFromBrief,
  onFollowUp,
  onUpdateConfig,
  onUpdateQty,
  onSetQty,
  onAddCustomItem,
  onUpdateCustomPrice,
  onRemoveItem,
  onSwapItem,
  onOptimizeBudget,
  onUpgradeTier,
  onSavePlan,
  onResetPlan,
  onOpenCatalog,
  onOpenProduct,
  onFinalizeOrder,
  onResetReceipt,
  onCopyList,
  onExportCsv,
}: PlannerViewProps) {
  const [promptDraft, setPromptDraft] = useState(config.prompt);
  const [brief, setBrief] = useState<PlanConfig>(config);
  const [followUpDraft, setFollowUpDraft] = useState('');
  const [swapOpenFor, setSwapOpenFor] = useState<string | null>(null);

  // Checkout form state
  const [hostName, setHostName] = useState('');
  const [hostEmail, setHostEmail] = useState('');
  const [hostPhone, setHostPhone] = useState('');
  const [hostAddress, setHostAddress] = useState('');
  const [deliverySlot, setDeliverySlot] = useState('Saturday, 10:00 AM – 12:00 PM');
  const [orderNotes, setOrderNotes] = useState(config.specialRequests);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const heroVoice = useVoiceControl({
    onFinalTranscript: (transcript) => {
      setPromptDraft(transcript);
      onRunPrompt(transcript);
    },
    onInterimTranscript: (interim) => {
      setPromptDraft(interim);
    },
  });

  useEffect(() => {
    setBrief(config);
    setOrderNotes(config.specialRequests);
  }, [config]);

  useEffect(() => {
    if (stage === 'checkout') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, stage]);

  const { subtotal, tax, fulfillmentFee, total } = calculatePlanTotal(items, config);
  const compareAmount = stage === 'checkout' ? total : config.includeTax ? subtotal + tax : subtotal;
  const remaining = config.budget - compareAmount;
  const isOverBudget = remaining < -0.01;
  const budgetPct = Math.min(100, Math.round((compareAmount / Math.max(1, config.budget)) * 100));
  const perGuest = subtotal / Math.max(1, config.guests);

  const groupedItems = CATEGORIES.map((category) => {
    const entries = items
      .map((entry) => {
        const item = resolvePlanItem(entry);
        return item ? { entry, item } : null;
      })
      .filter(
        (x): x is { entry: PlanItem; item: ResolvedPlanItem } =>
          Boolean(x && x.item.category === category)
      );
    const catTotal = entries.reduce((sum, x) => sum + x.item.price * x.entry.quantity, 0);
    return { category, entries, catTotal };
  }).filter((g) => g.entries.length > 0);

  const uniqueAisles = new Set(
    items.map((p) => resolvePlanItem(p)?.aisle).filter(Boolean)
  ).size;

  const toggleBriefDiet = (flag: DietaryFlag) => {
    setBrief((prev) => ({
      ...prev,
      dietary: prev.dietary.includes(flag)
        ? prev.dietary.filter((d) => d !== flag)
        : [...prev.dietary, flag],
    }));
  };

  const handleHeroPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promptDraft.trim();
    if (!cleaned) return;
    onRunPrompt(cleaned);
  };

  const handleBuildBrief = (e: React.FormEvent) => {
    e.preventDefault();
    onBuildFromBrief(brief);
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = followUpDraft.trim();
    if (!cleaned) return;
    onFollowUp(cleaned);
    setFollowUpDraft('');
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const orderNumber = `CM-${Math.floor(1000 + Math.random() * 9000)}`;
    const totalPacks = items.reduce((sum, i) => sum + i.quantity, 0);
    onFinalizeOrder({
      orderNumber,
      createdAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      eventDate: config.eventDate,
      name: hostName.trim() || 'CymbalMart Host',
      email: hostEmail.trim() || 'host@cymbalmart.example',
      phone: hostPhone.trim() || 'Not provided',
      fulfillment: config.fulfillment,
      deliverySlot,
      address:
        config.fulfillment === 'pickup'
          ? 'CymbalMart Store #14 · Curbside Bay 4'
          : config.fulfillment === 'instore'
            ? 'In-store aisle shopping'
            : hostAddress.trim() || 'Address on file',
      notes: orderNotes.trim(),
      subtotal,
      tax,
      fulfillmentFee,
      total,
      budget: config.budget,
      itemCount: totalPacks,
      aisleCount: uniqueAisles,
    });
  };

  const selectedOccasion = OCCASIONS.find((o) => o.id === brief.occasion);
  const selectedTheme = THEMES.find((t) => t.id === brief.theme);

  return (
    <div className="space-y-8">
      {/* 3-Step Critical User Journey Progress Rail */}
      <nav
        aria-label="Planning workflow steps"
        className="bg-white border border-[#E4E4DF] rounded-xl p-2 grid grid-cols-1 sm:grid-cols-3 gap-1.5"
      >
        {STAGES.map((s) => {
          const isActive = stage === s.id;
          const stageIndex = STAGES.findIndex((x) => x.id === stage);
          const thisIndex = STAGES.findIndex((x) => x.id === s.id);
          const isDone = thisIndex < stageIndex;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onChangeStage(s.id)}
              className={`px-4 py-3 rounded-lg text-left transition-colors flex items-center gap-3 cursor-pointer ${
                isActive
                  ? 'bg-[#E9F0EE] text-[#16181A]'
                  : 'hover:bg-[#F7F7F5] text-[#4B5056]'
              }`}
            >
              <span
                className={`w-7 h-7 rounded-md font-mono tabular-nums text-[12px] font-medium flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-[#1D4D42] text-white'
                    : isDone
                      ? 'bg-[#16181A] text-white'
                      : 'bg-[#EFEFEB] text-[#4B5056]'
                }`}
              >
                {isDone ? <Check className="w-3.5 h-3.5" /> : s.step}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold leading-tight text-[#16181A] truncate">
                  {s.label}
                </span>
                <span className="block text-[12px] text-[#6C727A] truncate mt-0.5">
                  {s.caption}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* ==================== STAGE 1: DEFINE EVENT ==================== */}
      {stage === 'define' && (
        <div className="space-y-8">
          {/* Quick Natural-Language Intent Shortcut */}
          <section className="bg-white border border-[#E4E4DF] rounded-xl p-6 sm:p-8 space-y-5">
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-[#6C727A]">
                Step 01 · CymbalMart Shopping Agent · {CATALOG.length} built-in sample items
              </p>
              <h1 className="font-display text-[clamp(1.9rem,3.4vw,2.85rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#16181A]">
                Plan your event in under a minute.
              </h1>
              <p className="text-[15px] text-[#4B5056] max-w-[66ch]">
                Type a quick event summary below to auto-fill everything, or define each detail in the structured brief. No API key or external service is used.
              </p>
            </div>

            <form onSubmit={handleHeroPrompt} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="quick-intent" className="sr-only">
                  Describe your party quickly
                </label>
                <input
                  id="quick-intent"
                  type="text"
                  value={promptDraft}
                  onChange={(e) => {
                    if (heroVoice.isListening) heroVoice.stopListening();
                    setPromptDraft(e.target.value);
                  }}
                  placeholder="e.g. Children's birthday party for 15 guests, superhero theme"
                  className="flex-1 h-12 px-4 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[15px] text-[#16181A] placeholder:text-[#6C727A] focus:bg-white focus:border-[#1D4D42] focus:outline-none transition-colors"
                />
                {heroVoice.recognitionSupported && (
                  <button
                    type="button"
                    onClick={heroVoice.toggleListening}
                    aria-pressed={heroVoice.isListening}
                    aria-label={heroVoice.isListening ? 'Stop voice dictation' : 'Dictate event details'}
                    title={heroVoice.isListening ? 'Stop listening' : 'Speak your event details'}
                    className={`h-12 px-4 rounded-lg border text-[14px] font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      heroVoice.isListening
                        ? 'bg-[#8F3F49] border-[#8F3F49] text-white'
                        : 'bg-white border-[#D1D1C9] hover:border-[#1D4D42] text-[#16181A]'
                    }`}
                  >
                    {heroVoice.isListening ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Speak</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="submit"
                  className="h-12 px-6 rounded-lg bg-[#16181A] hover:bg-[#1D4D42] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Auto-Build List</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              {heroVoice.isListening && (
                <p role="status" aria-live="polite" className="text-[12px] text-[#1D4D42]">
                  Listening for your event details — pause when finished, or click Stop.
                </p>
              )}
              {heroVoice.error && !heroVoice.isListening && (
                <p className="text-[12px] text-[#6C727A]">{heroVoice.error}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] text-[#6C727A]">Examples:</span>
                {SAMPLE_PROMPTS.slice(0, 3).map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setPromptDraft(sample);
                      onRunPrompt(sample);
                    }}
                    className="text-[12px] text-[#4B5056] hover:text-[#1D4D42] bg-[#EFEFEB] hover:bg-[#E9F0EE] px-2.5 py-1 rounded-md transition-colors text-left cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </form>
          </section>

          {/* Structured Define-Event Brief + Live Summary */}
          <form onSubmit={handleBuildBrief} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 bg-white border border-[#E4E4DF] rounded-xl p-6 sm:p-8 space-y-8">
              {/* Party Type */}
              <div className="space-y-3">
                <h2 className="text-[15px] font-semibold text-[#16181A]">1. Party type</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {OCCASIONS.map((o) => {
                    const active = brief.occasion === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() =>
                          setBrief((prev) => ({
                            ...prev,
                            occasion: o.id as OccasionId,
                            theme: o.defaultTheme,
                            guests: o.defaultGuests,
                            budget: o.defaultBudget,
                          }))
                        }
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1D4D42] bg-[#E9F0EE]'
                            : 'border-[#E4E4DF] bg-[#F7F7F5] hover:border-[#D1D1C9]'
                        }`}
                      >
                        <p className="text-[14px] font-semibold text-[#16181A]">{o.shortLabel}</p>
                        <p className="text-[12px] text-[#6C727A] mt-0.5 line-clamp-1">
                          ~{o.defaultGuests} guests · ${o.defaultBudget}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Theme */}
              <div className="space-y-3 pt-6 border-t border-[#E4E4DF]">
                <h2 className="text-[15px] font-semibold text-[#16181A]">2. Event theme</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {THEMES.map((t) => {
                    const active = brief.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBrief((prev) => ({ ...prev, theme: t.id as ThemeId }))}
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1D4D42] bg-[#E9F0EE]'
                            : 'border-[#E4E4DF] bg-[#F7F7F5] hover:border-[#D1D1C9]'
                        }`}
                      >
                        <p className="text-[14px] font-semibold text-[#16181A]">{t.label}</p>
                        <p className="text-[12px] text-[#6C727A] mt-0.5">{t.accentNote}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date, Guests, Budget & Tier */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-6 border-t border-[#E4E4DF]">
                <div className="space-y-2">
                  <label htmlFor="brief-date" className="block text-[14px] font-semibold text-[#16181A]">
                    3. Event date
                  </label>
                  <input
                    id="brief-date"
                    type="text"
                    value={brief.eventDate ?? ''}
                    onChange={(e) => setBrief((prev) => ({ ...prev, eventDate: e.target.value }))}
                    placeholder="Next Saturday"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[14px] font-medium focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {['This Friday', 'Next Saturday', 'Next Sunday'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBrief((prev) => ({ ...prev, eventDate: preset }))}
                        className={`text-[11px] px-2 py-0.5 rounded transition-colors cursor-pointer ${
                          brief.eventDate === preset
                            ? 'bg-[#1D4D42] text-white'
                            : 'bg-[#EFEFEB] text-[#4B5056] hover:text-[#16181A]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="brief-guests" className="block text-[14px] font-semibold text-[#16181A]">
                    4. Guest count
                  </label>
                  <div className="flex items-center h-11 rounded-lg border border-[#D1D1C9] bg-[#F7F7F5] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setBrief((prev) => ({ ...prev, guests: Math.max(2, prev.guests - 2) }))
                      }
                      className="px-3.5 h-full hover:bg-[#EFEFEB] text-[#4B5056] cursor-pointer"
                      aria-label="Decrease guests"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      id="brief-guests"
                      type="number"
                      min={2}
                      max={120}
                      value={brief.guests}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        if (!Number.isNaN(v) && v >= 2 && v <= 120) {
                          setBrief((prev) => ({ ...prev, guests: v }));
                        }
                      }}
                      className="w-full text-center bg-transparent font-mono tabular-nums text-[15px] font-medium focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setBrief((prev) => ({ ...prev, guests: Math.min(120, prev.guests + 2) }))
                      }
                      className="px-3.5 h-full hover:bg-[#EFEFEB] text-[#4B5056] cursor-pointer"
                      aria-label="Increase guests"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="brief-budget" className="block text-[14px] font-semibold text-[#16181A]">
                    5. Budget cap ($)
                  </label>
                  <input
                    id="brief-budget"
                    type="number"
                    min={40}
                    max={5000}
                    step={10}
                    value={brief.budget}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isNaN(v) && v >= 40) {
                        setBrief((prev) => ({ ...prev, budget: v }));
                      }
                    }}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] font-mono tabular-nums text-[15px] font-medium focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {BUDGET_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setBrief((prev) => ({ ...prev, budget: amt }))}
                        className={`text-[11px] font-mono tabular-nums px-2 py-0.5 rounded transition-colors cursor-pointer ${
                          brief.budget === amt
                            ? 'bg-[#1D4D42] text-white'
                            : 'bg-[#EFEFEB] text-[#4B5056] hover:text-[#16181A]'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-[14px] font-semibold text-[#16181A]">
                    Product tier
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFEFEB] rounded-lg h-11">
                    {(['value', 'balanced', 'elevated'] as Tier[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setBrief((prev) => ({ ...prev, tier: t }))}
                        className={`text-[12px] font-medium rounded-md capitalize transition-colors cursor-pointer ${
                          brief.tier === t
                            ? 'bg-white text-[#16181A] shadow-xs'
                            : 'text-[#4B5056] hover:text-[#16181A]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Special Requests & Dietary */}
              <div className="space-y-4 pt-6 border-t border-[#E4E4DF]">
                <h2 className="text-[15px] font-semibold text-[#16181A]">
                  6. Dietary constraints & special requests
                </h2>
                <div className="flex flex-wrap gap-2">
                  {ALL_DIETARY.map((flag) => {
                    const active = brief.dietary.includes(flag);
                    return (
                      <button
                        key={flag}
                        type="button"
                        onClick={() => toggleBriefDiet(flag)}
                        className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#1D4D42] text-white'
                            : 'bg-[#EFEFEB] text-[#4B5056] hover:text-[#16181A]'
                        }`}
                      >
                        {DIETARY_LABELS[flag]}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="brief-special"
                    className="block text-[12px] font-medium text-[#6C727A]"
                  >
                    Special requests (parsed automatically — e.g. compostable plates, kid-friendly, extra ice, no glass, candles)
                  </label>
                  <textarea
                    id="brief-special"
                    rows={2}
                    value={brief.specialRequests}
                    onChange={(e) =>
                      setBrief((prev) => ({ ...prev, specialRequests: e.target.value }))
                    }
                    placeholder="Compostable plates, extra ice for outdoor patio, kid-friendly snacks, allergen menu cards..."
                    className="w-full p-3.5 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[14px] text-[#16181A] placeholder:text-[#6C727A] focus:bg-white focus:border-[#1D4D42] focus:outline-none resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Live Brief Summary Card */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E4E4DF] rounded-xl p-6 space-y-6">
              <div className="space-y-1">
                <p className="text-[12px] font-medium text-[#6C727A]">Event brief summary</p>
                <h2 className="font-display text-[24px] font-semibold leading-snug text-[#16181A]">
                  {selectedTheme?.label} {selectedOccasion?.shortLabel}
                </h2>
                <p className="text-[13px] text-[#4B5056]">{selectedTheme?.description}</p>
              </div>

              <dl className="space-y-3 text-[13px] border-t border-b border-[#E4E4DF] py-4">
                <div className="flex justify-between">
                  <dt className="text-[#6C727A]">Event date</dt>
                  <dd className="font-medium text-[#16181A]">
                    {brief.eventDate || 'Next Saturday'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6C727A]">Guests</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#16181A]">
                    {brief.guests} people
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6C727A]">Target budget</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#16181A]">
                    ${brief.budget}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6C727A]">Budget per guest</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#16181A]">
                    ${(brief.budget / Math.max(1, brief.guests)).toFixed(2)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6C727A]">Product tier</dt>
                  <dd className="capitalize font-medium text-[#16181A]">{brief.tier}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#6C727A] shrink-0">Dietary</dt>
                  <dd className="text-right font-medium text-[#16181A]">
                    {brief.dietary.length > 0
                      ? brief.dietary.map((d) => DIETARY_LABELS[d]).join(', ')
                      : 'No restrictions'}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2.5">
                <button
                  type="submit"
                  className="w-full h-12 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Build CymbalMart List</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeStage('review')}
                  className="w-full h-10 rounded-lg border border-[#D1D1C9] hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] transition-colors cursor-pointer"
                >
                  Jump to Current List ({items.length} items)
                </button>
              </div>
            </aside>
          </form>
        </div>
      )}

      {/* ==================== STAGE 2: REVIEW LIST ==================== */}
      {stage === 'review' && (
        <div className="space-y-8">
          {/* Budget Alignment Dashboard Banner */}
          <section className="bg-white border border-[#E4E4DF] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-[#6C727A]">
                  Step 02 · Review & align with budget{config.eventDate ? ` · ${config.eventDate}` : ''} · {uniqueAisles} CymbalMart aisles
                </p>
                <h1 className="font-display text-[30px] font-semibold leading-tight text-[#16181A]">
                  {config.title}
                </h1>
                <p className="text-[13px] text-[#4B5056]">
                  {config.dietary.length > 0
                    ? config.dietary.map((d) => DIETARY_LABELS[d]).join(' · ')
                    : 'All dietary options'}
                  {config.specialRequests ? ` · Notes: ${config.specialRequests}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onSavePlan}
                  className="h-10 px-3.5 rounded-lg border border-[#D1D1C9] hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark className="w-4 h-4" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={onOptimizeBudget}
                  className="h-10 px-4 rounded-lg border border-[#D1D1C9] hover:border-[#1D4D42] hover:bg-[#E9F0EE] text-[13px] font-semibold text-[#16181A] cursor-pointer"
                >
                  Align to Budget
                </button>
                <button
                  type="button"
                  onClick={onUpgradeTier}
                  className="h-10 px-4 rounded-lg border border-[#D1D1C9] hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] cursor-pointer"
                >
                  Elevate Picks
                </button>
                <button
                  type="button"
                  onClick={() => onChangeStage('checkout')}
                  className="h-10 px-5 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Refine & Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Budget Bar + Category Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 border-t border-[#E4E4DF]">
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="review-budget-input" className="text-[13px] font-medium text-[#4B5056] flex items-center gap-1.5">
                    <span>Budget cap: $</span>
                    <input
                      id="review-budget-input"
                      type="number"
                      min={20}
                      max={5000}
                      step={5}
                      value={config.budget}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v) && v >= 0) {
                          onUpdateConfig({ budget: v }, false);
                        }
                      }}
                      className="w-20 h-7 px-2 rounded bg-[#F7F7F5] border border-[#D1D1C9] font-mono tabular-nums text-[13px] font-medium text-[#16181A] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                    />
                  </label>
                  <span className="font-mono tabular-nums text-[22px] font-medium text-[#16181A]">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#EFEFEB] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      isOverBudget ? 'bg-[#A61B1B]' : budgetPct > 88 ? 'bg-[#9A5008]' : 'bg-[#1D4D42]'
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span
                    className={`font-medium flex items-center gap-1.5 ${
                      isOverBudget ? 'text-[#A61B1B]' : budgetPct > 88 ? 'text-[#9A5008]' : 'text-[#1D4D42]'
                    }`}
                  >
                    {isOverBudget ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>${Math.abs(remaining).toFixed(2)} over budget — click Align to Budget</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>${remaining.toFixed(2)} remaining under budget</span>
                      </>
                    )}
                  </span>
                  <span className="font-mono tabular-nums text-[#6C727A]">
                    ${perGuest.toFixed(2)}/guest
                  </span>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {CATEGORIES.map((cat) => {
                  const found = groupedItems.find((g) => g.category === cat);
                  const val = found?.catTotal ?? 0;
                  const share = subtotal > 0 ? Math.round((val / subtotal) * 100) : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <p className="text-[11px] text-[#6C727A] truncate">{cat.split(' & ')[0]}</p>
                      <p className="font-mono tabular-nums text-[15px] font-medium text-[#16181A]">
                        ${val.toFixed(0)}
                      </p>
                      <div className="h-1 rounded-full bg-[#EFEFEB] overflow-hidden">
                        <div className="h-full bg-[#1D4D42]" style={{ width: `${share}%` }} />
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-[#6C727A]">{share}%</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Items Grouped by Category */}
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <p className="text-[13px] text-[#4B5056]">
                  {items.length} items · Edit quantities, add custom items, or swap picks to recalculate totals live.
                </p>
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="text-[13px] font-semibold text-[#1D4D42] hover:underline cursor-pointer"
                >
                  + Add from CymbalMart Catalog
                </button>
              </div>
              <AddCustomItemForm onAddCustom={onAddCustomItem} />
            </div>

            {groupedItems.length === 0 ? (
              <div className="bg-white border border-[#E4E4DF] rounded-xl p-12 text-center space-y-4">
                <p className="font-display text-[20px] text-[#16181A]">Your list is empty</p>
                <button
                  type="button"
                  onClick={() => onChangeStage('define')}
                  className="px-4 py-2 rounded-lg bg-[#1D4D42] text-white text-[14px] font-medium cursor-pointer"
                >
                  Return to Define Event
                </button>
              </div>
            ) : (
              groupedItems.map(({ category, entries, catTotal }) => (
                <div key={category} className="space-y-2.5">
                  <div className="flex items-baseline justify-between px-1">
                    <h2 className="text-[14px] font-semibold text-[#16181A]">
                      {category}
                      <span className="font-normal text-[#6C727A] ml-2">
                        · {entries.length} {entries.length === 1 ? 'item' : 'items'}
                      </span>
                    </h2>
                    <span className="font-mono tabular-nums text-[13px] text-[#4B5056]">
                      ${catTotal.toFixed(2)}
                    </span>
                  </div>

                  <div className="bg-white border border-[#E4E4DF] rounded-xl divide-y divide-[#E4E4DF]">
                    {entries.map(({ entry, item }) => {
                      const alts = item.catalogItem ? getAlternatives(item.catalogItem) : [];
                      const lineTotal = item.price * entry.quantity;
                      const swapActive = swapOpenFor === item.id;
                      return (
                        <div key={item.id} className="p-4 sm:p-5 hover:bg-[#FAFAF8] transition-colors">
                          <div className="flex flex-col sm:flex-row gap-4">
                            {item.catalogItem ? (
                              <button
                                type="button"
                                onClick={() => onOpenProduct(item.catalogItem!)}
                                className="w-full sm:w-28 h-24 sm:h-21 rounded-lg overflow-hidden shrink-0 border border-[#E4E4DF] cursor-pointer"
                                aria-label={`Inspect ${item.name}`}
                              >
                                <ItemArt variant={item.catalogItem.art} tone={item.catalogItem.tone} />
                              </button>
                            ) : (
                              <div className="w-full sm:w-28 h-24 sm:h-21 rounded-lg overflow-hidden shrink-0 border border-[#E4E4DF]">
                                <ItemArt variant="menu-cards" tone="spruce" />
                              </div>
                            )}

                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  {item.catalogItem ? (
                                    <button
                                      type="button"
                                      onClick={() => onOpenProduct(item.catalogItem!)}
                                      className="text-left text-[15px] font-semibold text-[#16181A] hover:text-[#1D4D42] truncate block max-w-full cursor-pointer"
                                    >
                                      {item.name}
                                    </button>
                                  ) : (
                                    <p className="text-[15px] font-semibold text-[#16181A] truncate">
                                      {item.name}
                                    </p>
                                  )}
                                  <p className="text-[12px] text-[#6C727A] flex flex-wrap items-center gap-x-1.5">
                                    <span className="font-mono">{item.sku}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{item.brand}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{item.aisle}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{item.unitLabel}</span>
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="font-mono tabular-nums text-[15px] font-medium text-[#16181A]">
                                    ${lineTotal.toFixed(2)}
                                  </p>
                                  {item.isCustom ? (
                                    <label className="text-[11px] text-[#6C727A] inline-flex items-center gap-1 mt-0.5">
                                      <span>$</span>
                                      <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={item.price}
                                        aria-label={`Price of ${item.name}`}
                                        onChange={(e) => {
                                          const p = parseFloat(e.target.value);
                                          if (!Number.isNaN(p) && p >= 0) {
                                            onUpdateCustomPrice(item.id, Math.round(p * 100) / 100);
                                          }
                                        }}
                                        className="w-16 h-6 px-1.5 text-right rounded bg-[#F7F7F5] border border-[#D1D1C9] font-mono tabular-nums text-[11px] text-[#16181A] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                                      />
                                      <span>ea</span>
                                    </label>
                                  ) : (
                                    <p className="font-mono tabular-nums text-[11px] text-[#6C727A]">
                                      ${item.price.toFixed(2)} ea
                                    </p>
                                  )}
                                </div>
                              </div>

                              <p className="text-[13px] text-[#4B5056]">{entry.reason}</p>

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                <div className="flex items-center gap-3">
                                  <div className="inline-flex items-center rounded-lg border border-[#D1D1C9] bg-[#F7F7F5] h-8">
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQty(item.id, -1)}
                                      className="px-2.5 h-full text-[#4B5056] hover:text-[#16181A] cursor-pointer"
                                      aria-label={`Decrease quantity of ${item.name}`}
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <input
                                      type="number"
                                      min={1}
                                      max={99}
                                      value={entry.quantity}
                                      aria-label={`Quantity of ${item.name}`}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value, 10);
                                        if (!Number.isNaN(val) && val >= 1 && val <= 99) {
                                          onSetQty(item.id, val);
                                        }
                                      }}
                                      className="w-10 text-center bg-transparent font-mono tabular-nums text-[13px] font-medium text-[#16181A] focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQty(item.id, 1)}
                                      className="px-2.5 h-full text-[#4B5056] hover:text-[#16181A] cursor-pointer"
                                      aria-label={`Increase quantity of ${item.name}`}
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>

                                  {alts.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setSwapOpenFor(swapActive ? null : item.id)}
                                      className={`inline-flex items-center gap-1.5 text-[12px] font-medium px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                        swapActive
                                          ? 'bg-[#E9F0EE] text-[#1D4D42]'
                                          : 'text-[#4B5056] hover:bg-[#EFEFEB] hover:text-[#16181A]'
                                      }`}
                                    >
                                      <ArrowLeftRight className="w-3.5 h-3.5" />
                                      <span>Swap ({alts.length})</span>
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onRemoveItem(item.id)}
                                  className="inline-flex items-center gap-1 text-[12px] text-[#6C727A] hover:text-[#A61B1B] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {swapActive && alts.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-dashed border-[#D1D1C9] space-y-2">
                              <p className="text-[12px] font-medium text-[#6C727A]">
                                Compare CymbalMart alternatives in the same role
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {alts.map((alt) => {
                                  const priceDiff = alt.price - item.price;
                                  const alreadyInPlan = items.some((i) => i.itemId === alt.id);
                                  return (
                                    <button
                                      key={alt.id}
                                      type="button"
                                      disabled={alreadyInPlan}
                                      onClick={() => {
                                        onSwapItem(item.id, alt);
                                        setSwapOpenFor(null);
                                      }}
                                      className="flex items-center gap-3 p-2.5 rounded-lg border border-[#E4E4DF] bg-[#F7F7F5] hover:border-[#1D4D42] hover:bg-white text-left transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      <div className="w-12 h-10 rounded overflow-hidden shrink-0 border border-[#E4E4DF]">
                                        <ItemArt variant={alt.art} tone={alt.tone} />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[13px] font-medium text-[#16181A] truncate">
                                          {alt.name}
                                        </p>
                                        <p className="text-[11px] text-[#6C727A] font-mono tabular-nums">
                                          ${alt.price.toFixed(2)} ·{' '}
                                          <span className={priceDiff < 0 ? 'text-[#1D4D42]' : 'text-[#4B5056]'}>
                                            {priceDiff < 0 ? `−$${Math.abs(priceDiff).toFixed(2)}` : `+$${priceDiff.toFixed(2)}`}
                                          </span>
                                        </p>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E4E4DF]">
            <button
              type="button"
              onClick={() => onChangeStage('define')}
              className="h-11 px-5 rounded-lg border border-[#D1D1C9] bg-white hover:border-[#1D4D42] text-[14px] font-medium text-[#16181A] inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Edit Event Brief</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeStage('checkout')}
              className="h-11 px-6 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to Refine & Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 3: REFINE & CHECKOUT ==================== */}
      {stage === 'checkout' && (
        <div className="space-y-8">
          {lastReceipt ? (
            <section className="max-w-2xl mx-auto bg-white border border-[#E4E4DF] rounded-xl p-6 sm:p-10 space-y-6 print-container">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-[#1D4D42] font-semibold text-[15px]">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>CymbalMart Demo Order Confirmed</span>
                </div>
                <h1 className="font-display text-[32px] font-semibold text-[#16181A]">
                  Order {lastReceipt.orderNumber}
                </h1>
                <p className="text-[14px] text-[#4B5056]">
                  Stored locally as a sample plan—no payment was charged and no external API was called.
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5 border-t border-b border-[#E4E4DF] text-[13px]">
                <div>
                  <dt className="text-[#6C727A]">Host</dt>
                  <dd className="font-medium text-[#16181A] mt-0.5">{lastReceipt.name}</dd>
                </div>
                <div>
                  <dt className="text-[#6C727A]">Email</dt>
                  <dd className="font-medium text-[#16181A] mt-0.5">{lastReceipt.email}</dd>
                </div>
                <div>
                  <dt className="text-[#6C727A]">Fulfillment</dt>
                  <dd className="font-medium text-[#16181A] mt-0.5">{lastReceipt.address}</dd>
                </div>
                <div>
                  <dt className="text-[#6C727A]">Event / window</dt>
                  <dd className="font-medium text-[#16181A] mt-0.5">
                    {lastReceipt.eventDate ? `${lastReceipt.eventDate} · ` : ''}{lastReceipt.deliverySlot}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6C727A]">Items / aisles</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#16181A] mt-0.5">
                    {lastReceipt.itemCount} packs across {lastReceipt.aisleCount} aisles
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6C727A]">Total vs. budget</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#16181A] mt-0.5">
                    ${lastReceipt.total.toFixed(2)} / ${lastReceipt.budget} cap
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2.5 no-print">
                <button
                  type="button"
                  onClick={onCopyList}
                  className="h-10 px-4 rounded-lg border border-[#D1D1C9] hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy List</span>
                </button>
                <button
                  type="button"
                  onClick={onExportCsv}
                  className="h-10 px-4 rounded-lg border border-[#D1D1C9] hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-10 px-4 rounded-lg border border-[#D1D1C9] hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetReceipt();
                    onResetPlan();
                    onChangeStage('define');
                  }}
                  className="h-10 px-5 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[13px] font-semibold ml-auto cursor-pointer"
                >
                  Plan Another Event
                </button>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left: Constraint Refinements & Agent Thread */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white border border-[#E4E4DF] rounded-xl p-6 space-y-4">
                  <div>
                    <p className="text-[12px] font-medium text-[#6C727A]">Step 03 · Final adjustments</p>
                    <h1 className="font-display text-[28px] font-semibold text-[#16181A] mt-0.5">
                      Refine constraints & finalize
                    </h1>
                    <p className="text-[14px] text-[#4B5056] mt-1">
                      Apply quick constraint presets or ask the local agent to fine-tune your CymbalMart cart before checkout.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {[
                      'Align to budget',
                      'Add 4 more guests',
                      'Make it non-alcoholic',
                      'Compostable tableware only',
                      'Trim optional decor',
                      'Add candles',
                    ].map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => onFollowUp(cmd)}
                        className="px-3 py-1.5 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] hover:border-[#1D4D42] hover:bg-[#E9F0EE] text-[13px] font-medium text-[#16181A] transition-colors cursor-pointer"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Shopping Agent Conversation */}
                <div className="bg-white border border-[#E4E4DF] rounded-xl flex flex-col overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E4E4DF] flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold text-[#16181A] flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#1D4D42]" />
                      <span>Refinement Agent</span>
                    </h2>
                    <span className="text-[12px] text-[#6C727A]">Local rule engine</span>
                  </div>

                  <div className="max-h-[300px] overflow-y-auto px-5 py-4 space-y-3.5">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`space-y-1 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}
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
                            <ul className="mt-2 pt-2 border-t border-[#E4E4DF] space-y-0.5 text-[12px] text-[#4B5056]">
                              {msg.changes.map((c, idx) => (
                                <li key={idx}>· {c}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6C727A]">{msg.timestamp}</p>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>

                  <form
                    onSubmit={handleFollowUpSubmit}
                    className="p-3.5 border-t border-[#E4E4DF] bg-[#FAFAF8] flex gap-2"
                  >
                    <label htmlFor="refine-input" className="sr-only">
                      Refine plan
                    </label>
                    <input
                      id="refine-input"
                      type="text"
                      value={followUpDraft}
                      onChange={(e) => setFollowUpDraft(e.target.value)}
                      placeholder="e.g. Lower budget to $180, remove wine, add extra ice..."
                      className="flex-1 h-10 px-3.5 rounded-lg bg-white border border-[#D1D1C9] text-[13px] focus:border-[#1D4D42] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-10 px-4 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="Apply refinement"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                {/* Compact Final Item Check */}
                <div className="bg-white border border-[#E4E4DF] rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold text-[#16181A]">
                      Final items ({items.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => onChangeStage('review')}
                      className="text-[12px] font-semibold text-[#1D4D42] hover:underline cursor-pointer"
                    >
                      Edit swaps & quantities
                    </button>
                  </div>
                  <div className="divide-y divide-[#E4E4DF] max-h-60 overflow-y-auto pr-1">
                    {items.map((entry) => {
                      const item = resolvePlanItem(entry);
                      if (!item) return null;
                      return (
                        <div key={item.id} className="py-2 flex items-center justify-between gap-3 text-[13px]">
                          <div className="min-w-0">
                            <p className="text-[#16181A] font-medium truncate">
                              {entry.quantity}× {item.name}
                            </p>
                            <p className="text-[11px] text-[#6C727A]">{item.aisle}</p>
                          </div>
                          <span className="font-mono tabular-nums text-[#16181A] shrink-0">
                            ${(item.price * entry.quantity).toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Fulfillment & Checkout Form */}
              <form
                onSubmit={handlePlaceOrder}
                className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E4E4DF] rounded-xl p-6 space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-display text-[22px] font-semibold text-[#16181A]">
                    CymbalMart Checkout
                  </h2>
                  <p className="text-[12px] text-[#6C727A]">
                    Demo checkout · Generates a local pickup or delivery receipt
                  </p>
                </div>

                {/* Fulfillment Option */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[#16181A]">
                    Fulfillment method
                  </span>
                  <div className="space-y-1.5">
                    {FULFILLMENT_OPTIONS.map((opt) => {
                      const active = config.fulfillment === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateConfig({ fulfillment: opt.id as FulfillmentMethod }, false)
                          }
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                            active
                              ? 'border-[#1D4D42] bg-[#E9F0EE]'
                              : 'border-[#E4E4DF] bg-[#F7F7F5] hover:border-[#D1D1C9]'
                          }`}
                        >
                          <div>
                            <p className="text-[13px] font-semibold text-[#16181A]">{opt.label}</p>
                            <p className="text-[11px] text-[#6C727A]">{opt.detail}</p>
                          </div>
                          <span className="font-mono tabular-nums text-[12px] font-medium text-[#16181A]">
                            {opt.fee === 0 ? 'Free' : `$${opt.fee.toFixed(2)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Host Details */}
                <div className="space-y-3 pt-2 border-t border-[#E4E4DF]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="chk-name" className="block text-[12px] font-medium text-[#4B5056]">
                        Full name
                      </label>
                      <input
                        id="chk-name"
                        type="text"
                        required
                        value={hostName}
                        onChange={(e) => setHostName(e.target.value)}
                        placeholder="Jordan Lee"
                        className="w-full h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="chk-phone" className="block text-[12px] font-medium text-[#4B5056]">
                        Phone (optional)
                      </label>
                      <input
                        id="chk-phone"
                        type="tel"
                        value={hostPhone}
                        onChange={(e) => setHostPhone(e.target.value)}
                        placeholder="(555) 014-8820"
                        className="w-full h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="chk-email" className="block text-[12px] font-medium text-[#4B5056]">
                      Email for confirmation copy
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      required
                      value={hostEmail}
                      onChange={(e) => setHostEmail(e.target.value)}
                      placeholder="jordan@example.com"
                      className="w-full h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                    />
                  </div>

                  {config.fulfillment === 'delivery' && (
                    <div className="space-y-1">
                      <label htmlFor="chk-address" className="block text-[12px] font-medium text-[#4B5056]">
                        Delivery address
                      </label>
                      <input
                        id="chk-address"
                        type="text"
                        required
                        value={hostAddress}
                        onChange={(e) => setHostAddress(e.target.value)}
                        placeholder="742 Market St, Suite 4B"
                        className="w-full h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                      />
                    </div>
                  )}

                  {config.fulfillment !== 'instore' && (
                    <div className="space-y-1">
                      <label htmlFor="chk-slot" className="block text-[12px] font-medium text-[#4B5056]">
                        {config.fulfillment === 'pickup' ? 'Pickup window' : 'Delivery window'}
                      </label>
                      <select
                        id="chk-slot"
                        value={deliverySlot}
                        onChange={(e) => setDeliverySlot(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                      >
                        <option>Friday, 3:00 – 5:00 PM</option>
                        <option>Saturday, 10:00 AM – 12:00 PM</option>
                        <option>Saturday, 1:00 – 3:00 PM</option>
                        <option>Sunday, 9:00 – 11:00 AM</option>
                      </select>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label htmlFor="chk-notes" className="block text-[12px] font-medium text-[#4B5056]">
                      Substitution / packing notes
                    </label>
                    <input
                      id="chk-notes"
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Keep cold items bagged separately"
                      className="w-full h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Final Pricing Summary */}
                <div className="pt-4 border-t border-[#E4E4DF] space-y-2 text-[13px]">
                  <div className="flex justify-between text-[#4B5056]">
                    <span>Subtotal ({items.length} items)</span>
                    <span className="font-mono tabular-nums">${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#4B5056]">
                    <span className="flex items-center gap-2">
                      <span>Est. tax ({config.taxRate}%)</span>
                      <button
                        type="button"
                        onClick={() => onUpdateConfig({ includeTax: !config.includeTax }, false)}
                        className="text-[11px] font-medium text-[#1D4D42] hover:underline cursor-pointer"
                      >
                        {config.includeTax ? 'Exclude' : 'Include'}
                      </button>
                    </span>
                    <span className="font-mono tabular-nums">${tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#4B5056]">
                    <span>Fulfillment</span>
                    <span className="font-mono tabular-nums">
                      {fulfillmentFee === 0 ? 'Free' : `$${fulfillmentFee.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-[17px] font-semibold text-[#16181A] pt-2 border-t border-[#E4E4DF]">
                    <span>Estimated total</span>
                    <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
                  </div>
                  <p
                    className={`text-[12px] font-medium flex items-center gap-1.5 ${
                      isOverBudget ? 'text-[#A61B1B]' : 'text-[#1D4D42]'
                    }`}
                  >
                    {isOverBudget ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>${Math.abs(remaining).toFixed(2)} over your ${config.budget} budget</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>${remaining.toFixed(2)} under your ${config.budget} budget</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="submit"
                    disabled={items.length === 0}
                    className="w-full h-12 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer disabled:cursor-not-allowed"
                  >
                    Finalize & Place Demo Order
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeStage('review')}
                    className="w-full h-9 text-[13px] font-medium text-[#4B5056] hover:text-[#16181A] cursor-pointer"
                  >
                    ← Back to Review List
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
