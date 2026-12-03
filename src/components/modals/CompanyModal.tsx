import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Company, MarketingGoal } from '../../types/marketing';

interface CompanyModalProps {
  open: boolean;
  initialCompany?: Company | null;
  onClose: () => void;
  onSave: (
    data: Omit<Company, 'id' | 'ownerId'> & { id?: string }
  ) => Promise<void>;
}

const GOALS: MarketingGoal[] = ['Awareness', 'Traffic', 'Leads', 'Conversions'];

export const CompanyModal: React.FC<CompanyModalProps> = ({
  open,
  initialCompany,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [linkedinHandle, setLinkedinHandle] = useState('');
  const [facebookHandle, setFacebookHandle] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [mainGoal, setMainGoal] = useState<MarketingGoal>('Leads');
  const [monthlyBudgetInr, setMonthlyBudgetInr] = useState('25000');
  const [followersCount, setFollowersCount] = useState('0');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialCompany) {
      setName(initialCompany.name);
      setIndustry(initialCompany.industry);
      setInstagramHandle(initialCompany.instagramHandle);
      setLinkedinHandle(initialCompany.linkedinHandle);
      setFacebookHandle(initialCompany.facebookHandle);
      setTargetAudience(initialCompany.targetAudience);
      setMainGoal(initialCompany.mainGoal);
      setMonthlyBudgetInr(String(initialCompany.monthlyBudgetInr));
      setFollowersCount(String(initialCompany.followersCount));
      setNotes(initialCompany.notes);
    } else {
      setName('');
      setIndustry('IT Services & SaaS');
      setInstagramHandle('');
      setLinkedinHandle('');
      setFacebookHandle('');
      setTargetAudience('');
      setMainGoal('Leads');
      setMonthlyBudgetInr('25000');
      setFollowersCount('0');
      setNotes('');
    }
    setError('');
  }, [open, initialCompany]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter the company name.');
      return;
    }
    const budget = Number(monthlyBudgetInr);
    const followers = Number(followersCount);
    if (Number.isNaN(budget) || budget < 0) {
      setError('Monthly budget must be 0 or higher.');
      return;
    }
    if (Number.isNaN(followers) || followers < 0) {
      setError('Followers count must be 0 or higher.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        id: initialCompany?.id,
        name: name.trim(),
        industry: industry.trim(),
        instagramHandle: instagramHandle.trim(),
        linkedinHandle: linkedinHandle.trim(),
        facebookHandle: facebookHandle.trim(),
        targetAudience: targetAudience.trim(),
        mainGoal,
        monthlyBudgetInr: budget,
        followersCount: followers,
        notes: notes.trim(),
        isSample: initialCompany ? initialCompany.isSample : false,
        auditHasBio: initialCompany?.auditHasBio ?? false,
        auditHasLink: initialCompany?.auditHasLink ?? false,
        auditHasHighlights: initialCompany?.auditHasHighlights ?? false,
        auditHasContact: initialCompany?.auditHasContact ?? false,
        auditConsistentBranding: initialCompany?.auditConsistentBranding ?? false,
        auditNotes: initialCompany?.auditNotes ?? '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save company.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-modal-title"
      className="fixed inset-0 z-50 bg-[#1F1B3A]/45 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-[#E2E5F0] rounded-xl max-w-xl w-full p-6 shadow-xl my-8">
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E5F0]">
          <h2 id="company-modal-title" className="text-lg font-bold font-display text-[#1F1B3A]">
            {initialCompany ? 'Edit company profile' : 'Add new company'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-[#5A5D76] hover:text-[#1F1B3A] p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#FF6B4A]/10 border border-[#FF6B4A]/30 text-sm text-[#1F1B3A]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Company name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. CloudPeak Systems"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Industry
              </label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. SaaS, IT Consulting"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Instagram handle
              </label>
              <input
                type="text"
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="@yourcompany"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                LinkedIn (optional)
              </label>
              <input
                type="text"
                value={linkedinHandle}
                onChange={(e) => setLinkedinHandle(e.target.value)}
                placeholder="linkedin.com/company/..."
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Facebook (optional)
              </label>
              <input
                type="text"
                value={facebookHandle}
                onChange={(e) => setFacebookHandle(e.target.value)}
                placeholder="fb.com/..."
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
              Target audience
            </label>
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="e.g. CTOs, Startup Founders, IT Managers"
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Main goal
              </label>
              <select
                value={mainGoal}
                onChange={(e) => setMainGoal(e.target.value as MarketingGoal)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
              >
                {GOALS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Monthly budget (INR)
              </label>
              <input
                type="number"
                min="0"
                value={monthlyBudgetInr}
                onChange={(e) => setMonthlyBudgetInr(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Current followers
              </label>
              <input
                type="number"
                min="0"
                value={followersCount}
                onChange={(e) => setFollowersCount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key products, current priorities, or analysis context..."
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E5F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E2E5F0] text-sm font-medium text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#1F1B3A] text-white text-sm font-medium hover:bg-[#2d2852] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : initialCompany ? 'Save changes' : 'Create company'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
