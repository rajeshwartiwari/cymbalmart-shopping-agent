import { CATALOG, CATALOG_BY_ID, FULFILLMENT_OPTIONS, getAlternatives } from '../data/catalog';
import {
  applyFollowUpCommand,
  calculatePlanSubtotal,
  calculatePlanTotal,
  isItemCompatible,
  planFromFreshPrompt,
  resolvePlanItem,
} from './plannerEngine';
import type {
  CatalogItem,
  DietaryFlag,
  NavTab,
  PlanConfig,
  PlanItem,
  PlannerStage,
} from '../types';

export interface AssistantActionLink {
  label: string;
  tab?: NavTab;
  stage?: PlannerStage;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  changes?: string[];
  recommendedIds?: string[];
  action?: AssistantActionLink;
}

export interface AssistantResponse {
  reply: AssistantMessage;
  nextConfig?: PlanConfig;
  nextItems?: PlanItem[];
  navigate?: { tab?: NavTab; stage?: PlannerStage };
}

function timeNow(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function createAssistantWelcome(config: PlanConfig, items: PlanItem[]): AssistantMessage {
  const subtotal = calculatePlanSubtotal(items);
  return {
    id: 'cm-assistant-welcome',
    role: 'assistant',
    text: `Hi, I'm the CymbalMart Assistant. I run entirely on built-in store rules—no API key needed. Your current plan has ${items.length} items ($${subtotal.toFixed(2)} vs. $${config.budget} budget). Type or use the mic to ask about products, hosting quantities, pickup fees, or list changes.`,
    timestamp: timeNow(),
  };
}

function makeMsg(
  text: string,
  extra?: Partial<Pick<AssistantMessage, 'changes' | 'recommendedIds' | 'action'>>
): AssistantMessage {
  return {
    id: `cm-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'assistant',
    text,
    timestamp: timeNow(),
    ...extra,
  };
}

function findMatchingItems(query: string, limit = 3): CatalogItem[] {
  const lower = query.toLowerCase();
  const dietary: DietaryFlag[] = [];
  if (/vegan|plant[- ]based|dairy[- ]free/.test(lower)) dietary.push('vegan');
  if (/gluten[- ]free|\bgf\b/.test(lower)) dietary.push('gluten-free');
  if (/nut[- ]free/.test(lower)) dietary.push('nut-free');
  if (/non[- ]alcoholic|mocktail|zero[- ]proof/.test(lower)) dietary.push('non-alcoholic');

  const wantsEco = /(eco|compostable|biodegradable|reusable)/.test(lower);
  const wantsKid = /(kid|child|family)/.test(lower);
  const wantsSnack = /(snack|food|bite|dip|cracker|olive|cheese|fruit|popcorn|pastry|cake|starter)/.test(lower);
  const wantsDrink = /(drink|beverage|sparkling|mocktail|mixer|wine|coffee|ice)/.test(lower);
  const wantsDecor = /(decor|light|candle|flower|floral|garland|runner)/.test(lower);
  const wantsTableware = /(plate|napkin|cup|cutlery|board|platter|tableware)/.test(lower);
  const wantsCheap = /(cheap|cheapest|budget|affordable|low[- ]cost|value)/.test(lower);

  let pool = CATALOG.filter((item) => isItemCompatible(item, dietary));
  if (wantsEco) pool = pool.filter((i) => i.ecoFriendly);
  if (wantsKid) pool = pool.filter((i) => i.kidFriendly);
  if (wantsSnack) pool = pool.filter((i) => i.category === 'Food & Snacks');
  else if (wantsDrink) pool = pool.filter((i) => i.category === 'Drinks & Ice');
  else if (wantsDecor) pool = pool.filter((i) => i.category === 'Decor & Lighting');
  else if (wantsTableware) pool = pool.filter((i) => i.category === 'Tableware');

  if (wantsCheap) {
    pool = [...pool].sort((a, b) => a.price - b.price);
  }
  return pool.slice(0, limit);
}

export function processAssistantMessage(
  input: string,
  config: PlanConfig,
  items: PlanItem[]
): AssistantResponse {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  const { subtotal, tax, fulfillmentFee, total } = calculatePlanTotal(items, config);
  const diff = config.budget - subtotal;
  const uniqueAisles = new Set(items.map((p) => resolvePlanItem(p)?.aisle).filter(Boolean)).size;

  // 1. Greetings
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|howdy)[!. ]*$/.test(lower)) {
    return {
      reply: makeMsg(
        `Hello! Ready to help with your ${config.title}. You can ask me to check your budget, recommend vegan or gluten-free items, calculate ice/plate quantities, or change your shopping list directly.`
      ),
    };
  }

  // 2. Help / Capabilities
  if (/(what can you do|help me|^help$|commands|how does this work|api key)/.test(lower)) {
    return {
      reply: makeMsg(
        'I run locally on built-in CymbalMart rules—zero API key or external requests. Here is what I can handle:',
        {
          changes: [
            'Check status: "What\'s my current total?" or "Am I over budget?"',
            'Hosting math: "How much ice for 20 guests?" or "How many plates per person?"',
            'Browse picks: "Vegan snack ideas" or "Cheapest tableware"',
            'Edit your list: "Add 4 guests", "Align to budget", "Add candles", "Make it non-alcoholic"',
            'Navigate: "Open catalog", "Show checklist", or "Go to checkout"',
          ],
        }
      ),
    };
  }

  // 3. Direct Navigation requests
  if (/(go to|open|show|take me to)\s+(the\s+)?(catalog|store|products|supplies)/.test(lower)) {
    return {
      reply: makeMsg(`Opening the CymbalMart catalog (${CATALOG.length} sample items).`, {
        action: { label: 'Open Catalog', tab: 'catalog' },
      }),
      navigate: { tab: 'catalog' },
    };
  }
  if (/(go to|open|show|take me to)\s+(the\s+)?(checklist|shopping list|aisle list|manifest)/.test(lower)) {
    return {
      reply: makeMsg(`Opening your aisle-grouped checklist (${items.length} items across ${uniqueAisles} aisles).`, {
        action: { label: 'Open Checklist', tab: 'list' },
      }),
      navigate: { tab: 'list' },
    };
  }
  if (/(go to|open|show|take me to)\s+(the\s+)?(saved|saved plans)/.test(lower)) {
    return {
      reply: makeMsg('Opening your Saved Plans library.', {
        action: { label: 'Open Saved Plans', tab: 'saved' },
      }),
      navigate: { tab: 'saved' },
    };
  }
  if (/(go to|open|start|proceed to)\s+(the\s+)?(checkout|order|finalize|refine)/.test(lower)) {
    return {
      reply: makeMsg('Taking you to Step 03 — Refine & Checkout so you can pick fulfillment and finalize.', {
        action: { label: 'Go to Checkout', tab: 'planner', stage: 'checkout' },
      }),
      navigate: { tab: 'planner', stage: 'checkout' },
    };
  }
  if (/(go to|open|show|back to)\s+(the\s+)?(review|my list|plan)/.test(lower)) {
    return {
      reply: makeMsg('Showing Step 02 — Review List with your budget breakdown and inline swaps.', {
        action: { label: 'Review List', tab: 'planner', stage: 'review' },
      }),
      navigate: { tab: 'planner', stage: 'review' },
    };
  }

  // 4. Current Budget / Status Q&A
  if (
    /(total|cost so far|how much am i|budget status|over budget|under budget|per guest|summary|what('s| is) in my (list|cart|bag)|how many items)/.test(
      lower
    )
  ) {
    const statusLine =
      diff >= 0
        ? `You are $${diff.toFixed(2)} under your $${config.budget} budget.`
        : `You are $${Math.abs(diff).toFixed(2)} over your $${config.budget} budget—try saying "Align to budget" to optimize.`;
    return {
      reply: makeMsg(
        `Your "${config.title}" list currently has ${items.length} unique items across ${uniqueAisles} aisles. Subtotal is $${subtotal.toFixed(2)} (~$${(subtotal / Math.max(1, config.guests)).toFixed(2)}/guest)${config.includeTax ? `, tax $${tax.toFixed(2)}` : ''}${fulfillmentFee > 0 ? `, delivery $${fulfillmentFee.toFixed(2)}` : ''}, for an estimated total of $${total.toFixed(2)}. ${statusLine}`,
        {
          action: { label: 'Open Review List', tab: 'planner', stage: 'review' },
        }
      ),
    };
  }

  // 5. Fulfillment / Delivery / Pickup / Returns / Hours Q&A
  if (/(pickup|curbside|delivery|shipping|fee|hours|when can i pick|return|refund|payment|demo)/.test(lower)) {
    if (/(return|refund)/.test(lower)) {
      return {
        reply: makeMsg(
          'CymbalMart accepts returns on unopened non-perishable party supplies (tableware, lights, garlands, cards) within 30 days. Note that checkout in this app is a local demo—no real payment is collected.'
        ),
      };
    }
    if (/(payment|card|charge|real order)/.test(lower)) {
      return {
        reply: makeMsg(
          'This planner uses a simulated local checkout so you can generate a printable CymbalMart receipt (#CM-XXXX) without entering payment details or connecting to an external API.'
        ),
      };
    }
    const opts = FULFILLMENT_OPTIONS.map(
      (f) => `${f.label}: ${f.fee === 0 ? 'Free' : `$${f.fee.toFixed(2)}`} (${f.detail})`
    );
    return {
      reply: makeMsg('Here are our fulfillment options and typical windows (8:00 AM – 8:00 PM daily):', {
        changes: opts,
        action: { label: 'Choose at Checkout', tab: 'planner', stage: 'checkout' },
      }),
    };
  }

  // 6. Quantity / Hosting Formula Q&A
  if (/(how much|how many)\s+(ice|plates?|cups?|napkins?|drinks?|cans?|bottles?|food|cutlery)/.test(lower)) {
    const guestMatch = lower.match(/(?:for\s+)?(\d{1,3})\s*(?:guests?|people|friends?)/);
    const g = guestMatch ? Math.max(2, parseInt(guestMatch[1], 10)) : config.guests;

    if (/ice/.test(lower)) {
      const lbs = Math.ceil(g * 1.25);
      const packs = Math.ceil(g / 10);
      return {
        reply: makeMsg(
          `For ${g} guests, plan about ${lbs} lb of ice (~1.25 lb per guest for chilling + serving). That's ${packs} twin-pack(s) of our Double-Filtered Party Ice Bags (14 lb each).`,
          { recommendedIds: ['dr-ice-clear'] }
        ),
      };
    }
    if (/plates?/.test(lower)) {
      const totalPlates = Math.ceil(g * 2);
      const packs = Math.ceil(g / 12);
      return {
        reply: makeMsg(
          `Plan roughly ${totalPlates} plates for ${g} guests (~2 per person for snacks + mains/cake). That's ${packs} pack(s) of Compostable Bagasse Plates (25 ct) or ${Math.ceil(g / 10)} pack(s) of Fluted Matte Fiber Plates (16 ct).`,
          { recommendedIds: ['tw-plates-kraft', 'tw-plates-rim'] }
        ),
      };
    }
    if (/cups?/.test(lower)) {
      const totalCups = Math.ceil(g * 2.5);
      return {
        reply: makeMsg(
          `Guests set cups down often—budget about ${totalCups} cups for ${g} guests (~2.5 per person). ${Math.ceil(g / 10)} pack(s) of our 30-ct Plant-Based Clear Tumblers cover that cleanly.`,
          { recommendedIds: ['tw-cups-clear', 'tw-cups-coupe'] }
        ),
      };
    }
    if (/napkins?/.test(lower)) {
      const totalNapkins = Math.ceil(g * 3);
      return {
        reply: makeMsg(
          `For finger foods and cocktails, plan ~${totalNapkins} napkins for ${g} guests (3 per person). ${Math.ceil(g / 14)} pack(s) of 40-ct Unbleached Dinner Napkins do the trick.`,
          { recommendedIds: ['tw-napkins-paper', 'tw-napkins-linen'] }
        ),
      };
    }
    if (/(drinks?|cans?|bottles?)/.test(lower)) {
      const totalDrinks = Math.ceil(g * 2.5);
      return {
        reply: makeMsg(
          `For a 2.5–3 hour gathering with ${g} guests, budget ~${totalDrinks} drinks total (mix of sparkling water, zero-proof spritzes, or wine).`,
          { recommendedIds: ['dr-sparkling-citrus', 'dr-mocktail-botanical', 'dr-mixer-grapefruit'] }
        ),
      };
    }
  }

  // 7. Pairing Recommendations ("what pairs with cheese board")
  const pairMatch = lower.match(/pair(?:s|ing)?\s+(?:well\s+)?with\s+(?:the\s+)?([a-z0-9\s-]+)/);
  if (pairMatch) {
    const cleanPhrase = pairMatch[1].replace(/[?!.,]+$/g, '').trim();
    const keywords = cleanPhrase.split(/\s+/).filter((w) => w.length >= 3 && w !== 'board' && w !== 'set');
    const target =
      CATALOG.find((i) => i.name.toLowerCase().includes(cleanPhrase)) ||
      CATALOG.find((i) => keywords.some((kw) => i.name.toLowerCase().includes(kw)));
    if (target) {
      const pairs = target.pairsWith.filter((id) => Boolean(CATALOG_BY_ID[id]));
      const alts = getAlternatives(target).map((a) => a.id);
      const ids = Array.from(new Set([...pairs, ...alts])).slice(0, 3);
      return {
        reply: makeMsg(`${target.name} pairs well with these CymbalMart picks:`, {
          recommendedIds: ids,
        }),
      };
    }
  }

  // 8. Fresh Full-Event Plan Request
  const hasEventWord =
    /(rooftop|brunch|dinner|birthday|movie|picnic|party|corporate|team\s*building|wedding|reception|offsite|workshop)/.test(
      lower
    );
  const hasGuestOrBudgetOrVerb =
    /\b\d{1,3}\s*(?:people|guests?|friends?|adults?|kids?|persons?)\b/.test(lower) ||
    /(plan|create|build|start|throw|host|for\s+\d+|\$\d+|under\s+\d+)/.test(lower);
  const looksLikeFreshPlan =
    hasEventWord &&
    hasGuestOrBudgetOrVerb &&
    !/(what('s| is)|how much|how many|pairs?\s+with|ideas|recommend|suggest)/.test(lower);
  if (looksLikeFreshPlan) {
    const result = planFromFreshPrompt(trimmed, config);
    return {
      reply: makeMsg(result.summary, {
        changes: result.changes,
        action: { label: 'Review New List', tab: 'planner', stage: 'review' },
      }),
      nextConfig: result.config,
      nextItems: result.items,
      navigate: { tab: 'planner', stage: 'review' },
    };
  }

  // 9. List-Mutation Commands (delegated directly to deterministic plannerEngine!)
  const isMutation =
    /(add|remove|drop|delete|skip|swap|align|optimize|cheaper|save|trim|upgrade|elevate|make it|change|set|lower|raise|increase|decrease|guest|budget|non-alcoholic|vegan|gluten|nut-free|compostable|eco only|no plastic)/.test(
      lower
    ) && !/(ideas|recommend|suggest|what do you carry|what .* do you have|show me)/.test(lower);

  if (isMutation) {
    const result = applyFollowUpCommand(trimmed, config, items);
    if (result.changes.length > 0) {
      return {
        reply: makeMsg(result.summary, {
          changes: result.changes,
          action: { label: 'View Updated List', tab: 'planner', stage: 'review' },
        }),
        nextConfig: result.config,
        nextItems: result.items,
      };
    }
  }

  // 10. Product Discovery / Recommendations
  if (
    /(recommend|suggest|ideas|find|search|show me|what .* do you (have|carry|sell)|looking for|snack|drink|plate|light|candle|vegan|gluten|nut-free|eco|compostable|kid|cheap|cheapest|budget)/.test(
      lower
    )
  ) {
    const matches = findMatchingItems(trimmed, 3);
    if (matches.length > 0) {
      return {
        reply: makeMsg(
          `Here are ${matches.length} built-in CymbalMart matches for "${trimmed}". Click Add to place any item right into your shopping list:`,
          {
            recommendedIds: matches.map((m) => m.id),
            action: { label: 'Browse All in Catalog', tab: 'catalog' },
          }
        ),
      };
    }
  }

  // 11. Graceful Fallback
  return {
    reply: makeMsg(
      'I did not catch an exact rule for that yet. Try asking for vegan snack ideas, how much ice for 20 guests, your current budget total, pickup/delivery details, or a list tweak like "Add candles" or "Align to budget".',
      {
        action: { label: 'Explore Catalog', tab: 'catalog' },
      }
    ),
  };
}
