import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { Company, MarketingPost } from '../types/marketing';
import { computeAccountAudit } from '../utils/audit';
import { formatNum, formatPct } from '../utils/calculations';
import { PageHeader } from '../components/ui/PageHeader';

interface AuditPageProps {
  company: Company;
  posts: MarketingPost[];
  onSaveAudit: (
    audit: Pick<
      Company,
      | 'auditHasBio'
      | 'auditHasLink'
      | 'auditHasHighlights'
      | 'auditHasContact'
      | 'auditConsistentBranding'
      | 'auditNotes'
    >
  ) => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const AuditPage: React.FC<AuditPageProps> = ({
  company,
  posts,
  onSaveAudit,
  onToast,
}) => {
  const [hasBio, setHasBio] = useState(company.auditHasBio);
  const [hasLink, setHasLink] = useState(company.auditHasLink);
  const [hasHighlights, setHasHighlights] = useState(company.auditHasHighlights);
  const [hasContact, setHasContact] = useState(company.auditHasContact);
  const [consistentBranding, setConsistentBranding] = useState(company.auditConsistentBranding);
  const [auditNotes, setAuditNotes] = useState(company.auditNotes);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setHasBio(company.auditHasBio);
    setHasLink(company.auditHasLink);
    setHasHighlights(company.auditHasHighlights);
    setHasContact(company.auditHasContact);
    setConsistentBranding(company.auditConsistentBranding);
    setAuditNotes(company.auditNotes);
  }, [company]);

  const draftCompany: Company = {
    ...company,
    auditHasBio: hasBio,
    auditHasLink: hasLink,
    auditHasHighlights: hasHighlights,
    auditHasContact: hasContact,
    auditConsistentBranding: consistentBranding,
    auditNotes,
  };

  const audit = useMemo(() => computeAccountAudit(draftCompany, posts), [draftCompany, posts]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveAudit({
        auditHasBio: hasBio,
        auditHasLink: hasLink,
        auditHasHighlights: hasHighlights,
        auditHasContact: hasContact,
        auditConsistentBranding: consistentBranding,
        auditNotes: auditNotes.trim(),
      });
      onToast('success', 'Audit checklist saved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save audit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competitor & Account Audit"
        description="Structured profile audit and data-backed account score out of 100."
        howToTip="Check off the profile items you verified manually (we never scrape Instagram) and review the automatic score computed from your entered or imported posts. You can also create a separate company workspace for a competitor to audit them side-by-side."
      />

      {/* Score Overview + Profile Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-[#5A5D76]">
              Audit Score for {company.name}
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-4xl font-bold font-mono-nums text-[#1F1B3A]">
                {audit.totalScore}
              </span>
              <span className="text-lg font-mono-nums text-[#5A5D76]">/ 100</span>
            </div>
            <div className="mt-3 w-full h-2.5 bg-[#F4F5FA] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${audit.totalScore}%`,
                  backgroundColor:
                    audit.totalScore >= 75
                      ? '#2EC4B6'
                      : audit.totalScore >= 50
                        ? '#1F1B3A'
                        : '#FF6B4A',
                }}
              />
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#E2E5F0] text-xs text-[#5A5D76]">
            <div>
              Best format:{' '}
              <strong className="text-[#1F1B3A]">
                {audit.bestFormat
                  ? `${audit.bestFormat.format} (${formatPct(audit.bestFormat.avgER)} ER)`
                  : 'N/A'}
              </strong>
            </div>
            <div>
              Best platform:{' '}
              <strong className="text-[#1F1B3A]">
                {audit.bestPlatform
                  ? `${audit.bestPlatform.platform} (${formatPct(audit.bestPlatform.avgER)} ER)`
                  : 'N/A'}
              </strong>
            </div>
            <div>
              Posting frequency:{' '}
              <strong className="text-[#1F1B3A]">
                {audit.postingFrequencyPerWeek != null
                  ? `${formatNum(audit.postingFrequencyPerWeek, 1)} posts/week`
                  : 'N/A'}
              </strong>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E2E5F0] rounded-xl p-6 space-y-4 lg:col-span-2"
        >
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Profile Completeness Checklist (25 pts)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                label: 'Clear bio explaining value proposition',
                checked: hasBio,
                set: setHasBio,
              },
              {
                label: 'Working website / landing page link',
                checked: hasLink,
                set: setHasLink,
              },
              {
                label: 'Organized story highlights / pinned posts',
                checked: hasHighlights,
                set: setHasHighlights,
              },
              {
                label: 'Public contact email / booking button',
                checked: hasContact,
                set: setHasContact,
              },
              {
                label: 'Consistent visual branding & logo',
                checked: consistentBranding,
                set: setConsistentBranding,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E2E5F0] hover:bg-[#F9FAFD] cursor-pointer text-xs text-[#1F1B3A]"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="mt-0.5 rounded border-[#E2E5F0]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
              Analyst audit observations
            </label>
            <textarea
              rows={2}
              value={auditNotes}
              onChange={(e) => setAuditNotes(e.target.value)}
              placeholder="Write specific gaps, competitor notes, or quick wins..."
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save audit checklist'}
            </button>
          </div>
        </form>
      </div>

      {/* Transparent Scoring Breakdown */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-6 space-y-4">
        <h2 className="text-base font-bold font-display text-[#1F1B3A]">
          Scoring Breakdown & Rules
        </h2>
        <div className="divide-y divide-[#E2E5F0]">
          {audit.categories.map((cat) => (
            <div key={cat.category} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2EC4B6] shrink-0" />
                  <span className="text-sm font-bold text-[#1F1B3A]">{cat.category}</span>
                </div>
                <p className="text-xs text-[#1F1B3A]">{cat.finding}</p>
                <p className="text-[11px] text-[#5A5D76]">Scoring rule: {cat.rule}</p>
              </div>
              <div className="text-base font-bold font-mono-nums text-[#1F1B3A] shrink-0">
                {cat.score} / {cat.maxScore}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
