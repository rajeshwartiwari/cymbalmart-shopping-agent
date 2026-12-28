import { useEffect, useState, useCallback } from 'react';
import { ShoppingBag, Check } from 'lucide-react';
import { CATALOG_BY_ID, OCCASIONS, THEMES } from './data/catalog';
import {
  applyFollowUpCommand,
  buildPlanFromStructuredBrief,
  buildReason,
  calculatePlanSubtotal,
  calculatePlanTotal,
  calculateQuantity,
  generatePlanFromConfig,
  optimizePlanToBudget,
  planFromFreshPrompt,
  resolvePlanItem,
  upgradePlanTier,
} from './agent/plannerEngine';
import type {
  AgentMessage,
  CatalogItem,
  CustomItemData,
  NavTab,
  OrderReceipt,
  PlanConfig,
  PlanItem,
  PlannerStage,
  SavedPlan,
} from './types';
import { PlannerView } from './components/PlannerView';
import { CatalogView } from './components/CatalogView';
import { ShoppingListView } from './components/ShoppingListView';
import { SavedPlansView } from './components/SavedPlansView';
import { ProductDrawer } from './components/ProductDrawer';
import { BagDrawer } from './components/BagDrawer';
import { AssistantWidget } from './components/AssistantWidget';
import {
  createAssistantWelcome,
  processAssistantMessage,
  type AssistantMessage,
} from './agent/assistantEngine';

const STORAGE_KEY = 'cymbalmart_party_planner_v2';

const DEFAULT_CONFIG: PlanConfig = {
  title: 'Rooftop Minimal Cocktail · 16 guests',
  occasion: 'cocktail',
  theme: 'minimal',
  eventDate: 'Next Saturday',
  guests: 16,
  budget: 220,
  tier: 'balanced',
  dietary: ['vegan'],
  specialRequests: 'compostable tableware, ambient lighting',
  includeTax: false,
  taxRate: 8.5,
  fulfillment: 'pickup',
  prompt: 'Rooftop cocktail night for 16 guests, minimal theme, under $220 with vegan snacks',
};

function nowLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function buildSeededSavedPlans(): SavedPlan[] {
  const brunchConfig: PlanConfig = {
    title: 'Coastal Brunch · 10 guests',
    occasion: 'brunch',
    theme: 'coastal',
    guests: 10,
    budget: 165,
    tier: 'balanced',
    dietary: ['gluten-free'],
    specialRequests: 'coffee carafe, berry platter',
    includeTax: false,
    taxRate: 8.5,
    fulfillment: 'pickup',
    prompt: 'Coastal Sunday brunch for 10 people, budget $165, gluten-free options',
  };
  const brunchItems = generatePlanFromConfig(brunchConfig);

  const movieConfig: PlanConfig = {
    title: 'Retro Cinema Movie & Game · 8 guests',
    occasion: 'movie',
    theme: 'retro',
    guests: 8,
    budget: 110,
    tier: 'value',
    dietary: ['nut-free'],
    specialRequests: 'kid-friendly snacks',
    includeTax: false,
    taxRate: 8.5,
    fulfillment: 'delivery',
    prompt: 'Retro cinema movie night for 8 friends under $110, nut-free, kid-friendly',
  };
  const movieItems = generatePlanFromConfig(movieConfig);

  return [
    {
      id: 'seed-brunch',
      savedAt: 'Sample',
      config: brunchConfig,
      items: brunchItems,
      totalEstimate: calculatePlanSubtotal(brunchItems),
    },
    {
      id: 'seed-movie',
      savedAt: 'Sample',
      config: movieConfig,
      items: movieItems,
      totalEstimate: calculatePlanSubtotal(movieItems),
    },
  ];
}

interface PersistedState {
  config: PlanConfig;
  items: PlanItem[];
  messages: AgentMessage[];
  assistantMessages?: AssistantMessage[];
  savedPlans: SavedPlan[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.config && Array.isArray(parsed.items)) {
        return {
          config: parsed.config,
          items: parsed.items,
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          assistantMessages:
            Array.isArray(parsed.assistantMessages) && parsed.assistantMessages.length > 0
              ? parsed.assistantMessages
              : [createAssistantWelcome(parsed.config, parsed.items)],
          savedPlans: Array.isArray(parsed.savedPlans)
            ? parsed.savedPlans
            : buildSeededSavedPlans(),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const initialItems = generatePlanFromConfig(DEFAULT_CONFIG);
  const subtotal = calculatePlanSubtotal(initialItems);
  return {
    config: DEFAULT_CONFIG,
    items: initialItems,
    messages: [
      {
        id: 'init-1',
        role: 'agent',
        text: `Welcome to CymbalMart. I prepared a starter ${initialItems.length}-item vegan cocktail list for 16 guests ($${subtotal.toFixed(2)} subtotal, $${Math.max(0, DEFAULT_CONFIG.budget - subtotal).toFixed(2)} under your $220 cap). Adjust details in Define Event, review swaps, or refine constraints before checkout.`,
        timestamp: 'Just now',
        changes: [
          'Right-sized tableware, mixers, ice, and warm string lights',
          'Honored vegan + compostable tableware constraints',
        ],
      },
    ],
    savedPlans: buildSeededSavedPlans(),
    assistantMessages: [createAssistantWelcome(DEFAULT_CONFIG, initialItems)],
  };
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'planner', label: 'Planner' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'list', label: 'Checklist' },
  { id: 'saved', label: 'Saved Plans' },
];

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<NavTab>('planner');
  const [stage, setStage] = useState<PlannerStage>('define');
  const [config, setConfig] = useState<PlanConfig>(initial.config);
  const [items, setItems] = useState<PlanItem[]>(initial.items);
  const [messages, setMessages] = useState<AgentMessage[]>(initial.messages);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>(
    initial.assistantMessages ?? [createAssistantWelcome(initial.config, initial.items)]
  );
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>(initial.savedPlans);

  const [bagOpen, setBagOpen] = useState(false);
  const [inspectedItem, setInspectedItem] = useState<CatalogItem | null>(null);
  const [lastReceipt, setLastReceipt] = useState<OrderReceipt | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        config,
        items,
        messages,
        assistantMessages,
        savedPlans,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [config, items, messages, assistantMessages, savedPlans]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const appendAgentMessage = useCallback((text: string, changes?: string[]) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'agent',
        text,
        timestamp: nowLabel(),
        changes,
      },
    ]);
  }, []);

  const handleRunPrompt = useCallback(
    (prompt: string) => {
      const result = planFromFreshPrompt(prompt, config);
      setConfig(result.config);
      setItems(result.items);
      setLastReceipt(null);
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: prompt, timestamp: nowLabel() },
        {
          id: `a-${Date.now() + 1}`,
          role: 'agent',
          text: result.summary,
          timestamp: nowLabel(),
          changes: result.changes,
        },
      ]);
      setStage('review');
      showToast(`Built list for ${result.config.guests} guests`);
    },
    [config, showToast]
  );

  const handleBuildFromBrief = useCallback(
    (brief: PlanConfig) => {
      const result = buildPlanFromStructuredBrief(brief);
      setConfig(result.config);
      setItems(result.items);
      setLastReceipt(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: 'user',
          text: `Brief: ${result.config.title} · Budget $${result.config.budget}${result.config.specialRequests ? ` · ${result.config.specialRequests}` : ''}`,
          timestamp: nowLabel(),
        },
        {
          id: `a-${Date.now() + 1}`,
          role: 'agent',
          text: result.summary,
          timestamp: nowLabel(),
          changes: result.changes,
        },
      ]);
      setStage('review');
      showToast('CymbalMart list ready to review');
    },
    [showToast]
  );

  const handleFollowUp = useCallback(
    (text: string) => {
      const result = applyFollowUpCommand(text, config, items);
      setConfig(result.config);
      setItems(result.items);
      setLastReceipt(null);
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text, timestamp: nowLabel() },
        {
          id: `a-${Date.now() + 1}`,
          role: 'agent',
          text: result.summary,
          timestamp: nowLabel(),
          changes: result.changes.length > 0 ? result.changes : undefined,
        },
      ]);
      if (result.changes.length > 0) {
        showToast('Updated plan');
      }
    },
    [config, items, showToast]
  );

  const handleUpdateConfig = useCallback(
    (patch: Partial<PlanConfig>, regenerate = false) => {
      setConfig((prev) => {
        const next: PlanConfig = { ...prev, ...patch };
        if (patch.occasion || patch.theme || patch.guests) {
          const meta = OCCASIONS.find((o) => o.id === next.occasion);
          const themeMeta = THEMES.find((t) => t.id === next.theme);
          next.title = `${themeMeta ? themeMeta.label : ''} ${meta ? meta.shortLabel : 'Event'} · ${next.guests} guests`.trim();
        }
        if (regenerate) {
          const nextItems = generatePlanFromConfig(next);
          setItems(nextItems);
          const subtotal = calculatePlanSubtotal(nextItems);
          appendAgentMessage(
            `Rebuilt list for ${next.guests} guests (${next.tier} tier) — $${subtotal.toFixed(2)} subtotal.`
          );
        }
        return next;
      });
    },
    [appendAgentMessage]
  );

  const handleAddItem = useCallback(
    (item: CatalogItem) => {
      setItems((prev) => {
        const existing = prev.find((p) => p.itemId === item.id);
        if (existing) {
          return prev.map((p) =>
            p.itemId === item.id ? { ...p, quantity: p.quantity + 1 } : p
          );
        }
        const qty = calculateQuantity(item, config.guests);
        return [
          ...prev,
          {
            itemId: item.id,
            quantity: qty,
            checked: false,
            addedByUser: true,
            reason: `Added manually — ${buildReason(item, qty, config.guests)}`,
          },
        ];
      });
      showToast(`Added ${item.name}`);
    },
    [config.guests, showToast]
  );

  const handleUpdateQty = useCallback((itemId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((entry) =>
          entry.itemId === itemId ? { ...entry, quantity: entry.quantity + delta } : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }, []);

  const handleSetQty = useCallback((itemId: string, quantity: number) => {
    const clamped = Math.max(1, Math.min(99, Math.round(quantity)));
    if (!Number.isFinite(clamped)) return;
    setItems((prev) =>
      prev.map((entry) => (entry.itemId === itemId ? { ...entry, quantity: clamped } : entry))
    );
  }, []);

  const handleAddCustomItem = useCallback(
    (data: CustomItemData, quantity: number) => {
      const safeQty = Math.max(1, Math.min(99, Math.round(quantity)));
      const safePrice = Math.max(0, Number(data.price.toFixed(2)));
      const newEntry: PlanItem = {
        itemId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        quantity: safeQty,
        checked: false,
        addedByUser: true,
        reason: 'Custom item added by host.',
        custom: {
          ...data,
          price: safePrice,
        },
      };
      setItems((prev) => [...prev, newEntry]);
      setLastReceipt(null);
      showToast(`Added ${data.name}`);
    },
    [showToast]
  );

  const handleUpdateCustomPrice = useCallback((itemId: string, price: number) => {
    if (!Number.isFinite(price) || price < 0) return;
    const rounded = Number(price.toFixed(2));
    setItems((prev) =>
      prev.map((entry) =>
        entry.itemId === itemId && entry.custom
          ? { ...entry, custom: { ...entry.custom, price: rounded } }
          : entry
      )
    );
  }, []);

  const handleUpdateBudget = useCallback((budget: number) => {
    if (!Number.isFinite(budget) || budget < 0) return;
    setConfig((prev) => ({ ...prev, budget: Math.round(budget) }));
  }, []);

  const handleRemoveItem = useCallback(
    (itemId: string) => {
      const entry = items.find((p) => p.itemId === itemId);
      const removed = entry ? resolvePlanItem(entry) : undefined;
      setItems((prev) => prev.filter((p) => p.itemId !== itemId));
      setLastReceipt(null);
      if (removed) {
        showToast(`Removed ${removed.name}`);
      }
    },
    [items, showToast]
  );

  const handleSwapItem = useCallback(
    (oldItemId: string, newItem: CatalogItem) => {
      const oldItem = CATALOG_BY_ID[oldItemId];
      setItems((prev) => {
        const qty = calculateQuantity(newItem, config.guests);
        return prev.map((entry) =>
          entry.itemId === oldItemId
            ? {
                itemId: newItem.id,
                quantity: qty,
                checked: entry.checked,
                addedByUser: true,
                reason: `Swapped from ${oldItem?.name ?? 'previous pick'} — ${buildReason(newItem, qty, config.guests)}`,
              }
            : entry
        );
      });
      appendAgentMessage(`Swapped ${oldItem?.name ?? 'item'} → ${newItem.name}.`);
      showToast(`Swapped to ${newItem.name}`);
    },
    [appendAgentMessage, config.guests, showToast]
  );

  const handleOptimizeBudget = useCallback(() => {
    const opt = optimizePlanToBudget(items, config.budget, config.guests, config.dietary);
    if (opt.changes.length === 0) {
      const subtotal = calculatePlanSubtotal(items);
      const msg =
        subtotal <= config.budget
          ? `Already $${(config.budget - subtotal).toFixed(2)} under your $${config.budget} budget with value-aligned picks.`
          : 'No more optional items or lower-cost swaps remain. Raise budget or remove an essential item.';
      appendAgentMessage(msg);
      showToast(subtotal <= config.budget ? 'Aligned with budget' : 'Manual trim needed');
      return;
    }
    setItems(opt.items);
    const nextSubtotal = calculatePlanSubtotal(opt.items);
    appendAgentMessage(`Aligned list to $${nextSubtotal.toFixed(2)} subtotal.`, opt.changes);
    showToast(`Aligned (${opt.changes.length} changes)`);
  }, [appendAgentMessage, config.budget, config.dietary, config.guests, items, showToast]);

  const handleUpgradeTier = useCallback(() => {
    const up = upgradePlanTier(items, config.guests, config.dietary);
    if (up.changes.length === 0) {
      appendAgentMessage('All compatible items are already at the top CymbalMart Reserve tier.');
      showToast('Already elevated');
      return;
    }
    setItems(up.items);
    setConfig((prev) => ({ ...prev, tier: 'elevated' }));
    const nextSubtotal = calculatePlanSubtotal(up.items);
    appendAgentMessage(
      `Elevated ${up.changes.length} picks — new subtotal $${nextSubtotal.toFixed(2)}.`,
      up.changes
    );
    showToast(`Elevated ${up.changes.length} items`);
  }, [appendAgentMessage, config.dietary, config.guests, items, showToast]);

  const handleSavePlan = useCallback(
    (customTitle?: string) => {
      const title = customTitle?.trim() || config.title;
      const subtotal = calculatePlanSubtotal(items);
      const snapshot: SavedPlan = {
        id: `plan-${Date.now()}`,
        savedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        config: { ...config, title },
        items: items.map((i) => ({ ...i })),
        totalEstimate: subtotal,
      };
      setSavedPlans((prev) => [snapshot, ...prev]);
      showToast(`Saved "${title}"`);
    },
    [config, items, showToast]
  );

  const handleLoadPlan = useCallback(
    (plan: SavedPlan) => {
      setConfig({ ...plan.config });
      setItems(plan.items.map((i) => ({ ...i })));
      setLastReceipt(null);
      setActiveTab('planner');
      setStage('review');
      appendAgentMessage(`Loaded saved plan "${plan.config.title}" (${plan.items.length} items).`);
      showToast(`Loaded "${plan.config.title}"`);
    },
    [appendAgentMessage, showToast]
  );

  const handleDuplicatePlan = useCallback(
    (plan: SavedPlan) => {
      const copy: SavedPlan = {
        ...plan,
        id: `plan-${Date.now()}`,
        savedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        config: { ...plan.config, title: `${plan.config.title} (Copy)` },
      };
      setSavedPlans((prev) => [copy, ...prev]);
      showToast('Duplicated saved plan');
    },
    [showToast]
  );

  const handleDeletePlan = useCallback(
    (id: string) => {
      setSavedPlans((prev) => prev.filter((p) => p.id !== id));
      showToast('Deleted saved plan');
    },
    [showToast]
  );

  const handleResetPlan = useCallback(() => {
    const freshItems = generatePlanFromConfig(DEFAULT_CONFIG);
    setConfig(DEFAULT_CONFIG);
    setItems(freshItems);
    setLastReceipt(null);
    appendAgentMessage('Reset to the default 16-guest CymbalMart cocktail plan.');
    showToast('Plan reset');
  }, [appendAgentMessage, showToast]);

  const handleToggleCheck = useCallback((itemId: string) => {
    setItems((prev) =>
      prev.map((entry) =>
        entry.itemId === itemId ? { ...entry, checked: !entry.checked } : entry
      )
    );
  }, []);

  const handleCheckAll = useCallback((checked: boolean) => {
    setItems((prev) => prev.map((entry) => ({ ...entry, checked })));
  }, []);

  const handleCopyPlainList = useCallback(async () => {
    const { subtotal, tax, fulfillmentFee, total } = calculatePlanTotal(items, config);
    const lines = [
      `CymbalMart — ${config.title}`,
      `Guests: ${config.guests} | Budget: $${config.budget}`,
      '----------------------------------------',
      ...items.map((entry) => {
        const item = resolvePlanItem(entry);
        if (!item) return '';
        return `${entry.quantity}x ${item.name} (${item.sku} · ${item.aisle}) — $${(item.price * entry.quantity).toFixed(2)}`;
      }).filter(Boolean),
      '----------------------------------------',
      `Subtotal: $${subtotal.toFixed(2)}`,
      config.includeTax ? `Tax: $${tax.toFixed(2)}` : '',
      fulfillmentFee > 0 ? `Delivery: $${fulfillmentFee.toFixed(2)}` : '',
      `Total: $${total.toFixed(2)}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('CymbalMart list copied');
    } catch {
      showToast('Clipboard unavailable — try Export CSV');
    }
  }, [config, items, showToast]);

  const handleExportCsv = useCallback(() => {
    const rows = [
      ['SKU', 'Aisle', 'Item', 'Brand', 'Pack Size', 'Quantity', 'Unit Price', 'Line Total'],
      ...items
        .map((entry) => ({ entry, item: resolvePlanItem(entry) }))
        .filter((x): x is { entry: PlanItem; item: NonNullable<ReturnType<typeof resolvePlanItem>> } =>
          Boolean(x.item)
        )
        .map(({ entry, item }) => [
          item.sku,
          item.aisle,
          item.name,
          item.brand,
          item.unitLabel,
          String(entry.quantity),
          item.price.toFixed(2),
          (item.price * entry.quantity).toFixed(2),
        ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cymbalmart-${config.occasion}-${config.guests}-guests.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded CymbalMart CSV');
  }, [config.guests, config.occasion, items, showToast]);

  const totalPacks = items.reduce((sum, i) => sum + i.quantity, 0);
  const currentSubtotal = calculatePlanSubtotal(items);
  const inspectedQty = inspectedItem
    ? items.find((p) => p.itemId === inspectedItem.id)?.quantity ?? 0
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#16181A]">
      {/* Exact 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-[#E4E4DF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setActiveTab('planner');
              setStage('define');
            }}
            className="font-display text-[18px] sm:text-[21px] font-semibold tracking-[-0.02em] text-[#16181A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            CymbalMart Shopping Agent
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {NAV_ITEMS.map((nav) => {
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`text-[14px] font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1D4D42] text-[#16181A]'
                      : 'border-transparent text-[#4B5056] hover:text-[#16181A]'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="h-9 px-4 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[13px] font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>View Bag ({totalPacks})</span>
          </button>
        </div>

        <nav
          className="md:hidden border-t border-[#E4E4DF] px-4 py-2 flex items-center gap-4 overflow-x-auto"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((nav) => {
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`text-[13px] font-medium whitespace-nowrap shrink-0 pb-0.5 border-b-2 cursor-pointer ${
                  active
                    ? 'border-[#1D4D42] text-[#16181A]'
                    : 'border-transparent text-[#4B5056]'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {activeTab === 'planner' && (
          <PlannerView
            stage={stage}
            onChangeStage={setStage}
            config={config}
            items={items}
            messages={messages}
            lastReceipt={lastReceipt}
            onRunPrompt={handleRunPrompt}
            onBuildFromBrief={handleBuildFromBrief}
            onFollowUp={handleFollowUp}
            onUpdateConfig={handleUpdateConfig}
            onUpdateQty={handleUpdateQty}
            onSetQty={handleSetQty}
            onAddCustomItem={handleAddCustomItem}
            onUpdateCustomPrice={handleUpdateCustomPrice}
            onRemoveItem={handleRemoveItem}
            onSwapItem={handleSwapItem}
            onOptimizeBudget={handleOptimizeBudget}
            onUpgradeTier={handleUpgradeTier}
            onSavePlan={() => handleSavePlan()}
            onResetPlan={handleResetPlan}
            onOpenCatalog={() => setActiveTab('catalog')}
            onOpenProduct={setInspectedItem}
            onFinalizeOrder={(receipt) => {
              setLastReceipt(receipt);
              showToast(`Order ${receipt.orderNumber} finalized`);
            }}
            onResetReceipt={() => setLastReceipt(null)}
            onCopyList={handleCopyPlainList}
            onExportCsv={handleExportCsv}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogView
            planItems={items}
            onAddItem={handleAddItem}
            onUpdateQty={handleUpdateQty}
            onOpenProduct={setInspectedItem}
          />
        )}

        {activeTab === 'list' && (
          <ShoppingListView
            config={config}
            items={items}
            onToggleCheck={handleToggleCheck}
            onCheckAll={handleCheckAll}
            onUpdateQty={handleUpdateQty}
            onSetQty={handleSetQty}
            onUpdateBudget={handleUpdateBudget}
            onUpdateCustomPrice={handleUpdateCustomPrice}
            onAddCustomItem={handleAddCustomItem}
            onRemoveItem={handleRemoveItem}
            onToggleTax={() =>
              setConfig((prev) => ({ ...prev, includeTax: !prev.includeTax }))
            }
            onNotify={showToast}
            onOpenCatalog={() => setActiveTab('catalog')}
          />
        )}

        {activeTab === 'saved' && (
          <SavedPlansView
            currentTitle={config.title}
            currentGuests={config.guests}
            currentSubtotal={currentSubtotal}
            savedPlans={savedPlans}
            onSaveCurrent={handleSavePlan}
            onLoadPlan={handleLoadPlan}
            onDuplicatePlan={handleDuplicatePlan}
            onDeletePlan={handleDeletePlan}
          />
        )}
      </main>

      <footer className="border-t border-[#E4E4DF] mt-12 no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px] text-[#6C727A]">
          <p>
            CymbalMart Shopping Agent · Built-in sample catalog with local browser state
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className="hover:text-[#16181A] transition-colors cursor-pointer"
            >
              Browse Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className="hover:text-[#16181A] transition-colors cursor-pointer"
            >
              Aisle Checklist
            </button>
          </div>
        </div>
      </footer>

      <ProductDrawer
        item={inspectedItem}
        quantityInPlan={inspectedQty}
        onClose={() => setInspectedItem(null)}
        onAdd={handleAddItem}
        onUpdateQty={handleUpdateQty}
        onSelectProduct={setInspectedItem}
      />

      <BagDrawer
        open={bagOpen}
        config={config}
        items={items}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOptimizeBudget={handleOptimizeBudget}
        onViewShoppingList={() => setActiveTab('list')}
        onProceedToCheckout={() => {
          setActiveTab('planner');
          setStage('checkout');
        }}
      />

      <AssistantWidget
        messages={assistantMessages}
        planItems={items}
        onSend={(text) => {
          const userMsg: AssistantMessage = {
            id: `cm-u-${Date.now()}`,
            role: 'user',
            text,
            timestamp: nowLabel(),
          };
          const res = processAssistantMessage(text, config, items);
          setAssistantMessages((prev) => [...prev, userMsg, res.reply]);
          if (res.nextConfig) setConfig(res.nextConfig);
          if (res.nextItems) {
            setItems(res.nextItems);
            setLastReceipt(null);
            showToast('Updated plan from Assistant');
          }
          if (res.navigate?.tab) setActiveTab(res.navigate.tab);
          if (res.navigate?.stage) setStage(res.navigate.stage);
        }}
        onAddItem={handleAddItem}
        onNavigate={(tab, targetStage) => {
          if (tab) setActiveTab(tab);
          if (targetStage) setStage(targetStage);
        }}
        onReset={() => {
          setAssistantMessages([createAssistantWelcome(config, items)]);
          showToast('Assistant conversation cleared');
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 bg-[#16181A] text-white text-[13px] font-medium px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 no-print"
        >
          <Check className="w-4 h-4 text-[#86C9B8]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
