import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Square, Sparkles, Clock, Scale } from 'lucide-react';
import { Campaign, Company, MarketingGoal, MarketingPost } from '../types/marketing';
import { generateAdvisorOutput } from '../utils/advisor';
import { formatINR, formatPct } from '../utils/calculations';
import { explainInSimpleWords } from '../services/ai';
import { PageHeader } from '../components/ui/PageHeader';

interface AdvisorPageProps {
  company: Company;
  posts: MarketingPost[];
  campaigns: Campaign[];
  aiAvailable: boolean;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const GOALS: MarketingGoal[] = ['Awareness', 'Traffic', 'Leads', 'Conversions'];

export const AdvisorPage: React.FC<AdvisorPageProps> = ({
  company,
  posts,
  campaigns,
  aiAvailable,
  onToast,
}) => {
  const [goal, setGoal] = useState<MarketingGoal>(company.mainGoal);
  const [budgetStr, setBudgetStr] = useState(String(company.monthlyBudgetInr));
  const [checkedTasks, setCheckedTasks] = useState<Record<number, boolean>>({});
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  useEffect(() => {
    setGoal(company.mainGoal);
    setBudgetStr(String(company.monthlyBudgetInr));
    setAiExplanation(null);
    setCheckedTasks({});
  }, [company.id, company.mainGoal, company.monthlyBudgetInr]);

  const budgetNum = Math.max(0, Number(budgetStr) || 0);

  const output = useMemo(
    () =>
      generateAdvisorOutput({
        posts,
        campaigns,
        companyFollowers: company.followersCount,
        goal,
        budgetInr: budgetNum,
      }),
    [posts, campaigns, company.followersCount, goal, budgetNum]
  );

  const sufficiencyColor =
    output.sufficiency === 'High'
      ? 'text-[#0f6b63] bg-[#2EC4B6]/15 border-[#2EC4B6]/40'
      : output.sufficiency === 'Moderate'
        ? 'text-[#1F1B3A] bg-[#1F1B3A]/10 border-[#1F1B3A]/20'
        : 'text-[#9e2b14] bg-[#FF6B4A]/15 border-[#FF6B4A]/40';

  const handleExplain = async () => {
    setExplaining(true);
    try {
      const ctx = [
        `Goal: ${output.goal}, Budget: ${formatINR(output.budgetInr)}`,
        `Data sufficiency: ${output.sufficiency} (${output.postsCount} posts, ${output.campaignsCount} campaigns)`,
        ...output.recommendations.map(
          (r) => `#${r.rank} ${r.platform} ${r.format}: ${r.reason}`
        ),
        output.baselineComparison ? `Baseline (ER only): ${output.baselineComparison.reason}` : '',
      ].join('\n');
      const res = await explainInSimpleWords('Smart Marketing Advisor Ranking', ctx);
      setAiExplanation(res);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to generate explanation.');
    } finally {
      setExplaining(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Marketing Advisor"
        description="Explainable, goal- and budget-aware recommendations calculated from your real history."
        howToTip="Switch the Goal or Monthly Budget below to test different strategies. Notice how the Advisor ranks channels using goal-specific metrics (Reach/ER for Awareness, Clicks/CTR/CPC for Traffic, Conv Rate/Cost per Conv for Leads, Conversions/ROI for Conversions) and compares them against a raw engagement-only baseline."
        actions={
          aiAvailable ? (
            <button
              type="button"
              onClick={handleExplain}
              disabled={explaining}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FF6B4A]" />
              {explaining ? 'Explaining...' : 'Explain in simple words'}
            </button>
          ) : undefined
        }
      />

      {/* Controls & Data Sufficiency */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
            Marketing goal
          </label>
          <select
            value={goal}
            onChange={(e) => setGoal(e.target.value as MarketingGoal)}
            className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm bg-white"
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
            value={budgetStr}
            onChange={(e) => setBudgetStr(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#5A5D76]">Data sufficiency:</span>
            <span
              className={`inline-block px-2.5 py-0.5 rounded border text-xs font-semibold ${sufficiencyColor}`}
            >
              {output.sufficiency}
            </span>
          </div>
          <p className="text-xs text-[#5A5D76]">{output.sufficiencyReason}</p>
        </div>
      </div>

      {aiExplanation && (
        <div className="bg-[#2EC4B6]/10 border border-[#2EC4B6]/35 rounded-xl p-4 text-sm text-[#1F1B3A] leading-relaxed">
          <span className="font-bold block mb-1">Plain-English summary:</span>
          {aiExplanation}
        </div>
      )}

      {/* Ranked Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {output.recommendations.map((rec) => (
          <div
            key={`${rec.platform}-${rec.format}-${rec.rank}`}
            className="bg-white border border-[#E2E5F0] rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[#5A5D76]">
                <span className="font-semibold text-[#1F1B3A]">
                  Rank #{rec.rank} {rec.isGeneralSuggestion ? '· General suggestion' : ''}
                </span>
                <span className="font-mono-nums">{rec.recommendedFrequency}</span>
              </div>

              <h2 className="text-lg font-bold font-display text-[#1F1B3A]">
                {rec.platform} · {rec.format}
              </h2>

              <p className="text-sm text-[#5A5D76] leading-relaxed">{rec.reason}</p>
            </div>

            <div className="pt-3 border-t border-[#E2E5F0] space-y-1.5 text-xs">
              <div className="font-mono-nums text-[#1F1B3A] font-semibold">
                {rec.metricsSummary}
              </div>
              <div className="text-[#5A5D76]">Best time: {rec.recommendedPostingTime}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Timing Advice + Baseline Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#2EC4B6]" />
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">
              Posting-time advice
            </h2>
          </div>
          <p className="text-sm text-[#5A5D76] leading-relaxed">
            {output.timingAdvice.explanation}
          </p>
          {output.timingAdvice.available && (
            <div className="p-3 rounded-lg bg-[#F4F5FA] text-xs font-semibold text-[#1F1B3A]">
              Recommended slot: {output.timingAdvice.bestWeekday}
              {output.timingAdvice.bestHourLabel ? ` at ${output.timingAdvice.bestHourLabel}` : ''}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#FF6B4A]" />
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">
              Proposed Advisor vs Engagement-Only Baseline
            </h2>
          </div>
          {output.baselineComparison ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#2EC4B6]/10 border border-[#2EC4B6]/30 space-y-1">
                <div className="font-bold text-[#1F1B3A]">
                  Goal & Budget Pick ({output.goal})
                </div>
                <div className="font-semibold text-[#1F1B3A]">
                  {output.recommendations[0]?.platform} {output.recommendations[0]?.format}
                </div>
                <p className="text-[#5A5D76] leading-relaxed">
                  Balances your {output.goal.toLowerCase()} target and{' '}
                  {formatINR(output.budgetInr)} budget.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F4F5FA] border border-[#E2E5F0] space-y-1">
                <div className="font-bold text-[#1F1B3A]">Baseline (Highest ER only)</div>
                <div className="font-semibold text-[#1F1B3A]">
                  {output.baselineComparison.platform} {output.baselineComparison.format} (
                  {formatPct(output.baselineComparison.avgEngagementRate)})
                </div>
                <p className="text-[#5A5D76] leading-relaxed">
                  {output.baselineComparison.reason}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#5A5D76]">
              Not enough post engagement data yet to compute a baseline comparison.
            </p>
          )}
        </div>
      </div>

      {/* Weekly Checklist */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
        <h2 className="text-base font-bold font-display text-[#1F1B3A]">
          What to do this week
        </h2>
        <ul className="space-y-2">
          {output.weeklyChecklist.map((task, idx) => {
            const done = Boolean(checkedTasks[idx]);
            return (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() =>
                    setCheckedTasks((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                  className="flex items-start gap-2.5 text-left text-sm text-[#1F1B3A] hover:opacity-80 cursor-pointer"
                >
                  {done ? (
                    <CheckSquare className="w-4 h-4 text-[#2EC4B6] mt-0.5 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-[#5A5D76] mt-0.5 shrink-0" />
                  )}
                  <span className={done ? 'line-through text-[#5A5D76]' : ''}>{task}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="pt-2 text-xs text-[#5A5D76]">
          Guidance only. Results are not guaranteed.
        </p>
      </div>
    </div>
  );
};
