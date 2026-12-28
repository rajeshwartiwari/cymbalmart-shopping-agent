import { X, Minus, Plus, Trash2, AlertCircle } from 'lucide-react';
import { calculatePlanTotal, resolvePlanItem, type ResolvedPlanItem } from '../agent/plannerEngine';
import type { PlanConfig, PlanItem } from '../types';
import { ItemArt } from './ItemArt';

interface BagDrawerProps {
  open: boolean;
  config: PlanConfig;
  items: PlanItem[];
  onClose: () => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onOptimizeBudget: () => void;
  onViewShoppingList: () => void;
  onProceedToCheckout: () => void;
}

export function BagDrawer({
  open,
  config,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOptimizeBudget,
  onViewShoppingList,
  onProceedToCheckout,
}: BagDrawerProps) {
  if (!open) return null;

  const enriched = items
    .map((entry) => {
      const item = resolvePlanItem(entry);
      return item ? { entry, item } : null;
    })
    .filter((x): x is { entry: PlanItem; item: ResolvedPlanItem } => Boolean(x));

  const { subtotal, tax, fulfillmentFee, total } = calculatePlanTotal(items, {
    ...config,
    includeTax: true,
  });
  const remaining = config.budget - subtotal;
  const isOver = remaining < -0.01;
  const totalPacks = enriched.reduce((sum, x) => sum + x.entry.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="CymbalMart Bag"
    >
      <div
        className="fixed inset-0 bg-[#16181A]/35 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white h-full border-l border-[#E4E4DF] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E4DF] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#16181A]">
              CymbalMart Bag ({totalPacks})
            </h2>
            <p className="text-[12px] text-[#6C727A] truncate max-w-[260px]">
              {config.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4B5056] hover:bg-[#EFEFEB] hover:text-[#16181A] cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E4E4DF]">
          {enriched.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="font-display text-[20px] text-[#16181A]">Your bag is empty</p>
              <p className="text-[13px] text-[#6C727A]">
                Define your event or add supplies from the CymbalMart catalog.
              </p>
            </div>
          ) : (
            enriched.map(({ entry, item }) => (
              <div key={item.id} className="p-4 flex gap-3.5 items-start">
                <div className="w-16 h-14 rounded-lg overflow-hidden shrink-0 border border-[#E4E4DF]">
                  <ItemArt
                    variant={item.catalogItem?.art ?? 'menu-cards'}
                    tone={item.catalogItem?.tone ?? 'spruce'}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[#16181A] leading-snug truncate">
                      {item.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="text-[#6C727A] hover:text-[#A61B1B] shrink-0 cursor-pointer"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[12px] text-[#6C727A]">
                    <span className="font-mono">{item.sku}</span> · {item.unitLabel}
                  </p>
                  <div className="flex items-center justify-between pt-1.5">
                    <div className="inline-flex items-center rounded-md border border-[#D1D1C9] bg-[#F7F7F5] h-7">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className="px-2 h-full text-[#4B5056] hover:text-[#16181A] cursor-pointer"
                        aria-label={`Decrease ${item.name}`}
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-mono tabular-nums text-[12px]">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className="px-2 h-full text-[#4B5056] hover:text-[#16181A] cursor-pointer"
                        aria-label={`Increase ${item.name}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-mono tabular-nums text-[14px] font-medium text-[#16181A]">
                      ${(item.price * entry.quantity).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E4E4DF] bg-[#FAFAF8] space-y-3">
          {isOver && (
            <div className="flex items-center justify-between gap-2 text-[12px] text-[#A61B1B] bg-[#FCECEC] px-3 py-2 rounded-lg">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                ${Math.abs(remaining).toFixed(2)} over budget
              </span>
              <button
                type="button"
                onClick={onOptimizeBudget}
                className="font-semibold underline whitespace-nowrap cursor-pointer"
              >
                Align
              </button>
            </div>
          )}

          <div className="space-y-1 text-[13px]">
            <div className="flex justify-between text-[#4B5056]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[#4B5056]">
              <span>Est. tax ({config.taxRate}%)</span>
              <span className="font-mono tabular-nums">${tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[#4B5056]">
              <span>Fulfillment</span>
              <span className="font-mono tabular-nums">
                {fulfillmentFee === 0 ? 'Free' : `$${fulfillmentFee.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between text-[15px] font-semibold text-[#16181A] pt-1 border-t border-[#E4E4DF]">
              <span>Total estimate</span>
              <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onViewShoppingList();
                onClose();
              }}
              className="h-11 rounded-lg border border-[#D1D1C9] bg-white hover:border-[#1D4D42] text-[13px] font-semibold text-[#16181A] cursor-pointer"
            >
              Checklist
            </button>
            <button
              type="button"
              disabled={enriched.length === 0}
              onClick={() => {
                onProceedToCheckout();
                onClose();
              }}
              className="h-11 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] disabled:opacity-45 text-white text-[13px] font-semibold cursor-pointer disabled:cursor-not-allowed"
            >
              Refine & Checkout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
