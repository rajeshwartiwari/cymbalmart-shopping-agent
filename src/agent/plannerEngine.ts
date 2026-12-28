import {
  CATALOG,
  CATALOG_BY_ID,
  FULFILLMENT_OPTIONS,
  OCCASIONS,
  THEMES,
  getAlternatives,
} from '../data/catalog';
import type {
  CatalogItem,
  DietaryFlag,
  OccasionId,
  PlanConfig,
  PlanItem,
  ThemeId,
  Tier,
} from '../types';

export interface PlanGenerationResult {
  config: PlanConfig;
  items: PlanItem[];
  summary: string;
  changes: string[];
}

export function isItemCompatible(item: CatalogItem, dietary: DietaryFlag[]): boolean {
  for (const flag of dietary) {
    if (flag === 'vegan' && (item.containsDairy || item.containsMeat)) return false;
    if (flag === 'vegetarian' && item.containsMeat) return false;
    if (flag === 'gluten-free' && item.containsGluten) return false;
    if (flag === 'nut-free' && item.containsNuts) return false;
    if (flag === 'non-alcoholic' && item.containsAlcohol) return false;
    if (!item.dietary.includes(flag)) return false;
  }
  return true;
}

export function calculateQuantity(item: CatalogItem, guests: number): number {
  const safeGuests = Math.max(2, guests);
  if (item.scaling === 'fixed') return item.minPacks;
  return Math.max(item.minPacks, Math.ceil(safeGuests / item.guestsPerPack));
}

export function buildReason(item: CatalogItem, qty: number, guests: number): string {
  if (item.scaling === 'fixed') {
    return `1 × ${item.unitLabel} anchors the setup for ${guests} guests.`;
  }
  if (item.scaling === 'per-group') {
    return `${qty} × ${item.unitLabel.split('·')[0].trim()} covers a group of ${guests}.`;
  }
  const totalUnits = qty * item.unitsPerPack;
  if (
    item.unitsPerPack >= 8 &&
    (item.category === 'Tableware' ||
      item.id === 'dr-sparkling-citrus' ||
      item.id === 'dr-mocktail-botanical')
  ) {
    const perGuest = (totalUnits / Math.max(1, guests)).toFixed(1).replace(/\.0$/, '');
    return `${qty} packs (${totalUnits} total · ~${perGuest} per guest).`;
  }
  return `Scaled to ${qty} for ${guests} guests (~${item.guestsPerPack} served per pack).`;
}

export interface ResolvedPlanItem {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: CatalogItem['category'];
  aisle: string;
  price: number;
  unitLabel: string;
  isCustom: boolean;
  catalogItem?: CatalogItem;
}

export function resolvePlanItem(entry: PlanItem): ResolvedPlanItem | null {
  const catalog = CATALOG_BY_ID[entry.itemId];
  if (catalog) {
    return {
      id: catalog.id,
      sku: catalog.sku,
      name: catalog.name,
      brand: catalog.brand,
      category: catalog.category,
      aisle: catalog.aisle,
      price: catalog.price,
      unitLabel: catalog.unitLabel,
      isCustom: false,
      catalogItem: catalog,
    };
  }
  if (entry.custom) {
    return {
      id: entry.itemId,
      sku: 'CUSTOM',
      name: entry.custom.name,
      brand: 'Added by host',
      category: entry.custom.category,
      aisle: entry.custom.aisle,
      price: entry.custom.price,
      unitLabel: entry.custom.unitLabel,
      isCustom: true,
    };
  }
  return null;
}

export function calculatePlanSubtotal(items: PlanItem[]): number {
  return items.reduce((sum, entry) => {
    const resolved = resolvePlanItem(entry);
    return resolved ? sum + resolved.price * entry.quantity : sum;
  }, 0);
}

export function getFulfillmentFee(config: PlanConfig): number {
  const opt = FULFILLMENT_OPTIONS.find((f) => f.id === config.fulfillment);
  return opt ? opt.fee : 0;
}

export function calculatePlanTotal(
  items: PlanItem[],
  config: PlanConfig
): {
  subtotal: number;
  tax: number;
  fulfillmentFee: number;
  total: number;
} {
  const subtotal = calculatePlanSubtotal(items);
  const tax = config.includeTax ? subtotal * (config.taxRate / 100) : 0;
  const fulfillmentFee = getFulfillmentFee(config);
  return {
    subtotal,
    tax,
    fulfillmentFee,
    total: subtotal + tax + fulfillmentFee,
  };
}

function detectOccasion(text: string, fallback: OccasionId): OccasionId {
  const lower = text.toLowerCase();
  if (/(children'?s?\s+birthday|kid'?s?\s+birthday|toddler|superhero.*birthday|birthday.*kid|child)/.test(lower)) {
    return 'kids-birthday';
  }
  if (/(corporate|team\s*building|offsite|workshop|conference|office\s+event|company\s+event)/.test(lower)) {
    return 'corporate';
  }
  if (/(wedding|reception|bridal|ceremony|rehearsal)/.test(lower)) {
    return 'wedding';
  }
  if (/(rooftop|cocktail|happy hour|drinks|aperitivo|spritz|mixer|wine night)/.test(lower)) return 'cocktail';
  if (/(brunch|morning|coffee|pastry|pastries|breakfast|sunday)/.test(lower)) return 'brunch';
  if (/(dinner|candle|supper|seated|anniversary|feast)/.test(lower)) return 'dinner';
  if (/(birthday|bday|milestone|bash|celebration|cake|backyard)/.test(lower)) return 'birthday';
  if (/(movie|film|game|trivia|board game|watch party|popcorn)/.test(lower)) return 'movie';
  if (/(picnic|park|craft|outdoor|blanket|afternoon)/.test(lower)) return 'picnic';
  return fallback;
}

function detectTheme(text: string, fallback: ThemeId): ThemeId {
  const lower = text.toLowerCase();
  if (/(superhero|comic|avenger|hero|capes?)/.test(lower)) return 'superhero';
  if (/(professional|corporate|executive|business|office)/.test(lower)) return 'professional';
  if (/(tropical|tiki|island|palm|luau|hawaiian|pineapple|mango|cabana)/.test(lower)) return 'tropical';
  if (/(botanical|gar[dn]en|gardn|eucalyptus|floral|greenery|sage|outdoor)/.test(lower)) return 'botanical';
  if (/(minimal|rooftop|modern|sleek|monochrome)/.test(lower)) return 'minimal';
  if (/(festive|fiesta|colorful|garland|bold|bright)/.test(lower)) return 'festive';
  if (/(retro|cinema|movie|vintage|cozy movie)/.test(lower)) return 'retro';
  if (/(coastal|airy|beach|light|morning|lemon)/.test(lower)) return 'coastal';
  if (/(hearth|warm|candle|rustic|intimate|cozy)/.test(lower)) return 'hearth';
  return fallback;
}

function detectDate(text: string, fallback?: string): string {
  const match = text.match(
    /\b((?:(?:this|next)\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:this|next)\s+weekend|tomorrow|tonight)\b/i
  );
  if (match) {
    return match[1]
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }
  const monthMatch = text.match(
    /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/i
  );
  if (monthMatch) return monthMatch[1];
  return fallback || 'Next Saturday';
}

function detectGuests(text: string, fallback: number): number {
  const lower = text.toLowerCase();
  const explicit =
    lower.match(
      /(?:for|with|about|around|to|invite)\s+(\d{1,3})\s*(?:guests?|people|friends?|folk|adults?|kids?|persons?)?/
    ) || lower.match(/(\d{1,3})\s*(?:guests?|people|friends?|folk|adults?|kids?|persons?)/);
  if (explicit) {
    const n = parseInt(explicit[1], 10);
    if (n >= 2 && n <= 120) return n;
  }
  return fallback;
}

function detectBudget(text: string, fallback: number): number {
  const lower = text.toLowerCase();
  const match =
    lower.match(/(?:under|max|budget|below|cap|around|limit)\s*(?:of\s*)?\$?\s*(\d{2,5})/) ||
    lower.match(/\$\s*(\d{2,5})/);
  if (match) {
    const b = parseInt(match[1], 10);
    if (b >= 35 && b <= 25000) return b;
  }
  return fallback;
}

function detectDietary(text: string, existing: DietaryFlag[] = []): DietaryFlag[] {
  const lower = text.toLowerCase();
  const next = new Set<DietaryFlag>(existing);
  if (/(vegan|plant[- ]based|dairy[- ]free)/.test(lower)) next.add('vegan');
  if (/vegetarian/.test(lower)) next.add('vegetarian');
  if (/(gluten[- ]free|\bgf\b|celiac)/.test(lower)) next.add('gluten-free');
  if (/(nut[- ]free|no nuts|allergy)/.test(lower)) next.add('nut-free');
  if (/(non[- ]alcoholic|zero[- ]proof|mocktail|sober|no alcohol|dry party|virgin)/.test(lower)) {
    next.add('non-alcoholic');
  }
  if (/(allow alcohol|with wine|add wine|include alcohol)/.test(lower)) {
    next.delete('non-alcoholic');
  }
  return Array.from(next);
}

function detectTier(text: string, fallback: Tier): Tier {
  const lower = text.toLowerCase();
  if (/(cheap|cheaper|budget[- ]friendly|low[- ]cost|affordable|value|save money|minimal cost|essentials)/.test(lower)) {
    return 'value';
  }
  if (/(elevated|luxury|luxe|upscale|fancy|premium|upgrade|nice|refined)/.test(lower)) {
    return 'elevated';
  }
  if (/(balanced|mid|standard|classic)/.test(lower)) {
    return 'balanced';
  }
  return fallback;
}

function deriveTitle(occasion: OccasionId, theme: ThemeId, guests: number): string {
  const meta = OCCASIONS.find((o) => o.id === occasion);
  const themeMeta = THEMES.find((t) => t.id === theme);
  return `${themeMeta ? themeMeta.label : ''} ${meta ? meta.shortLabel : 'Event'} · ${guests} guests`.trim();
}

function pickBestForSlot(
  candidates: CatalogItem[],
  tier: Tier,
  dietary: DietaryFlag[],
  theme: ThemeId,
  specialText: string
): CatalogItem | null {
  const lower = specialText.toLowerCase();
  const wantsEco = /(eco|compostable|biodegradable|plastic[- ]free|sustainable|no plastic)/.test(lower);
  const wantsKids = /(kid|kids|child|children|family)/.test(lower);
  const noGlass = /(no glass|shatterproof|outdoor|rooftop|pool|park)/.test(lower);

  let compatible = candidates.filter((item) => isItemCompatible(item, dietary));
  if (compatible.length === 0) return null;

  if (wantsEco) {
    const eco = compatible.filter((i) => i.ecoFriendly);
    if (eco.length > 0) compatible = eco;
  }
  if (wantsKids) {
    const strictlyKid = compatible.filter((i) => i.kidFriendly === true);
    if (strictlyKid.length > 0) {
      compatible = strictlyKid;
    } else {
      const kidOk = compatible.filter((i) => i.kidFriendly !== false);
      if (kidOk.length > 0) compatible = kidOk;
    }
  }
  if (noGlass) {
    const safe = compatible.filter((i) => i.id !== 'tw-cups-coupe');
    if (safe.length > 0) compatible = safe;
  }

  const tierScore: Record<Tier, Record<Tier, number>> = {
    value: { value: 3, balanced: 2, elevated: 1 },
    balanced: { balanced: 3, value: 2, elevated: 1 },
    elevated: { elevated: 3, balanced: 2, value: 1 },
  };

  return compatible
    .map((item) => ({
      item,
      score:
        tierScore[tier][item.tier] +
        (item.themes?.includes(theme) ? 1.5 : 0) +
        (wantsEco && item.ecoFriendly ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score || a.item.price - b.item.price)[0].item;
}

export function generatePlanFromConfig(config: PlanConfig): PlanItem[] {
  const { occasion, theme, guests, tier, dietary, budget, specialRequests } = config;
  const combinedText = `${config.prompt} ${specialRequests}`.toLowerCase();

  const occasionSlots: Record<OccasionId, string[]> = {
    cocktail: ['plates', 'napkins', 'cups', 'coasters', 'starter', 'dip', 'crackers', 'sparkling', 'feature-drink', 'mixer', 'ice', 'lighting', 'candles', 'signage'],
    brunch: ['plates', 'napkins', 'cutlery', 'cups', 'pastry', 'fruit', 'coffee', 'sparkling', 'ice', 'runner', 'florals', 'favors'],
    dinner: ['plates', 'napkins', 'cutlery', 'cups', 'starter', 'dip', 'crackers', 'dessert', 'alcohol', 'sparkling', 'ice', 'runner', 'candles', 'florals', 'signage'],
    birthday: ['plates', 'napkins', 'cutlery', 'cups', 'starter', 'dip', 'crackers', 'dessert', 'sparkling', 'feature-drink', 'ice', 'lighting', 'banner', 'activity', 'favors'],
    'kids-birthday': ['plates', 'napkins', 'cutlery', 'cups', 'dip', 'crackers', 'fruit', 'dessert', 'sparkling', 'ice', 'banner', 'activity', 'favors'],
    corporate: ['plates', 'napkins', 'cutlery', 'cups', 'platter', 'dip', 'crackers', 'pastry', 'fruit', 'coffee', 'sparkling', 'ice', 'signage', 'activity', 'favors'],
    wedding: ['plates', 'napkins', 'cutlery', 'cups', 'starter', 'dip', 'crackers', 'dessert', 'alcohol', 'sparkling', 'ice', 'lighting', 'candles', 'runner', 'florals', 'signage', 'weather', 'outdoor-seating'],
    movie: ['plates', 'napkins', 'cups', 'snack-bowls', 'dip', 'crackers', 'sparkling', 'feature-drink', 'ice', 'seating', 'activity'],
    picnic: ['plates', 'napkins', 'cutlery', 'cups', 'dip', 'crackers', 'fruit', 'pastry', 'sparkling', 'ice', 'seating', 'banner', 'signage'],
  };

  const slotSet = new Set<string>(occasionSlots[occasion] || occasionSlots.cocktail);

  // Honor explicit themes & special requests by pulling in relevant slots
  if (theme === 'tropical') {
    slotSet.add('fruit');
    slotSet.add('mixer');
    slotSet.add('banner');
    slotSet.add('florals');
  }
  if (theme === 'superhero') {
    slotSet.add('banner');
    slotSet.add('activity');
    slotSet.add('favors');
    slotSet.add('dessert');
  }
  if (theme === 'professional') {
    slotSet.add('coffee');
    slotSet.add('signage');
    slotSet.add('activity');
  }
  if (/(candle|taper)/.test(combinedText)) slotSet.add('candles');
  if (/(light|string light|bistro|patio glow)/.test(combinedText)) slotSet.add('lighting');
  if (/(flower|floral|eucalyptus|centerpiece)/.test(combinedText)) slotSet.add('florals');
  if (/(coffee|espresso|cold brew)/.test(combinedText)) slotSet.add('coffee');
  if (/(trivia|game|activity|team)/.test(combinedText)) slotSet.add('activity');
  if (/(favor|take[- ]home|tea tin|cape|notebook)/.test(combinedText)) slotSet.add('favors');
  if (/(cake|dessert|sweet)/.test(combinedText)) slotSet.add('dessert');
  const requestedIceCream = /(ice\s*cream[e]?|gelato|sorbet)/.test(combinedText);
  if (requestedIceCream) {
    slotSet.add('frozen-dessert');
    if (!/cake/.test(combinedText)) {
      slotSet.delete('dessert');
    }
  }
  const requestedWine = /(wine|champagne|prosecco|pet[- ]nat)/.test(combinedText) && !dietary.includes('non-alcoholic');
  if (requestedWine) {
    slotSet.add('alcohol');
  }
  if (/(garland|banner)/.test(combinedText)) slotSet.add('banner');
  if (/(blanket|throw)/.test(combinedText)) slotSet.add('seating');
  if (/(weather|canopy|tent|umbrella|shade|rain)/.test(combinedText)) slotSet.add('weather');
  if (/(outdoor seating|chair|bench|seating)/.test(combinedText) && occasion !== 'picnic' && occasion !== 'movie') {
    slotSet.add('outdoor-seating');
  }
  if (/(label|allergy card|menu card|place card|badge|agenda)/.test(combinedText)) slotSet.add('signage');

  const isKidsContext = occasion === 'kids-birthday' || theme === 'superhero' || /(kid|child)/.test(combinedText);
  const effectiveDietary = isKidsContext && !dietary.includes('non-alcoholic')
    ? [...dietary, 'non-alcoholic' as DietaryFlag]
    : dietary;
  const effectiveText = isKidsContext ? `${combinedText} kid-friendly` : combinedText;

  const selected: PlanItem[] = [];
  const usedIds = new Set<string>();

  for (const slot of Array.from(slotSet)) {
    let candidates = CATALOG.filter((item) => item.swapGroup === slot);
    if (slot === 'alcohol' && dietary.includes('non-alcoholic')) {
      candidates = CATALOG.filter((item) => item.swapGroup === 'feature-drink');
    }
    const chosen = pickBestForSlot(candidates, tier, effectiveDietary, theme, effectiveText);
    if (chosen && !usedIds.has(chosen.id)) {
      usedIds.add(chosen.id);
      let qty = calculateQuantity(chosen, guests);
      let reason = buildReason(chosen, qty, guests);
      if (slot === 'ice' && /extra ice/.test(combinedText)) {
        qty += 1;
        reason = `Added +1 extra bag for your "extra ice" request (${qty * 14} lb total).`;
      } else if (chosen.themes?.includes(theme) && slot === 'runner') {
        reason = `Matches the ${THEMES.find((t) => t.id === theme)?.label} theme · ${reason}`;
      }
      const isExplicitRequest =
        (slot === 'frozen-dessert' && requestedIceCream) ||
        (slot === 'alcohol' && requestedWine);
      selected.push({
        itemId: chosen.id,
        quantity: qty,
        checked: false,
        addedByUser: isExplicitRequest || undefined,
        reason,
      });
    }
  }

  return optimizePlanToBudget(selected, budget, guests, effectiveDietary).items;
}

export function optimizePlanToBudget(
  items: PlanItem[],
  budget: number,
  guests: number,
  dietary: DietaryFlag[]
): { items: PlanItem[]; changes: string[] } {
  const next = items.map((i) => ({ ...i }));
  const changes: string[] = [];
  const subtotal = () => calculatePlanSubtotal(next);

  // Pass 1: swap highest-cost items down to lower-cost compatible alternatives
  const sortedByImpact = [...next].sort((a, b) => {
    const ia = CATALOG_BY_ID[a.itemId];
    const ib = CATALOG_BY_ID[b.itemId];
    return (ib?.price ?? 0) * b.quantity - (ia?.price ?? 0) * a.quantity;
  });

  for (const candidate of sortedByImpact) {
    if (subtotal() <= budget) break;
    const current = CATALOG_BY_ID[candidate.itemId];
    if (!current) continue;
    const alts = getAlternatives(current).filter(
      (alt) =>
        isItemCompatible(alt, dietary) &&
        alt.price * calculateQuantity(alt, guests) < current.price * candidate.quantity
    );
    if (alts.length > 0) {
      const cheapest = alts[0];
      const idx = next.findIndex((i) => i.itemId === candidate.itemId);
      if (idx !== -1 && !next.some((i) => i.itemId === cheapest.id)) {
        const oldCost = current.price * candidate.quantity;
        const newQty = calculateQuantity(cheapest, guests);
        const newCost = cheapest.price * newQty;
        next[idx] = {
          itemId: cheapest.id,
          quantity: newQty,
          checked: false,
          reason: `Swapped from ${current.name} to save $${(oldCost - newCost).toFixed(2)}.`,
        };
        changes.push(`Swapped ${current.name} → ${cheapest.name} (−$${(oldCost - newCost).toFixed(2)})`);
      }
    }
  }

  // Pass 2: trim optional non-essential items if still above budget
  if (subtotal() > budget) {
    const optionalOrder = [...next]
      .filter((entry) => {
        const item = CATALOG_BY_ID[entry.itemId];
        return item && !item.essential && !entry.addedByUser;
      })
      .sort((a, b) => {
        const ia = CATALOG_BY_ID[a.itemId];
        const ib = CATALOG_BY_ID[b.itemId];
        return (ib?.price ?? 0) * b.quantity - (ia?.price ?? 0) * a.quantity;
      });

    for (const entry of optionalOrder) {
      if (subtotal() <= budget) break;
      const idx = next.findIndex((i) => i.itemId === entry.itemId);
      if (idx !== -1) {
        const item = CATALOG_BY_ID[entry.itemId];
        const saved = (item?.price ?? 0) * entry.quantity;
        next.splice(idx, 1);
        changes.push(`Trimmed optional ${item?.name} (−$${saved.toFixed(2)})`);
      }
    }
  }

  return { items: next, changes };
}

export function upgradePlanTier(
  items: PlanItem[],
  guests: number,
  dietary: DietaryFlag[]
): { items: PlanItem[]; changes: string[] } {
  const next = items.map((i) => ({ ...i }));
  const changes: string[] = [];

  for (let i = 0; i < next.length; i++) {
    const current = CATALOG_BY_ID[next[i].itemId];
    if (!current || current.tier === 'elevated') continue;
    const alts = getAlternatives(current).filter(
      (alt) => isItemCompatible(alt, dietary) && alt.price > current.price
    );
    if (alts.length > 0) {
      const upgrade = alts[alts.length - 1];
      if (!next.some((entry) => entry.itemId === upgrade.id)) {
        const oldCost = current.price * next[i].quantity;
        const newQty = calculateQuantity(upgrade, guests);
        const newCost = upgrade.price * newQty;
        next[i] = {
          itemId: upgrade.id,
          quantity: newQty,
          checked: next[i].checked,
          reason: `Upgraded from ${current.name} (+$${(newCost - oldCost).toFixed(2)}).`,
        };
        changes.push(`Upgraded ${current.name} → ${upgrade.name} (+$${(newCost - oldCost).toFixed(2)})`);
      }
    }
  }

  return { items: next, changes };
}

export function planFromFreshPrompt(prompt: string, current: PlanConfig): PlanGenerationResult {
  const occasion = detectOccasion(prompt, current.occasion);
  const meta = OCCASIONS.find((o) => o.id === occasion);
  const theme = detectTheme(prompt, meta?.defaultTheme ?? current.theme);
  const eventDate = detectDate(prompt, current.eventDate);
  const guests = detectGuests(prompt, meta?.defaultGuests ?? current.guests);
  const scaledDefaultBudget = meta
    ? Math.max(85, Math.round((meta.defaultBudget * (guests / meta.defaultGuests)) / 5) * 5)
    : current.budget;
  const budget = detectBudget(prompt, scaledDefaultBudget);
  const dietary = detectDietary(prompt, []);
  if ((occasion === 'kids-birthday' || theme === 'superhero') && !dietary.includes('non-alcoholic')) {
    dietary.push('non-alcoholic');
  }
  const perGuestBudget = budget / Math.max(1, guests);
  const tier = detectTier(
    prompt,
    occasion === 'kids-birthday' || occasion === 'corporate' || occasion === 'wedding'
      ? 'balanced'
      : perGuestBudget >= 22
        ? 'elevated'
        : perGuestBudget <= 13
          ? 'value'
          : 'balanced'
  );

  // Extract residual special notes cleanly
  const specialHints: string[] = [];
  if (/compostable|eco|biodegradable/.test(prompt.toLowerCase())) specialHints.push('compostable tableware');
  if (/kid|child|superhero/.test(prompt.toLowerCase())) specialHints.push('kid-friendly options');
  if (/extra ice/.test(prompt.toLowerCase())) specialHints.push('extra ice');
  if (/lighting|lights/.test(prompt.toLowerCase())) specialHints.push('ambient lighting');
  if (/candle/.test(prompt.toLowerCase())) specialHints.push('taper candles');
  if (/weather|tent|canopy|umbrella|shade|rain/.test(prompt.toLowerCase())) specialHints.push('weather protection');
  if (/outdoor seating|chair|bench/.test(prompt.toLowerCase())) specialHints.push('outdoor seating');
  if (/ice\s*cream[e]?|gelato|sorbet/.test(prompt.toLowerCase())) specialHints.push('ice cream');
  if (/wine|champagne|prosecco/.test(prompt.toLowerCase()) && !dietary.includes('non-alcoholic')) {
    specialHints.push('wine');
  }

  const config: PlanConfig = {
    ...current,
    title: deriveTitle(occasion, theme, guests),
    occasion,
    theme,
    eventDate,
    guests,
    budget,
    tier,
    dietary,
    specialRequests: specialHints.join(', '),
    prompt,
  };

  const items = generatePlanFromConfig(config);
  const subtotal = calculatePlanSubtotal(items);
  const diff = budget - subtotal;
  const themeLabel = THEMES.find((t) => t.id === theme)?.label ?? theme;
  const dietLabel = dietary.length > 0 ? ` · ${dietary.join(', ')}` : '';
  const summary =
    diff >= 0
      ? `Built a ${items.length}-item ${themeLabel} CymbalMart list for ${guests} guests (${eventDate})${dietLabel}. Subtotal is $${subtotal.toFixed(2)} ($${diff.toFixed(2)} under your $${budget} budget).`
      : `Built a streamlined ${items.length}-item essentials list for ${guests} guests (${eventDate})${dietLabel}. Subtotal is $${subtotal.toFixed(2)} ($${Math.abs(diff).toFixed(2)} above your $${budget} cap).`;

  const changes = [
    `Event: ${meta?.label ?? occasion} (${themeLabel})`,
    `Date: ${eventDate}`,
    `Scaled for ${guests} guests · $${(subtotal / guests).toFixed(2)}/guest`,
    dietary.length > 0 ? `Constraints: ${dietary.join(', ')}` : 'All dietary categories enabled',
    specialHints.length > 0 ? `Special requests applied: ${specialHints.join(', ')}` : `Tier: ${tier}`,
  ];

  return { config, items, summary, changes };
}

export function buildPlanFromStructuredBrief(brief: PlanConfig): PlanGenerationResult {
  const meta = OCCASIONS.find((o) => o.id === brief.occasion);
  const themeMeta = THEMES.find((t) => t.id === brief.theme);
  const config: PlanConfig = {
    ...brief,
    title: deriveTitle(brief.occasion, brief.theme, brief.guests),
  };
  const items = generatePlanFromConfig(config);
  const subtotal = calculatePlanSubtotal(items);
  const diff = config.budget - subtotal;

  const summary =
    diff >= 0
      ? `Created your ${items.length}-item ${themeMeta?.label ?? ''} ${meta?.shortLabel ?? ''} list for ${config.guests} guests${config.eventDate ? ` (${config.eventDate})` : ''}. Subtotal is $${subtotal.toFixed(2)} ($${diff.toFixed(2)} under your $${config.budget} budget).`
      : `Created a trimmed ${items.length}-item list for ${config.guests} guests${config.eventDate ? ` (${config.eventDate})` : ''}. Subtotal is $${subtotal.toFixed(2)} ($${Math.abs(diff).toFixed(2)} over your $${config.budget} budget — review swaps in Step 2).`;

  const changes = [
    `Party type: ${meta?.label ?? config.occasion}`,
    `Theme: ${themeMeta?.label ?? config.theme}`,
    `Date: ${config.eventDate || 'TBD'}`,
    `Guests: ${config.guests} · Budget target: $${config.budget}`,
    config.dietary.length > 0
      ? `Dietary: ${config.dietary.join(', ')}`
      : 'No dietary exclusions',
  ];
  if (config.specialRequests.trim()) {
    changes.push(`Special requests: ${config.specialRequests.trim()}`);
  }

  return { config, items, summary, changes };
}

export function applyFollowUpCommand(
  input: string,
  config: PlanConfig,
  items: PlanItem[]
): PlanGenerationResult {
  const lower = input.toLowerCase().trim();
  const changes: string[] = [];
  let nextConfig = { ...config };
  let nextItems = items.map((i) => ({ ...i }));

  // Relative guest adjustment
  const relAddMatch = lower.match(/(?:add|plus|\+)\s*(\d{1,2})\s*(?:more\s*)?(?:guests?|people|friends?)?/);
  const relSubMatch = lower.match(/(?:remove|drop|minus|-|cut)\s*(\d{1,2})\s*(?:guests?|people|friends?)/);
  if (relAddMatch && /(guests?|people|friends?|more)/.test(lower)) {
    const delta = parseInt(relAddMatch[1], 10);
    nextConfig.guests = Math.min(120, nextConfig.guests + delta);
    nextConfig.title = deriveTitle(nextConfig.occasion, nextConfig.theme, nextConfig.guests);
    changes.push(`Scaled guest count from ${config.guests} to ${nextConfig.guests}`);
  } else if (relSubMatch) {
    const delta = parseInt(relSubMatch[1], 10);
    nextConfig.guests = Math.max(2, nextConfig.guests - delta);
    nextConfig.title = deriveTitle(nextConfig.occasion, nextConfig.theme, nextConfig.guests);
    changes.push(`Scaled guest count from ${config.guests} to ${nextConfig.guests}`);
  } else {
    const newGuests = detectGuests(lower, nextConfig.guests);
    if (newGuests !== nextConfig.guests) {
      changes.push(`Updated guest count from ${nextConfig.guests} to ${newGuests}`);
      nextConfig.guests = newGuests;
      nextConfig.title = deriveTitle(nextConfig.occasion, nextConfig.theme, newGuests);
    }
  }

  if (nextConfig.guests !== config.guests) {
    nextItems = nextItems.map((entry) => {
      const item = CATALOG_BY_ID[entry.itemId];
      if (!item) return entry;
      const qty = calculateQuantity(item, nextConfig.guests);
      return {
        ...entry,
        quantity: qty,
        reason: buildReason(item, qty, nextConfig.guests),
      };
    });
  }

  // Budget updates
  const newBudget = detectBudget(lower, nextConfig.budget);
  if (newBudget !== nextConfig.budget) {
    changes.push(`Set budget cap to $${newBudget} (was $${nextConfig.budget})`);
    nextConfig.budget = newBudget;
  }

  // Dietary updates
  const updatedDietary = detectDietary(lower, nextConfig.dietary);
  if (updatedDietary.join(',') !== nextConfig.dietary.join(',')) {
    nextConfig.dietary = updatedDietary;
    const removed: string[] = [];
    nextItems = nextItems.filter((entry) => {
      if (entry.custom) return true;
      const item = CATALOG_BY_ID[entry.itemId];
      if (!item) return false;
      const ok = isItemCompatible(item, updatedDietary);
      if (!ok) removed.push(item.name);
      return ok;
    });
    if (removed.length > 0) {
      changes.push(`Removed incompatible items: ${removed.join(', ')}`);
      if (
        updatedDietary.includes('non-alcoholic') &&
        !nextItems.some((i) => i.itemId === 'dr-mocktail-botanical')
      ) {
        const mocktail = CATALOG_BY_ID['dr-mocktail-botanical'];
        if (mocktail) {
          const qty = calculateQuantity(mocktail, nextConfig.guests);
          nextItems.push({
            itemId: mocktail.id,
            quantity: qty,
            checked: false,
            reason: buildReason(mocktail, qty, nextConfig.guests),
          });
          changes.push(`Added ${mocktail.name} as a zero-proof substitute`);
        }
      }
    } else {
      changes.push(`Applied dietary constraint: ${updatedDietary.join(', ')}`);
    }
  }

  // Keep eco/compostable only
  if (/(compostable|eco only|no plastic|eco[- ]friendly)/.test(lower)) {
    const swapped: string[] = [];
    nextItems = nextItems.map((entry) => {
      const item = CATALOG_BY_ID[entry.itemId];
      if (!item || item.category !== 'Tableware' || item.ecoFriendly) return entry;
      const ecoAlt = getAlternatives(item).find((a) => a.ecoFriendly);
      if (!ecoAlt) return entry;
      swapped.push(`${item.name} → ${ecoAlt.name}`);
      const qty = calculateQuantity(ecoAlt, nextConfig.guests);
      return {
        itemId: ecoAlt.id,
        quantity: qty,
        checked: entry.checked,
        reason: 'Swapped to compostable/eco option.',
      };
    });
    if (swapped.length > 0) {
      changes.push(...swapped);
    } else {
      changes.push('All tableware items in your list are already compostable or reusable.');
    }
  }

  // Remove named item / optional decor
  if (/(trim optional|optional decor|remove decor)/.test(lower)) {
    const removed: string[] = [];
    nextItems = nextItems.filter((entry) => {
      if (entry.custom) return true;
      const item = CATALOG_BY_ID[entry.itemId];
      if (!item) return false;
      if (item.category === 'Decor & Lighting' && !item.essential) {
        removed.push(item.name);
        return false;
      }
      return true;
    });
    if (removed.length > 0) {
      changes.push(`Trimmed optional decor: ${removed.join(', ')}`);
    }
  } else {
    const removeMatch = lower.match(/(?:remove|drop|delete|skip|no)\s+([a-z\s-]+)/);
    if (removeMatch && !/(no nuts|no alcohol|no plastic)/.test(lower)) {
      const keyword = removeMatch[1].trim().split(' ')[0];
      if (keyword.length >= 3 && !['more', 'the', 'any', 'guest', 'guests'].includes(keyword)) {
        const beforeCount = nextItems.length;
        const droppedNames: string[] = [];
        nextItems = nextItems.filter((entry) => {
          const resolved = resolvePlanItem(entry);
          if (!resolved) return false;
          const swapGroup = resolved.catalogItem?.swapGroup ?? '';
          const hit =
            resolved.name.toLowerCase().includes(keyword) ||
            swapGroup.toLowerCase().includes(keyword) ||
            resolved.category.toLowerCase().includes(keyword);
          if (hit) droppedNames.push(resolved.name);
          return !hit;
        });
        if (nextItems.length < beforeCount) {
          changes.push(`Removed ${droppedNames.join(', ')}`);
        }
      }
    }
  }

  // Add named item
  const addMatch = lower.match(/(?:add|include|throw in|plus)\s+([a-z\s-]+)/);
  if (addMatch && !relAddMatch) {
    const phrase = addMatch[1].trim();
    const keywords = phrase
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['some', 'the', 'more', 'few', 'extra'].includes(w));
    const match = CATALOG.find((item) => {
      if (nextItems.some((e) => e.itemId === item.id)) return false;
      if (!isItemCompatible(item, nextConfig.dietary)) return false;
      const haystack = `${item.name} ${item.swapGroup} ${item.category} ${item.description}`.toLowerCase();
      return keywords.some((kw) => haystack.includes(kw));
    });
    if (match) {
      const qty = calculateQuantity(match, nextConfig.guests);
      nextItems.push({
        itemId: match.id,
        quantity: qty,
        checked: false,
        addedByUser: true,
        reason: `Added on request — ${buildReason(match, qty, nextConfig.guests)}`,
      });
      changes.push(`Added ${match.name} (${qty} × $${match.price.toFixed(2)})`);
    }
  }

  // Tier/optimization requests
  if (/(cheaper|optimize|save|cut cost|under budget|trim|essentials|align)/.test(lower)) {
    nextConfig.tier = 'value';
    const opt = optimizePlanToBudget(nextItems, nextConfig.budget, nextConfig.guests, nextConfig.dietary);
    nextItems = opt.items;
    if (opt.changes.length > 0) {
      changes.push(...opt.changes);
    } else if (calculatePlanSubtotal(nextItems) <= nextConfig.budget) {
      changes.push('Your list already aligns with your target budget using value picks.');
    }
  } else if (/(upgrade|fancy|elevate|nicer|premium|luxe)/.test(lower)) {
    nextConfig.tier = 'elevated';
    const up = upgradePlanTier(nextItems, nextConfig.guests, nextConfig.dietary);
    nextItems = up.items;
    changes.push(...up.changes);
  }

  const subtotal = calculatePlanSubtotal(nextItems);
  const diff = nextConfig.budget - subtotal;
  const summary =
    changes.length > 0
      ? `Updated your CymbalMart list (${nextItems.length} items, $${subtotal.toFixed(2)} subtotal — ${
          diff >= 0 ? `$${diff.toFixed(2)} under` : `$${Math.abs(diff).toFixed(2)} over`
        } your $${nextConfig.budget} budget).`
      : `Kept your ${nextItems.length}-item list intact ($${subtotal.toFixed(2)} subtotal). Try "add 4 guests", "lower budget to $160", "make it non-alcoholic", "trim optional decor", or "add candles".`;

  return {
    config: nextConfig,
    items: nextItems,
    summary,
    changes,
  };
}
