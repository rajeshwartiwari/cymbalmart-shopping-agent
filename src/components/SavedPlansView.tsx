import { useState } from 'react';
import { BookmarkPlus, Copy, Trash2, ArrowUpRight } from 'lucide-react';
import { DIETARY_LABELS, OCCASIONS } from '../data/catalog';
import type { SavedPlan } from '../types';

interface SavedPlansViewProps {
  currentTitle: string;
  currentGuests: number;
  currentSubtotal: number;
  savedPlans: SavedPlan[];
  onSaveCurrent: (customTitle: string) => void;
  onLoadPlan: (plan: SavedPlan) => void;
  onDuplicatePlan: (plan: SavedPlan) => void;
  onDeletePlan: (id: string) => void;
}

export function SavedPlansView({
  currentTitle,
  currentGuests,
  currentSubtotal,
  savedPlans,
  onSaveCurrent,
  onLoadPlan,
  onDuplicatePlan,
  onDeletePlan,
}: SavedPlansViewProps) {
  const [titleDraft, setTitleDraft] = useState(currentTitle);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCurrent(titleDraft.trim() || currentTitle);
    setTitleDraft('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E4DF] pb-6">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-[#6C727A]">Stored locally in your browser</p>
          <h1 className="font-display text-[32px] font-semibold tracking-[-0.02em] text-[#16181A]">
            Saved Plans
          </h1>
          <p className="text-[14px] text-[#4B5056]">
            Keep snapshots of upcoming gatherings to compare budgets or reuse favorite lists.
          </p>
        </div>
      </div>

      {/* Save Current Plan Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E4E4DF] rounded-xl p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex-1 min-w-0">
          <label htmlFor="save-plan-title" className="sr-only">
            Name for saved plan
          </label>
          <input
            id="save-plan-title"
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder={`Save "${currentTitle}" (${currentGuests} guests · $${currentSubtotal.toFixed(2)})`}
            className="w-full h-11 px-4 rounded-lg bg-[#F7F7F5] border border-[#D1D1C9] text-[14px] text-[#16181A] placeholder:text-[#6C727A] focus:bg-white focus:border-[#1D4D42] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="h-11 px-5 rounded-lg bg-[#1D4D42] hover:bg-[#163C33] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <BookmarkPlus className="w-4 h-4" />
          <span>Save Current Plan</span>
        </button>
      </form>

      {savedPlans.length === 0 ? (
        <div className="bg-white border border-[#E4E4DF] rounded-xl p-12 text-center space-y-2">
          <p className="font-display text-[20px] text-[#16181A]">No saved plans yet</p>
          <p className="text-[14px] text-[#4B5056]">
            Save your active shopping list above so you can revisit it anytime.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedPlans.map((plan) => {
            const occasion = OCCASIONS.find((o) => o.id === plan.config.occasion);
            const perGuest = plan.totalEstimate / Math.max(1, plan.config.guests);
            return (
              <article
                key={plan.id}
                className="bg-white border border-[#E4E4DF] rounded-xl p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12px] text-[#6C727A]">
                      {occasion?.shortLabel ?? plan.config.occasion} · Saved {plan.savedAt}
                    </p>
                  </div>
                  <h2 className="font-display text-[21px] font-semibold leading-snug text-[#16181A]">
                    {plan.config.title}
                  </h2>
                  <p className="text-[13px] text-[#4B5056] line-clamp-2">
                    {plan.config.prompt || `${plan.items.length} curated items tailored for ${plan.config.guests} guests.`}
                  </p>

                  <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E4E4DF] text-[12px]">
                    <div>
                      <p className="text-[#6C727A]">Guests</p>
                      <p className="font-mono tabular-nums text-[15px] font-medium text-[#16181A] mt-0.5">
                        {plan.config.guests}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6C727A]">Estimate</p>
                      <p className="font-mono tabular-nums text-[15px] font-medium text-[#16181A] mt-0.5">
                        ${plan.totalEstimate.toFixed(0)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6C727A]">Per guest</p>
                      <p className="font-mono tabular-nums text-[15px] font-medium text-[#16181A] mt-0.5">
                        ${perGuest.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  {plan.config.dietary.length > 0 && (
                    <p className="text-[12px] text-[#6C727A]">
                      {plan.config.dietary.map((d) => DIETARY_LABELS[d]).join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E4E4DF]">
                  <button
                    type="button"
                    onClick={() => onLoadPlan(plan)}
                    className="h-9 px-4 rounded-lg bg-[#16181A] hover:bg-[#1D4D42] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Load Plan</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicatePlan(plan)}
                      className="p-2 rounded-lg text-[#4B5056] hover:bg-[#EFEFEB] hover:text-[#16181A] transition-colors cursor-pointer"
                      aria-label={`Duplicate ${plan.config.title}`}
                      title="Duplicate plan"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlan(plan.id)}
                      className="p-2 rounded-lg text-[#4B5056] hover:bg-[#FCECEC] hover:text-[#A61B1B] transition-colors cursor-pointer"
                      aria-label={`Delete ${plan.config.title}`}
                      title="Delete plan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
