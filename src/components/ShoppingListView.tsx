import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer, Minus, Plus, Trash2 } from 'lucide-react';
import { CATALOG_BY_ID } from '../data/catalog';
import { calculatePlanTotal } from '../agent/plannerEngine';
import type { CatalogItem, PlanConfig, PlanItem } from '../types';

interface ShoppingListViewProps {
  config: PlanConfig;
  items: PlanItem[];
  onToggleCheck: (itemId: string) => void;
  onCheckAll: (checked: boolean) => void;
  onUpdateQty: (itemId: string, delta: number) => void;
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
  onRemoveItem,
  onToggleTax,
  onNotify,
  onOpenCatalog,
}: ShoppingListViewProps) {
  const [copied, setCopied] = useState(false);

  const enriched = useMemo(
    () =>
      items
        .map((entry) => ({ entry, item: CATALOG_BY_ID[entry.itemId] }))
        .filter((x): x is { entry: PlanItem; item: CatalogItem } => Boolean(x.item)),
    [items]
  );

  const aisles = useMemo(() => {
    const map = new Map<string, Array<{ entry: PlanItem; item: CatalogItem }>>();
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
  const { subtotal, tax, total } = calculatePlanTotal(items, config);

  const buildPlainText = () => {
    const lines: string[] = [
      `${config.title}`,
      `Guests: ${config.guests} | Budget: $${config.budget}`,
      '----------------------------------------',
    ];
    for (const [aisle, list] of aisles) {
      lines.push(`\n${aisle}`);
      for (const { entry, item } of list) {
        const mark = entry.checked ? '[x]' : '[ ]';
        lines.push(`${mark} ${entry.quantity}x ${item.name} (${item.unitLabel}) — $${(item.price * entry.quantity).toFixed(2)}`);
      }
    }
    lines.push('\n----------------------------------------');
    lines.push(`Subtotal: $${subtotal.toFixed(2)}`);
    if (config.includeTax) {
      lines.push(`Est. Tax (${config.taxRate}%): $${tax.toFixed(2)}`);
      lines.push(`Est. Total: $${total.toFixed(2)}`);
    }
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
      ['Checked', 'Aisle', 'Item', 'Brand', 'Pack Size', 'Quantity', 'Unit Price', 'Line Total'],
      ...enriched.map(({ entry, item }) => [
        entry.checked ? 'Yes' : 'No',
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
    onNotify('Downloaded shopping list CSV.');
  };

  return (
    <div className="space-y-8 print-container">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E4DF] pb-6">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-[#6C727A]">Store manifest grouped by aisle</p>
          <h1 className="font-display text-[32px] font-semibold tracking-[-0.02em] text-[#16181A]">
            Shopping List
          </h1>
          <p className="text-[14px] text-[#4B5056]">
            {config.title} · {totalCount} unique items · ${subtotal.toFixed(2)} subtotal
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

      {/* Progress & Totals Strip */}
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
        </div>

        <div className="space-y-1">
          <p className="text-[12px] text-[#6C727A]">Subtotal</p>
          <p className="font-mono tabular-nums text-[20px] font-medium text-[#16181A]">
            ${subtotal.toFixed(2)}
          </p>
          <p className="text-[12px] text-[#6C727A]">
            Budget cap ${config.budget}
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
            ${(config.includeTax ? total : subtotal).toFixed(2)}
          </p>
          <p className="text-[12px] text-[#6C727A]">
            {config.includeTax ? `Includes $${tax.toFixed(2)} tax` : 'Tax excluded'}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-[12px] text-[#6C727A]">Cost per guest</p>
          <p className="font-mono tabular-nums text-[20px] font-medium text-[#16181A]">
            ${((config.includeTax ? total : subtotal) / Math.max(1, config.guests)).toFixed(2)}
          </p>
          <p className="text-[12px] text-[#6C727A]">{config.guests} guests planned</p>
        </div>
      </div>

      {enriched.length === 0 ? (
        <div className="bg-white border border-[#E4E4DF] rounded-xl p-12 text-center space-y-3">
          <p className="font-display text-[20px] text-[#16181A]">Nothing on your list yet</p>
          <p className="text-[14px] text-[#4B5056]">
            Build a plan with the Shopping Agent or add items from the catalog.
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
        <div className="space-y-4">
          <div className="flex items-center justify-end gap-3 text-[12px] no-print">
            <button
              type="button"
              onClick={() => onCheckAll(true)}
              className="text-[#4B5056] hover:text-[#1D4D42] cursor-pointer"
            >
              Check all
            </button>
            <span className="text-[#D1D1C9]" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={() => onCheckAll(false)}
              className="text-[#4B5056] hover:text-[#1D4D42] cursor-pointer"
            >
              Uncheck all
            </button>
          </div>

          <div className="bg-white border border-[#E4E4DF] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E4E4DF] text-[12px] font-medium text-[#6C727A]">
                  <th className="py-3 pl-5 pr-2 w-10">Done</th>
                  <th className="py-3 px-3">Item & pack size</th>
                  <th className="py-3 px-3">Aisle</th>
                  <th className="py-3 px-3 text-center">Qty</th>
                  <th className="py-3 px-3 text-right">Unit</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 pl-2 pr-5 text-right no-print w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DF]">
                {aisles.flatMap(([aisle, list]) =>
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
                          {item.brand} · {item.unitLabel}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-[13px] text-[#4B5056]">{aisle}</td>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center justify-center rounded-md border border-[#D1D1C9] bg-[#F7F7F5] h-7 mx-auto no-print">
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
                        <span className="hidden print:inline font-mono tabular-nums">
                          {entry.quantity}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[13px] text-[#4B5056]">
                        ${item.price.toFixed(2)}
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
        </div>
      )}
    </div>
  );
}
