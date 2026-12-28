export type Category =
  | 'Tableware'
  | 'Food & Snacks'
  | 'Drinks & Ice'
  | 'Decor & Lighting'
  | 'Favors & Activities';

export type OccasionId =
  | 'cocktail'
  | 'brunch'
  | 'dinner'
  | 'birthday'
  | 'kids-birthday'
  | 'corporate'
  | 'wedding'
  | 'movie'
  | 'picnic';

export type ThemeId =
  | 'botanical'
  | 'minimal'
  | 'festive'
  | 'tropical'
  | 'superhero'
  | 'professional'
  | 'retro'
  | 'coastal'
  | 'hearth';

export type Tier = 'value' | 'balanced' | 'elevated';

export type DietaryFlag =
  | 'vegan'
  | 'vegetarian'
  | 'gluten-free'
  | 'nut-free'
  | 'non-alcoholic';

export type FulfillmentMethod = 'pickup' | 'delivery' | 'instore';

export type PlannerStage = 'define' | 'review' | 'checkout';

export type ArtVariant =
  | 'plates'
  | 'napkins'
  | 'cups'
  | 'cutlery'
  | 'platter'
  | 'cheese'
  | 'olives'
  | 'dip'
  | 'crackers'
  | 'pastries'
  | 'fruit'
  | 'popcorn'
  | 'sparkling'
  | 'mocktail'
  | 'citrus-mixer'
  | 'wine'
  | 'coffee'
  | 'ice'
  | 'lights'
  | 'candles'
  | 'runner'
  | 'flowers'
  | 'garland'
  | 'balloons'
  | 'cards'
  | 'favors'
  | 'coasters'
  | 'polaroid'
  | 'blanket'
  | 'towels'
  | 'menu-cards'
  | 'speakers'
  | 'canopy'
  | 'chairs'
  | 'cape';

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: Category;
  aisle: string;
  price: number;
  unitLabel: string;
  unitsPerPack: number;
  guestsPerPack: number;
  minPacks: number;
  scaling: 'per-guest' | 'per-group' | 'fixed';
  tier: Tier;
  essential: boolean;
  ecoFriendly?: boolean;
  kidFriendly?: boolean;
  themes?: ThemeId[];
  occasions: OccasionId[];
  dietary: DietaryFlag[];
  containsAlcohol?: boolean;
  containsNuts?: boolean;
  containsGluten?: boolean;
  containsDairy?: boolean;
  containsMeat?: boolean;
  art: ArtVariant;
  tone: 'spruce' | 'slate' | 'stone' | 'amber' | 'rose' | 'cobalt';
  description: string;
  details: string[];
  swapGroup: string;
  pairsWith: string[];
  servingTip: string;
}

export interface CustomItemData {
  name: string;
  price: number;
  category: Category;
  aisle: string;
  unitLabel: string;
}

export interface PlanItem {
  itemId: string;
  quantity: number;
  checked: boolean;
  reason: string;
  addedByUser?: boolean;
  custom?: CustomItemData;
}

export interface PlanConfig {
  title: string;
  occasion: OccasionId;
  theme: ThemeId;
  eventDate?: string;
  guests: number;
  budget: number;
  tier: Tier;
  dietary: DietaryFlag[];
  specialRequests: string;
  includeTax: boolean;
  taxRate: number;
  fulfillment: FulfillmentMethod;
  prompt: string;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  timestamp: string;
  changes?: string[];
}

export interface SavedPlan {
  id: string;
  savedAt: string;
  config: PlanConfig;
  items: PlanItem[];
  totalEstimate: number;
}

export interface OrderReceipt {
  orderNumber: string;
  createdAt: string;
  eventDate?: string;
  name: string;
  email: string;
  phone: string;
  fulfillment: FulfillmentMethod;
  deliverySlot: string;
  address: string;
  notes: string;
  subtotal: number;
  tax: number;
  fulfillmentFee: number;
  total: number;
  budget: number;
  itemCount: number;
  aisleCount: number;
}

export type NavTab = 'planner' | 'catalog' | 'list' | 'saved';
