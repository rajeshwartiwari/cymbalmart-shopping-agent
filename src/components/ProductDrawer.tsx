import { X, Minus, Plus, Check } from 'lucide-react';
import { CATALOG_BY_ID, DIETARY_LABELS, getAlternatives } from '../data/catalog';
import type { CatalogItem } from '../types';
import { ItemArt } from './ItemArt';

interface ProductDrawerProps {
  item: CatalogItem | null;
  quantityInPlan: number;
  onClose: () => void;
  onAdd: (item: CatalogItem) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onSelectProduct: (item: CatalogItem) => void;
}

export function ProductDrawer({
  item,
  quantityInPlan,
  onClose,
  onAdd,
  onUpdateQty,
  onSelectProduct,
}: ProductDrawerProps) {
  if (!item) return null;

  const alternatives = getAlternatives(item);
  const pairings = item.pairsWith
    .map((id) => CATALOG_BY_ID[id])
    .filter((x): x is CatalogItem => Boolean(x));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      <div
        className="fixed inset-0 bg-[#16181A]/35 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white h-full border-l border-[#E4E4DF] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E4DF] flex items-center justify-between gap-4">
          <p className="text-[12px] font-medium text-[#6C727A]">
            <span className="font-mono">{item.sku}</span> · {item.aisle}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4B5056] hover:bg-[#EFEFEB] hover:text-[#16181A] cursor-pointer"
            aria-label="Close details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E4E4DF]">
            <ItemArt variant={item.art} tone={item.tone} />
          </div>

          <div className="space-y-2">
            <p className="text-[12px] text-[#6C727A]">
              {item.brand} · <span className="capitalize">{item.tier} tier</span>
            </p>
            <h2 className="font-display text-[26px] font-semibold leading-tight text-[#16181A]">
              {item.name}
            </h2>
            <p className="font-mono tabular-nums text-[20px] font-medium text-[#16181A] pt-1">
              ${item.price.toFixed(2)}{' '}
              <span className="font-sans text-[13px] font-normal text-[#6C727A]">
                / {item.unitLabel}
              </span>
            </p>
            <p className="text-[14px] leading-relaxed text-[#4B5056] pt-1">
              {item.description}
            </p>
          </div>

          <div className="space-y-2 pt-4 border-t border-[#E4E4DF]">
            <h3 className="text-[13px] font-semibold text-[#16181A]">Specifications</h3>
            <ul className="space-y-1.5 text-[13px] text-[#4B5056]">
              {item.details.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#1D4D42] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#F7F7F5] border border-[#E4E4DF] rounded-lg p-4 space-y-1">
            <p className="text-[12px] font-semibold text-[#16181A]">Host sizing tip</p>
            <p className="text-[13px] text-[#4B5056]">{item.servingTip}</p>
            <p className="text-[12px] text-[#6C727A] pt-1">
              Serves ~{item.guestsPerPack} guests per pack ·{' '}
              {item.dietary.map((d) => DIETARY_LABELS[d]).join(' · ')}
            </p>
          </div>

          {alternatives.length > 0 && (
            <div className="space-y-2.5 pt-4 border-t border-[#E4E4DF]">
              <h3 className="text-[13px] font-semibold text-[#16181A]">Compare alternatives</h3>
              <div className="space-y-2">
                {alternatives.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => onSelectProduct(alt)}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg border border-[#E4E4DF] hover:border-[#1D4D42] text-left transition-colors cursor-pointer"
                  >
                    <div className="w-14 h-11 rounded overflow-hidden shrink-0 border border-[#E4E4DF]">
                      <ItemArt variant={alt.art} tone={alt.tone} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#16181A] truncate">{alt.name}</p>
                      <p className="text-[12px] text-[#6C727A] capitalize">{alt.tier} · {alt.unitLabel}</p>
                    </div>
                    <span className="font-mono tabular-nums text-[13px] font-medium text-[#16181A]">
                      ${alt.price.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {pairings.length > 0 && (
            <div className="space-y-2.5 pt-4 border-t border-[#E4E4DF]">
              <h3 className="text-[13px] font-semibold text-[#16181A]">Pairs well with</h3>
              <div className="space-y-2">
                {pairings.map((pair) => (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => onSelectProduct(pair)}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg border border-[#E4E4DF] hover:border-[#1D4D42] text-left transition-colors cursor-pointer"
                  >
                    <div className="w-14 h-11 rounded overflow-hidden shrink-0 border border-[#E4E4DF]">
                      <ItemArt variant={pair.art} tone={pair.tone} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#16181A] truncate">{pair.name}</p>
                      <p className="text-[12px] text-[#6C727A]">{pair.category}</p>
                    </div>
                    <span className="font-mono tabular-nums text-[13px] font-medium text-[#16181A]">
                      ${pair.price.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E4E4DF] bg-[#FAFAF8] flex items-center justify-between gap-4">
          {quantityInPlan > 0 ? (
            <div className="flex items-center justify-between w-full gap-4">
              <div className="inline-flex items-center rounded-lg border border-[#1D4D42] bg-[#E9F0EE] h-11">
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.id, -1)}
                  className="px-3.5 h-full text-[#1D4D42] hover:bg-[#1D4D42]/10 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-mono tabular-nums text-[15px] font-medium text-[#1D4D42]">
                  {quantityInPlan}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.id, 1)}
                  className="px-3.5 h-full text-[#1D4D42] hover:bg-[#1D4D42]/10 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <span className="font-mono tabular-nums text-[16px] font-medium text-[#16181A]">
                ${(item.price * quantityInPlan).toFixed(2)} in list
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAdd(item)}
              className="w-full h-11 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Add to Plan · ${item.price.toFixed(2)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
