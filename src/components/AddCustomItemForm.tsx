import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import type { Category, CustomItemData } from '../types';

interface AddCustomItemFormProps {
  onAddCustom: (data: CustomItemData, quantity: number) => void;
  defaultOpen?: boolean;
}

const AISLE_BY_CATEGORY: Record<Category, string> = {
  Tableware: 'Aisle 2 · Tableware',
  'Food & Snacks': 'Aisle 4 · Deli & Pantry',
  'Drinks & Ice': 'Aisle 6 · Beverages',
  'Decor & Lighting': 'Aisle 8 · Decor & Lights',
  'Favors & Activities': 'Aisle 8 · Party & Games',
};

export function AddCustomItemForm({ onAddCustom, defaultOpen = false }: AddCustomItemFormProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [category, setCategory] = useState<Category>('Food & Snacks');
  const [unitLabel, setUnitLabel] = useState('Custom item');
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-9 px-3.5 rounded-lg border border-[#D1D1C9] bg-white hover:border-[#1D4D42] hover:bg-[#E9F0EE] text-[13px] font-medium text-[#16181A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
      >
        <Plus className="w-4 h-4 text-[#1D4D42]" />
        <span>Add Custom Item</span>
      </button>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    const parsedPrice = parseFloat(price);
    const parsedQty = Math.max(1, parseInt(quantity, 10) || 1);

    if (!cleanedName) {
      setError('Enter an item name.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError('Enter a valid price (0 or greater).');
      return;
    }

    onAddCustom(
      {
        name: cleanedName,
        price: Math.round(parsedPrice * 100) / 100,
        category,
        aisle: AISLE_BY_CATEGORY[category],
        unitLabel: unitLabel.trim() || 'Custom item',
      },
      parsedQty
    );

    setName('');
    setPrice('');
    setQuantity('1');
    setUnitLabel('Custom item');
    setError(null);
    setOpen(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#D1D1C9] rounded-xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-[#16181A]">Add custom item to list</p>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="p-1 text-[#6C727A] hover:text-[#16181A] cursor-pointer"
          aria-label="Cancel custom item"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Item name (e.g. Custom bakery cake)"
          aria-label="Custom item name"
          className="sm:col-span-4 h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
          aria-label="Custom item category"
          className="sm:col-span-3 h-10 px-2.5 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="number"
          step="0.01"
          min="0"
          value={price}
          onChange={(e) => {
            setPrice(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Price ($)"
          aria-label="Custom item unit price"
          className="sm:col-span-2 h-10 px-3 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] font-mono tabular-nums text-[13px] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
        />
        <input
          type="number"
          min="1"
          max="99"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          aria-label="Custom item quantity"
          className="sm:col-span-1 h-10 px-2.5 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] font-mono tabular-nums text-[13px] text-center focus:bg-white focus:border-[#1D4D42] focus:outline-none"
        />
        <button
          type="submit"
          className="sm:col-span-2 h-10 px-4 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[13px] font-semibold whitespace-nowrap cursor-pointer"
        >
          Add Item
        </button>
      </div>

      {error && <p className="text-[12px] text-[#A61B1B] font-medium">{error}</p>}
    </form>
  );
}
