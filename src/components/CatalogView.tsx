import { useMemo, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { CATALOG, CATEGORIES, DIETARY_LABELS } from '../data/catalog';
import type { Category, CatalogItem, DietaryFlag, PlanItem } from '../types';
import { ItemArt } from './ItemArt';

interface CatalogViewProps {
  planItems: PlanItem[];
  onAddItem: (item: CatalogItem) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onOpenProduct: (item: CatalogItem) => void;
}

const DIET_OPTIONS: DietaryFlag[] = [
  'vegan',
  'gluten-free',
  'nut-free',
  'non-alcoholic',
];

export function CatalogView({
  planItems,
  onAddItem,
  onUpdateQty,
  onOpenProduct,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'All'>('All');
  const [selectedDiet, setSelectedDiet] = useState<DietaryFlag[]>([]);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const qtyById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of planItems) {
      map[p.itemId] = p.quantity;
    }
    return map;
  }, [planItems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = CATALOG.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      for (const flag of selectedDiet) {
        if (!item.dietary.includes(flag)) return false;
      }
      if (q) {
        const hay = `${item.name} ${item.brand} ${item.category} ${item.description} ${item.aisle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [query, selectedCategory, selectedDiet, sortBy]);

  const toggleDiet = (flag: DietaryFlag) => {
    setSelectedDiet((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E4DF] pb-6">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-[#6C727A]">Built-in CymbalMart sample catalog</p>
          <h1 className="font-display text-[32px] font-semibold tracking-[-0.02em] text-[#16181A]">
            CymbalMart Party Supplies
          </h1>
          <p className="text-[14px] text-[#4B5056]">
            {filtered.length} of {CATALOG.length} items shown · Ready to add directly to your shopping list
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-[#6C727A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search plates, olives, lights..."
              className="w-full h-10 pl-9 pr-8 rounded-lg bg-white border border-[#D1D1C9] text-[14px] text-[#16181A] placeholder:text-[#6C727A] focus:border-[#1D4D42] focus:outline-none"
              aria-label="Search catalog"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6C727A] hover:text-[#16181A] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
            className="h-10 px-3 rounded-lg bg-white border border-[#D1D1C9] text-[14px] text-[#16181A] focus:border-[#1D4D42] focus:outline-none"
            aria-label="Sort products"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Interactive Filter Bars */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFEFEB] rounded-lg w-fit">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-white text-[#16181A] shadow-xs'
                  : 'text-[#4B5056] hover:text-[#16181A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-[#6C727A]">Dietary:</span>
          {DIET_OPTIONS.map((flag) => {
            const active = selectedDiet.includes(flag);
            return (
              <button
                key={flag}
                type="button"
                onClick={() => toggleDiet(flag)}
                className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#1D4D42] text-white'
                    : 'bg-white border border-[#E4E4DF] text-[#4B5056] hover:border-[#1D4D42]'
                }`}
              >
                {DIETARY_LABELS[flag]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Uniform 3-Column Product Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E4DF] rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-[20px] text-[#16181A]">No matching items</p>
          <p className="text-[14px] text-[#4B5056]">
            Try clearing a dietary filter or broadening your search term.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
              setSelectedDiet([]);
            }}
            className="px-4 py-2 rounded-lg bg-[#1D4D42] text-white text-[13px] font-medium hover:bg-[#163C33] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const inQty = qtyById[item.id] ?? 0;
            return (
              <article
                key={item.id}
                className="group bg-white border border-[#E4E4DF] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(item)}
                  className="aspect-[4/3] w-full overflow-hidden border-b border-[#E4E4DF] cursor-pointer block"
                  aria-label={`View details for ${item.name}`}
                >
                  <ItemArt variant={item.art} tone={item.tone} />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-[12px] text-[#6C727A]">
                      {item.category} · {item.brand}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(item)}
                      className="text-left text-[16px] font-semibold leading-snug text-[#16181A] hover:text-[#1D4D42] transition-colors cursor-pointer block"
                    >
                      {item.name}
                    </button>
                    <p className="text-[13px] text-[#4B5056] line-clamp-2">{item.description}</p>
                    <p className="text-[12px] text-[#6C727A] pt-1">
                      {item.unitLabel} · Serves ~{item.guestsPerPack}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E4E4DF]">
                    <span className="font-mono tabular-nums text-[16px] font-medium text-[#16181A]">
                      ${item.price.toFixed(2)}
                    </span>

                    {inQty > 0 ? (
                      <div className="inline-flex items-center rounded-lg border border-[#1D4D42] bg-[#E9F0EE] h-9">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          className="px-2.5 h-full text-[#1D4D42] hover:bg-[#1D4D42]/10 cursor-pointer"
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono tabular-nums text-[13px] font-medium text-[#1D4D42]">
                          {inQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          className="px-2.5 h-full text-[#1D4D42] hover:bg-[#1D4D42]/10 cursor-pointer"
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddItem(item)}
                        className="h-9 px-4 rounded-lg bg-[#16181A] hover:bg-[#1D4D42] text-white text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Add to Plan
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
