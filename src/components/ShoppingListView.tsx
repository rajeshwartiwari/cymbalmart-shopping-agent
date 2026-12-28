import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer, Minus, Plus, Trash2, AlertCircle } from 'lucide-react';
import { calculatePlanTotal, resolvePlanItem, type ResolvedPlanItem } from '../agent/plannerEngine';
import type { CustomItemData, PlanConfig, PlanItem } from '../types';
import { AddCustomItemForm } from './AddCustomItemForm';

interface ShoppingListViewProps {
  config: PlanConfig;
  items: PlanItem[];
  onToggleCheck: (itemId: string) => void;
  onCheckAll: (checked: boolean) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onSetQty: (itemId: string, quantity: number) => void;
  onUpdateBudget: (budget: number) => void;
  onUpdateCustomPrice: (itemId: string, price: number) => void;
  onAddCustomItem: (data: CustomItemData, quantity: number) => void;
  onRemoveItem: (itemId: string) => void;
  onToggleTax: () => void;
  onNotify: (msg: string) => void;
  onOpenCatalog: () => void;
}

export function ShoppingListView({
  config,
  items,
  onToggleCheck,
  onCheckAll,
  onUpdateQty,
  onSetQty,
  onUpdateBudget,
  onUpdateCustomPrice,
  onAddCustomItem,
  onRemoveItem,
  onToggleTax,
  onNotify,
  onOpenCatalog,
}: ShoppingListViewProps) {
  const [copied, setCopied] = useState(false);

  const enriched = useMemo(
    () =>
      items
        .map((entry) => {
          const item = resolvePlanItem(entry);
          return item ? { entry, item } : null;
        })
        .filter((x): x is { entry: PlanItem; item: ResolvedPlanItem } => Boolean(x)),
    [items]
  );

  const aisles = useMemo(() => {
    const map = new Map<string, Array<{ entry: PlanItem; item: ResolvedPlanItem }>>();
    for (const pair of enriched) {
      const list = map.get(pair.item.aisle) ?? [];
      list.push(pair);
      map.set(pair.item.aisle, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [enriched]);

  const checkedCount = enriched.filter((x) => x.entry.checked).length;
  const totalCount = enriched.length;
  const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  const purchasedSubtotal = enriched
    .filter((x) => x.entry.checked)
    .reduce((sum, x) => sum + x.item.price * x.entry.quantity, 0);

  const { subtotal, tax, total } = calculatePlanTotal(items, config);
  const effectiveTotal = config.includeTax ? total : subtotal;
  const remainingBudget = config.budget - effectiveTotal;
  const isOver = remainingBudget < -0.01;
  const remainingToBuy = Math.max(0, subtotal - purchasedSubtotal);

  const buildPlainText = () => {
    const lines: string[] = [
      `CymbalMart — ${config.title}`,
      `Guests: ${config.guests} | Budget: $${config.budget}`,
      '----------------------------------------',
    ];
    for (const [aisle, list] of aisles) {
      lines.push(`\n${aisle}`);
      for (const { entry, item } of list) {
        const mark = entry.checked ? '[x]' : '[ ]';
        lines.push(
          `${mark} ${entry.quantity}x ${item.name} (${item.unitLabel}) — $${(item.price * entry.quantity).toFixed(2)}`
        );
      }
    }
    lines.push('\n----------------------------------------');
    lines.push(`Subtotal: $${subtotal.toFixed(2)}`);
    if (config.includeTax) {
      lines.push(`Est. Tax (${config.taxRate}%): $${tax.toFixed(2)}`);
      lines.push(`Est. Total: $${total.toFixed(2)}`);
    }
    lines.push(
      remainingBudget >= 0
        ? `Under budget by $${remainingBudget.toFixed(2)}`
        : `Over budget by $${Math.abs(remainingBudget).toFixed(2)}`
    );
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainText());
      setCopied(true);
      onNotify('Shopping list copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not access clipboard. Use CSV export instead.');
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Checked', 'SKU', 'Aisle', 'Item', 'Brand', 'Pack Size', 'Quantity', 'Unit Price', 'Line Total'],
      ...enriched.map(({ entry, item }) => [
        entry.checked ? 'Yes' : 'No',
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
    onNotify('Downloaded CymbalMart CSV.');
  };

  return (
    <div className="space-y-8 print-container">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E4DF] pb-6">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-[#6C727A]">Store manifest grouped by aisle</p>
          <h1 className="font-display text-[32px] font-semibold tracking-[-0.02em] text-[#16181A]">
            Shopping List & Checklist
          </h1>
          <p className="text-[14px] text-[#4B5056]">
            {config.title} · Edit quantities, custom prices, or budget cap to recalculate totals live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleCopy}
            className="h-9 px-3.5 rounded-lg border border-[#D1D1C9] bg-white hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#1D4D42]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-lg border border-[#D1D1C9] bg-white hover:border-[#1D4D42] text-[13px] font-medium text-[#16181A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Sheet</span>
          </button>
        </div>
      </div>

      {/* Live Recalculating Totals & Budget Strip */}
      <div className="bg-white border border-[#E4E4DF] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="space-y-1.5">
          <p className="text-[12px] text-[#6C727A]">In-store progress</p>
          <p className="font-mono tabular-nums text-[20px] font-medium text-[#16181A]">
            {checkedCount} / {totalCount}
          </p>
          <div className="h-1.5 rounded-full bg-[#EFEFEB] overflow-hidden">
            <div
              className="h-full bg-[#1D4D42] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[12px] font-mono tabular-nums text-[#6C727A]">
            ${purchasedSubtotal.toFixed(2)} checked · ${remainingToBuy.toFixed(2)} left
          </p>
        </div>

        <div className="space-y-1">
          <label htmlFor="list-budget-cap" className="block text-[12px] text-[#6C727A]">
            Budget cap ($)
          </label>
          <input
            id="list-budget-cap"
            type="number"
            min={20}
            max={5000}
            step={5}
            value={config.budget}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v) && v >= 0) onUpdateBudget(v);
            }}
            className="w-32 h-9 px-2.5 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] font-mono tabular-nums text-[18px] font-medium text-[#16181A] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
          />
          <p
            className={`text-[12px] font-medium flex items-center gap-1 pt-0.5 ${
              isOver ? 'text-[#A61B1B]' : 'text-[#1D4D42]'
            }`}
          >
            {isOver ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>${Math.abs(remainingBudget).toFixed(2)} over budget</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>${remainingBudget.toFixed(2)} remaining</span>
              </>
            )}
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] text-[#6C727A]">Estimated total</p>
            <button
              type="button"
              onClick={onToggleTax}
              className="text-[11px] font-medium text-[#1D4D42] hover:underline no-print cursor-pointer"
            >
              {config.includeTax ? 'Remove tax' : `Add ${config.taxRate}% tax`}
            </button>
          </div>
          <p className="font-mono tabular-nums text-[20px] font-medium text-[#16181A]">
            ${effectiveTotal.toFixed(2)}
          </p>
          <p className="text-[12px] font-mono tabular-nums text-[#6C727A]">
            Subtotal ${subtotal.toFixed(2)}
            {config.includeTax ? ` · Tax $${tax.toFixed(2)}` : ''}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-[12px] text-[#6C727A]">Cost per guest</p>
          <p className="font-mono tabular-nums text-[20px] font-medium text-[#16181A]">
            ${(effectiveTotal / Math.max(1, config.guests)).toFixed(2)}
          </p>
          <p className="text-[12px] text-[#6C727A]">{config.guests} guests planned</p>
        </div>
      </div>

      {/* Add Custom Item Bar */}
      <div className="flex flex-col gap-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AddCustomItemForm onAddCustom={onAddCustomItem} />
          <div className="flex items-center gap-3 text-[12px]">
            <button
              type="button"
              onClick={onOpenCatalog}
              className="text-[#1D4D42] font-semibold hover:underline cursor-pointer"
            >
              + Add from Catalog
            </button>
            <span className="text-[#D1D1C9]" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={() => onCheckAll(true)}
              className="text-[#4B5056] hover:text-[#1D4D42] cursor-pointer"
            >
              Check all
            </button>
            <button
              type="button"
              onClick={() => onCheckAll(false)}
              className="text-[#4B5056] hover:text-[#1D4D42] cursor-pointer"
            >
              Uncheck all
            </button>
          </div>
        </div>
      </div>

      {enriched.length === 0 ? (
        <div className="bg-white border border-[#E4E4DF] rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-[20px] text-[#16181A]">Nothing on your list yet</p>
          <p className="text-[14px] text-[#4B5056]">
            Add a custom item above or browse the CymbalMart catalog.
          </p>
          <button
            type="button"
            onClick={onOpenCatalog}
            className="px-4 py-2 rounded-lg bg-[#1D4D42] text-white text-[13px] font-medium hover:bg-[#163C33] cursor-pointer"
          >
            Open Catalog
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E4DF] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#E4E4DF] text-[12px] font-medium text-[#6C727A]">
                <th className="py-3 pl-5 pr-2 w-10">Done</th>
                <th className="py-3 px-3">Item & pack size</th>
                <th className="py-3 px-3">Aisle</th>
                <th className="py-3 px-3 text-center">Qty</th>
                <th className="py-3 px-3 text-right">Unit price</th>
                <th className="py-3 px-3 text-right">Line total</th>
                <th className="py-3 pl-2 pr-5 text-right no-print w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4DF]">
              {aisles.flatMap(([, list]) =>
                list.map(({ entry, item }) => (
                  <tr
                    key={item.id}
                    className={`text-[14px] transition-colors ${
                      entry.checked ? 'bg-[#FAFAF8] text-[#6C727A]' : 'hover:bg-[#FAFAF8]'
                    }`}
                  >
                    <td className="py-3 pl-5 pr-2">
                      <input
                        type="checkbox"
                        checked={entry.checked}
                        onChange={() => onToggleCheck(item.id)}
                        aria-label={`Mark ${item.name} as purchased`}
                        className="w-4 h-4 accent-[#1D4D42] rounded cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <p className={`font-medium ${entry.checked ? 'line-through' : 'text-[#16181A]'}`}>
                        {item.name}
                      </p>
                      <p className="text-[12px] text-[#6C727A]">
                        <span className="font-mono">{item.sku}</span> · {item.brand} · {item.unitLabel}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-[13px] text-[#4B5056]">{item.aisle}</td>
                    <td className="py-3 px-3">
                      <div className="inline-flex items-center justify-center rounded-md border border-[#D1D1C9] bg-[#F7F7F5] h-8 mx-auto no-print">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          className="px-2 h-full text-[#4B5056] hover:text-[#16181A] cursor-pointer"
                          aria-label={`Decrease ${item.name}`}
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
                          className="w-10 text-center bg-transparent font-mono tabular-nums text-[12px] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          className="px-2 h-full text-[#4B5056] hover:text-[#16181A] cursor-pointer"
                          aria-label={`Increase ${item.name}`}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="hidden print:inline font-mono tabular-nums">
                        {entry.quantity}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[13px] text-[#4B5056]">
                      {item.isCustom ? (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.price}
                          aria-label={`Unit price of ${item.name}`}
                          onChange={(e) => {
                            const p = parseFloat(e.target.value);
                            if (!Number.isNaN(p) && p >= 0) {
                              onUpdateCustomPrice(item.id, Math.round(p * 100) / 100);
                            }
                          }}
                          className="w-20 h-7 px-2 text-right rounded bg-[#F7F7F5] border border-[#D1D1C9] font-mono tabular-nums text-[12px] text-[#16181A] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
                        />
                      ) : (
                        `$${item.price.toFixed(2)}`
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[14px] font-medium text-[#16181A]">
                      ${(item.price * entry.quantity).toFixed(2)}
                    </td>
                    <td className="py-3 pl-2 pr-5 text-right no-print">
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="p-1.5 text-[#6C727A] hover:text-[#A61B1B] cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
