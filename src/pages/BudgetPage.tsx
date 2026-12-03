import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Plus, AlertTriangle, Pencil, Trash2, X } from 'lucide-react';
import { Campaign, Company, MarketingGoal, Platform } from '../types/marketing';
import {
  aggregateCampaignMetrics,
  calcCPC,
  calcCostPerConversion,
  calcCTR,
  calcConversionRate,
  calcROI,
  formatINR,
  formatNum,
  formatPct,
  getDateDaysAgo,
  getTodayStr,
} from '../utils/calculations';
import { PageHeader } from '../components/ui/PageHeader';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface BudgetPageProps {
  company: Company;
  campaigns: Campaign[];
  onSaveCampaign: (
    c: Omit<Campaign, 'id' | 'ownerId' | 'companyId'> & { id?: string }
  ) => Promise<void>;
  onDeleteCampaign: (campaignId: string) => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const PLATFORMS: Platform[] = ['Instagram', 'LinkedIn', 'Facebook'];
const GOALS: MarketingGoal[] = ['Awareness', 'Traffic', 'Leads', 'Conversions'];

export const BudgetPage: React.FC<BudgetPageProps> = ({
  company,
  campaigns,
  onSaveCampaign,
  onDeleteCampaign,
  onToast,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState<Platform>('LinkedIn');
  const [goal, setGoal] = useState<MarketingGoal>(company.mainGoal);
  const [startDate, setStartDate] = useState(getDateDaysAgo(29));
  const [endDate, setEndDate] = useState(getTodayStr());
  const [plannedBudget, setPlannedBudget] = useState('15000');
  const [actualSpend, setActualSpend] = useState('0');
  const [impressions, setImpressions] = useState('');
  const [clicks, setClicks] = useState('');
  const [leads, setLeads] = useState('');
  const [conversions, setConversions] = useState('');
  const [revenue, setRevenue] = useState('');
  const [saving, setSaving] = useState(false);

  const agg = useMemo(() => aggregateCampaignMetrics(campaigns), [campaigns]);
  const totalSpend = agg.totalSpend ?? 0;
  const monthlyBudget = company.monthlyBudgetInr || 0;
  const overMonthlyBudget = monthlyBudget > 0 && totalSpend > monthlyBudget;
  const overBudgetCampaigns = campaigns.filter((c) => c.actualSpend > c.plannedBudget);

  const ringData = useMemo(() => {
    if (monthlyBudget <= 0) {
      return [
        { name: 'Spent', value: Math.max(totalSpend, 1), color: '#1F1B3A' },
      ];
    }
    if (totalSpend <= monthlyBudget) {
      return [
        { name: 'Spent', value: totalSpend, color: '#2EC4B6' },
        { name: 'Remaining', value: monthlyBudget - totalSpend, color: '#E2E5F0' },
      ];
    }
    return [
      { name: 'Within Budget', value: monthlyBudget, color: '#1F1B3A' },
      { name: 'Over Budget', value: totalSpend - monthlyBudget, color: '#FF6B4A' },
    ];
  }, [monthlyBudget, totalSpend]);

  const barData = useMemo(
    () =>
      campaigns.map((c) => ({
        name: c.name.length > 18 ? `${c.name.slice(0, 16)}…` : c.name,
        Planned: c.plannedBudget,
        Actual: c.actualSpend,
      })),
    [campaigns]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPlatform('LinkedIn');
    setGoal(company.mainGoal);
    setStartDate(getDateDaysAgo(29));
    setEndDate(getTodayStr());
    setPlannedBudget('15000');
    setActualSpend('0');
    setImpressions('');
    setClicks('');
    setLeads('');
    setConversions('');
    setRevenue('');
    setModalOpen(true);
  };

  const openEdit = (c: Campaign) => {
    setEditing(c);
    setName(c.name);
    setPlatform(c.platform);
    setGoal(c.goal);
    setStartDate(c.startDate);
    setEndDate(c.endDate);
    setPlannedBudget(String(c.plannedBudget));
    setActualSpend(String(c.actualSpend));
    setImpressions(c.impressions != null ? String(c.impressions) : '');
    setClicks(c.clicks != null ? String(c.clicks) : '');
    setLeads(c.leads != null ? String(c.leads) : '');
    setConversions(c.conversions != null ? String(c.conversions) : '');
    setRevenue(c.revenue != null ? String(c.revenue) : '');
    setModalOpen(true);
  };

  const parseOpt = (v: string): number | null => {
    const t = v.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isNaN(n) || n < 0 ? null : n;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onToast('error', 'Please enter a campaign name.');
      return;
    }
    const planned = Number(plannedBudget);
    const actual = Number(actualSpend);
    if (Number.isNaN(planned) || planned < 0 || Number.isNaN(actual) || actual < 0) {
      onToast('error', 'Budgets and spend must be 0 or higher.');
      return;
    }

    setSaving(true);
    try {
      await onSaveCampaign({
        id: editing?.id,
        name: name.trim(),
        platform,
        goal,
        startDate,
        endDate,
        plannedBudget: planned,
        actualSpend: actual,
        impressions: parseOpt(impressions),
        clicks: parseOpt(clicks),
        leads: parseOpt(leads),
        conversions: parseOpt(conversions),
        revenue: parseOpt(revenue),
      });
      onToast('success', editing ? 'Campaign updated.' : 'Campaign created.');
      setModalOpen(false);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save campaign.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budget & Campaigns"
        description="Track planned vs actual spend, CPC, cost per conversion, CTR, conversion rate, and ROI."
        howToTip="Create a campaign for each paid ad set or promotion. MarketMate AI warns you whenever actual spend goes above planned budget or your company's monthly INR budget."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New campaign
          </button>
        }
      />

      {(overMonthlyBudget || overBudgetCampaigns.length > 0) && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FF6B4A]/10 border border-[#FF6B4A]/40 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-[#FF6B4A] shrink-0 mt-0.5" />
          <div className="text-sm text-[#1F1B3A] space-y-0.5">
            <div className="font-bold">Over-budget warning</div>
            <p className="text-xs text-[#5A5D76]">
              {overMonthlyBudget &&
                `Total campaign spend (${formatINR(totalSpend)}) exceeds your monthly company budget (${formatINR(monthlyBudget)}). `}
              {overBudgetCampaigns.length > 0 &&
                `${overBudgetCampaigns.length} campaign${overBudgetCampaigns.length === 1 ? ' has' : 's have'} spent more than planned: ${overBudgetCampaigns.map((c) => c.name).join(', ')}.`}
            </p>
          </div>
        </div>
      )}

      {/* Ring + Planned vs Actual Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">
              Monthly Budget Usage
            </h2>
            <p className="text-xs text-[#5A5D76]">
              {formatINR(totalSpend)} spent of {formatINR(monthlyBudget)} monthly budget
            </p>
          </div>

          <div className="h-52 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ringData}
                  dataKey="value"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  startAngle={90}
                  endAngle={-270}
                >
                  {ringData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatINR(Number(val))} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-lg font-bold font-mono-nums text-[#1F1B3A]">
                {monthlyBudget > 0 ? `${Math.round((totalSpend / monthlyBudget) * 100)}%` : 'N/A'}
              </span>
              <span className="text-[11px] text-[#5A5D76]">used</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E5F0] text-xs">
            <div>
              <span className="text-[#5A5D76] block">Overall ROI</span>
              <span className="font-mono-nums font-bold text-[#1F1B3A]">
                {formatPct(agg.roi)}
              </span>
            </div>
            <div>
              <span className="text-[#5A5D76] block">Overall CPC</span>
              <span className="font-mono-nums font-bold text-[#1F1B3A]">
                {formatINR(agg.cpc, 2)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 lg:col-span-2 space-y-3">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Planned Budget vs Actual Spend (INR)
          </h2>
          {campaigns.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#5A5D76]">
              No campaigns created yet. Click &ldquo;New campaign&rdquo; to track ad spend and ROI.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A5D76' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5A5D76' }} />
                  <Tooltip formatter={(val) => formatINR(Number(val))} />
                  <Bar dataKey="Planned" fill="#1F1B3A" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Actual" fill="#FF6B4A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Campaigns Table */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold font-display text-[#1F1B3A]">
          Campaign Performance ({campaigns.length})
        </h2>

        {campaigns.length === 0 ? (
          <p className="text-sm text-[#5A5D76] py-6 text-center">
            No campaigns yet. Add your first campaign above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5F0] text-[#5A5D76]">
                <tr>
                  <th className="py-2.5 px-3">Campaign</th>
                  <th className="py-2.5 px-3 text-right">Planned</th>
                  <th className="py-2.5 px-3 text-right">Actual</th>
                  <th className="py-2.5 px-3 text-right">
                    <span className="inline-flex items-center gap-1">
                      CTR <InfoTooltip metricKey="ctr" />
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <span className="inline-flex items-center gap-1">
                      CPC <InfoTooltip metricKey="cpc" />
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <span className="inline-flex items-center gap-1">
                      Conv. Rate <InfoTooltip metricKey="conversionRate" />
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <span className="inline-flex items-center gap-1">
                      Cost/Conv <InfoTooltip metricKey="costPerConversion" />
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <span className="inline-flex items-center gap-1">
                      ROI <InfoTooltip metricKey="roi" />
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5F0]">
                {campaigns.map((c) => {
                  const over = c.actualSpend > c.plannedBudget;
                  const ctr = calcCTR(c.clicks, c.impressions);
                  const cpc = calcCPC(c.actualSpend, c.clicks);
                  const convRate = calcConversionRate(c.conversions, c.clicks);
                  const costPerConv = calcCostPerConversion(c.actualSpend, c.conversions);
                  const roi = calcROI(c.revenue, c.actualSpend);

                  return (
                    <tr key={c.id} className="hover:bg-[#F9FAFD]">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#1F1B3A]">{c.name}</div>
                        <div className="text-[11px] text-[#5A5D76]">
                          {c.platform} · {c.goal} · {c.startDate} to {c.endDate}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">
                        {formatINR(c.plannedBudget)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono-nums font-semibold ${
                          over ? 'text-[#FF6B4A]' : 'text-[#1F1B3A]'
                        }`}
                      >
                        {formatINR(c.actualSpend)}
                        {over && <span className="block text-[10px]">Over budget</span>}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">{formatPct(ctr)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">{formatINR(cpc, 1)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">
                        {formatPct(convRate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">
                        {formatINR(costPerConv, 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums font-semibold">
                        {formatPct(roi)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          aria-label="Edit campaign"
                          className="p-1 text-[#5A5D76] hover:text-[#1F1B3A] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          aria-label="Delete campaign"
                          className="p-1 text-[#5A5D76] hover:text-[#FF6B4A] ml-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Campaign Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="campaign-modal-title"
          className="fixed inset-0 z-50 bg-[#1F1B3A]/45 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-[#E2E5F0] rounded-xl max-w-xl w-full p-6 shadow-xl my-8 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E5F0]">
              <h2 id="campaign-modal-title" className="text-lg font-bold font-display text-[#1F1B3A]">
                {editing ? 'Edit campaign' : 'Create campaign'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-[#5A5D76] hover:text-[#1F1B3A] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                  Campaign name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. LinkedIn Demo Leads Q4"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Platform</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as Platform)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E2E5F0] text-xs bg-white"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Goal</label>
                  <select
                    value={goal}
                    onChange={(e) => setGoal(e.target.value as MarketingGoal)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E2E5F0] text-xs bg-white"
                  >
                    {GOALS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Start date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E2E5F0] text-xs font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">End date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E2E5F0] text-xs font-mono-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                    Planned budget (INR) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={plannedBudget}
                    onChange={(e) => setPlannedBudget(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                    Actual spend (INR) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={actualSpend}
                    onChange={(e) => setActualSpend(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Impressions</label>
                  <input
                    type="number"
                    min="0"
                    value={impressions}
                    onChange={(e) => setImpressions(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Clicks</label>
                  <input
                    type="number"
                    min="0"
                    value={clicks}
                    onChange={(e) => setClicks(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Leads</label>
                  <input
                    type="number"
                    min="0"
                    value={leads}
                    onChange={(e) => setLeads(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Conversions</label>
                  <input
                    type="number"
                    min="0"
                    value={conversions}
                    onChange={(e) => setConversions(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                    Revenue (INR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={revenue}
                    onChange={(e) => setRevenue(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E2E5F0]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E5F0] text-sm font-medium text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#1F1B3A] text-white text-sm font-semibold hover:bg-[#2d2852] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete campaign?"
        description={`This deletes "${deleteTarget?.name}" and removes its spend and ROI from your totals.`}
        confirmLabel="Delete campaign"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await onDeleteCampaign(deleteTarget.id);
            onToast('success', 'Campaign deleted.');
          } catch (err) {
            onToast('error', err instanceof Error ? err.message : 'Unable to delete campaign.');
          } finally {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
