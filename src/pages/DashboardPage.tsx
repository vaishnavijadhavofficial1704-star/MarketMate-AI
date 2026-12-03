import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Sparkles, ArrowUpRight, AlertCircle, Calendar, Plus } from 'lucide-react';
import {
  Campaign,
  Company,
  MarketingPost,
  NavSection,
  PlannerItem,
} from '../types/marketing';
import {
  aggregateCampaignMetrics,
  aggregatePostMetrics,
  calcEngagementRate,
  calcPostingFrequency,
  daysBetweenInclusive,
  formatINR,
  formatNum,
  formatPct,
  getDateDaysAgo,
  getTodayStr,
} from '../utils/calculations';
import { generateAdvisorOutput } from '../utils/advisor';
import { explainInSimpleWords } from '../services/ai';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import { PageHeader } from '../components/ui/PageHeader';

interface DashboardPageProps {
  company: Company;
  posts: MarketingPost[];
  planner: PlannerItem[];
  campaigns: Campaign[];
  aiAvailable: boolean;
  onNavigate: (page: NavSection) => void;
  onDeleteSample?: () => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

type DatePreset = '7' | '30' | '90' | 'custom';

export const DashboardPage: React.FC<DashboardPageProps> = ({
  company,
  posts,
  planner,
  campaigns,
  aiAvailable,
  onNavigate,
  onDeleteSample,
  onToast,
}) => {
  const [preset, setPreset] = useState<DatePreset>('30');
  const [customStart, setCustomStart] = useState(getDateDaysAgo(29));
  const [customEnd, setCustomEnd] = useState(getTodayStr());
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  const { startDate, endDate, daysCount } = useMemo(() => {
    const end = preset === 'custom' ? customEnd : getTodayStr();
    const start =
      preset === 'custom'
        ? customStart
        : getDateDaysAgo(preset === '7' ? 6 : preset === '30' ? 29 : 89);
    const days = Math.max(1, daysBetweenInclusive(start, end));
    return { startDate: start, endDate: end, daysCount: days };
  }, [preset, customStart, customEnd]);

  const filteredPosts = useMemo(
    () => posts.filter((p) => p.date >= startDate && p.date <= endDate),
    [posts, startDate, endDate]
  );

  const filteredCampaigns = useMemo(
    () =>
      campaigns.filter(
        (c) =>
          (c.startDate <= endDate && c.endDate >= startDate) ||
          (!c.startDate && !c.endDate)
      ),
    [campaigns, startDate, endDate]
  );

  const plannedCount = useMemo(
    () =>
      planner.filter(
        (i) => i.date >= startDate && i.date <= endDate && i.status !== 'Published'
      ).length,
    [planner, startDate, endDate]
  );

  const postAgg = useMemo(
    () => aggregatePostMetrics(filteredPosts, company.followersCount),
    [filteredPosts, company.followersCount]
  );
  const campAgg = useMemo(
    () => aggregateCampaignMetrics(filteredCampaigns),
    [filteredCampaigns]
  );

  const effectiveCTR = campAgg.ctr ?? postAgg.postCTR;
  const postingFreq = calcPostingFrequency(filteredPosts.length, daysCount);

  const erTitle =
    postAgg.erMode === 'followers'
      ? 'ER by followers'
      : postAgg.erMode === 'mixed'
        ? 'Engagement Rate (Mixed)'
        : 'Engagement Rate';

  const erTooltipKey = postAgg.erMode === 'followers' ? 'erByFollowers' : 'engagementRate';

  // Time-series engagement chart
  const timeSeriesData = useMemo(() => {
    const sorted = [...filteredPosts].sort((a, b) => a.date.localeCompare(b.date));
    return sorted.map((p) => {
      const er = calcEngagementRate(p, company.followersCount);
      return {
        date: p.date.slice(5),
        er: er.value != null ? Number(er.value.toFixed(2)) : null,
        reach: p.reach ?? 0,
      };
    });
  }, [filteredPosts, company.followersCount]);

  // Platform bar chart
  const platformData = useMemo(() => {
    const map = new Map<string, { sumEr: number; countEr: number; posts: number }>();
    for (const p of filteredPosts) {
      const cur = map.get(p.platform) || { sumEr: 0, countEr: 0, posts: 0 };
      cur.posts += 1;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value != null) {
        cur.sumEr += er.value;
        cur.countEr += 1;
      }
      map.set(p.platform, cur);
    }
    return Array.from(map.entries()).map(([platform, v]) => ({
      platform,
      avgER: v.countEr > 0 ? Number((v.sumEr / v.countEr).toFixed(2)) : 0,
      posts: v.posts,
    }));
  }, [filteredPosts, company.followersCount]);

  // Format bar chart
  const formatData = useMemo(() => {
    const map = new Map<string, { sumEr: number; countEr: number; posts: number }>();
    for (const p of filteredPosts) {
      const cur = map.get(p.format) || { sumEr: 0, countEr: 0, posts: 0 };
      cur.posts += 1;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value != null) {
        cur.sumEr += er.value;
        cur.countEr += 1;
      }
      map.set(p.format, cur);
    }
    return Array.from(map.entries()).map(([format, v]) => ({
      format,
      avgER: v.countEr > 0 ? Number((v.sumEr / v.countEr).toFixed(2)) : 0,
      posts: v.posts,
    }));
  }, [filteredPosts, company.followersCount]);

  // Top 3 & Needs attention
  const { top3, needsAttention } = useMemo(() => {
    const withEr = filteredPosts
      .map((p) => ({
        post: p,
        er: calcEngagementRate(p, company.followersCount),
      }))
      .filter((x) => x.er.value != null);

    const sortedDesc = [...withEr].sort((a, b) => (b.er.value ?? 0) - (a.er.value ?? 0));
    const sortedAsc = [...withEr].sort((a, b) => (a.er.value ?? 0) - (b.er.value ?? 0));

    return {
      top3: sortedDesc.slice(0, 3),
      needsAttention: sortedAsc.slice(0, 3),
    };
  }, [filteredPosts, company.followersCount]);

  const advisor = useMemo(
    () =>
      generateAdvisorOutput({
        posts,
        campaigns,
        companyFollowers: company.followersCount,
        goal: company.mainGoal,
        budgetInr: company.monthlyBudgetInr,
      }),
    [posts, campaigns, company]
  );

  // Goal progress bar
  const goalProgress = useMemo(() => {
    if (company.mainGoal === 'Awareness') {
      const current = postAgg.totalReach ?? 0;
      const target = Math.max(5000, company.followersCount * 3);
      return {
        label: 'Reach progress toward monthly target',
        currentLabel: postAgg.totalReach != null ? formatNum(postAgg.totalReach) : 'N/A',
        targetLabel: formatNum(target),
        pct: postAgg.totalReach != null ? Math.min(100, (current / target) * 100) : 0,
      };
    }
    if (company.mainGoal === 'Traffic') {
      const clicks = (campAgg.totalClicks ?? 0) + (postAgg.totalClicks ?? 0);
      const target = 1500;
      return {
        label: 'Link clicks toward monthly traffic target',
        currentLabel: clicks > 0 ? formatNum(clicks) : 'N/A',
        targetLabel: formatNum(target),
        pct: Math.min(100, (clicks / target) * 100),
      };
    }
    if (company.mainGoal === 'Leads') {
      const leads = campAgg.totalLeads;
      const target = Math.max(20, Math.round(company.monthlyBudgetInr / 600));
      return {
        label: 'Leads generated toward monthly goal',
        currentLabel: leads != null ? formatNum(leads) : 'N/A',
        targetLabel: formatNum(target),
        pct: leads != null ? Math.min(100, (leads / target) * 100) : 0,
      };
    }
    const conv = campAgg.totalConversions;
    const target = Math.max(10, Math.round(company.monthlyBudgetInr / 1500));
    return {
      label: 'Conversions toward monthly goal',
      currentLabel: conv != null ? formatNum(conv) : 'N/A',
      targetLabel: formatNum(target),
      pct: conv != null ? Math.min(100, (conv / target) * 100) : 0,
    };
  }, [company, postAgg, campAgg]);

  const handleExplainDashboard = async () => {
    setExplaining(true);
    try {
      const summary = [
        `Company: ${company.name}, Goal: ${company.mainGoal}, Monthly Budget: ${formatINR(company.monthlyBudgetInr)}`,
        `Period: ${startDate} to ${endDate} (${filteredPosts.length} posts published, ${plannedCount} planned)`,
        `Avg Engagement Rate: ${formatPct(postAgg.avgER)}, Reach: ${formatNum(postAgg.totalReach)}, CTR: ${formatPct(effectiveCTR)}`,
        `Campaign Spend: ${formatINR(campAgg.totalSpend)}, Leads: ${formatNum(campAgg.totalLeads)}, Revenue: ${formatINR(campAgg.totalRevenue)}, ROI: ${formatPct(campAgg.roi)}`,
        `Top recommendation: ${advisor.recommendations[0]?.platform} ${advisor.recommendations[0]?.format} (${advisor.recommendations[0]?.reason})`,
      ].join('\n');
      const text = await explainInSimpleWords('Marketing Dashboard Summary', summary);
      setAiExplanation(text);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to generate explanation.');
    } finally {
      setExplaining(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Overview of content activity, engagement, campaign results, and your top recommendation."
        howToTip="Use the date filter to switch between 7, 30, or 90 days. Hover or click any ? icon to read the plain-English meaning and formula behind a number. Any metric without source data shows N/A honestly."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {company.isSample && onDeleteSample && (
              <button
                type="button"
                onClick={onDeleteSample}
                className="px-3 py-1.5 rounded-lg border border-[#FF6B4A]/40 bg-[#FF6B4A]/10 text-xs font-semibold text-[#1F1B3A] hover:bg-[#FF6B4A]/20 cursor-pointer whitespace-nowrap"
              >
                Delete sample data
              </button>
            )}
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5F0] rounded-lg">
              {(['7', '30', '90', 'custom'] as DatePreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreset(p)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    preset === p
                      ? 'bg-[#1F1B3A] text-white'
                      : 'text-[#5A5D76] hover:text-[#1F1B3A]'
                  }`}
                >
                  {p === 'custom' ? 'Custom' : `${p}d`}
                </button>
              ))}
            </div>
          </div>
        }
      />

      {preset === 'custom' && (
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#1F1B3A]">
            <Calendar className="w-4 h-4 text-[#5A5D76]" />
            Custom range:
          </div>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            aria-label="Start date"
            className="px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs font-mono-nums"
          />
          <span className="text-xs text-[#5A5D76]">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            aria-label="End date"
            className="px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs font-mono-nums"
          />
        </div>
      )}

      {/* Goal Progress Banner */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 flex-1">
          <div className="flex items-center gap-2 text-xs text-[#5A5D76]">
            <span>Main goal: {company.mainGoal}</span>
            <span aria-hidden="true">·</span>
            <span>Monthly budget: {formatINR(company.monthlyBudgetInr)}</span>
            {company.isSample && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#FF6B4A]">Sample data</span>
              </>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-semibold text-[#1F1B3A]">{goalProgress.label}</p>
            <p className="text-sm font-mono-nums text-[#1F1B3A] font-semibold">
              {goalProgress.currentLabel} / {goalProgress.targetLabel}
            </p>
          </div>
          <div className="w-full h-2.5 bg-[#F4F5FA] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2EC4B6] rounded-full transition-all"
              style={{ width: `${goalProgress.pct}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('data')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add post data
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Posts (Published / Planned)',
            value: `${filteredPosts.length} / ${plannedCount}`,
            sub: postingFreq != null ? `${formatNum(postingFreq, 1)}/wk` : 'N/A freq',
            metricKey: 'postingFrequency',
          },
          {
            label: 'Followers',
            value: company.followersCount > 0 ? formatNum(company.followersCount) : 'N/A',
            sub: 'Account total',
            tooltipTitle: 'Followers',
            tooltipDesc: 'Total audience following the selected company account.',
          },
          {
            label: 'Reach',
            value: formatNum(postAgg.totalReach),
            sub: 'Selected period',
            metricKey: 'reach',
          },
          {
            label: erTitle,
            value: formatPct(postAgg.avgER),
            sub: postAgg.erMode === 'followers' ? 'Public data formula' : 'Avg per post',
            metricKey: erTooltipKey,
          },
          {
            label: 'CTR',
            value: formatPct(effectiveCTR),
            sub: 'Click-through rate',
            metricKey: 'ctr',
          },
          {
            label: 'Leads',
            value: formatNum(campAgg.totalLeads),
            sub: 'From campaigns',
            metricKey: 'leads',
          },
          {
            label: 'Campaign Spend',
            value: formatINR(campAgg.totalSpend),
            sub: `Budget ${formatINR(company.monthlyBudgetInr)}`,
            tooltipTitle: 'Campaign Spend',
            tooltipDesc: 'Actual money spent across campaigns in the selected date range.',
          },
          {
            label: 'Revenue',
            value: formatINR(campAgg.totalRevenue),
            sub: 'Attributed revenue',
            tooltipTitle: 'Revenue',
            tooltipDesc: 'Total revenue recorded across campaigns in the selected range.',
          },
          {
            label: 'ROI',
            value: formatPct(campAgg.roi),
            sub: 'Return on investment',
            metricKey: 'roi',
          },
          {
            label: 'Total Interactions',
            value: filteredPosts.length > 0 ? formatNum(postAgg.totalInteractions) : 'N/A',
            sub: 'Likes, comments, shares, saves',
            metricKey: 'interactions',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-[#E2E5F0] rounded-xl p-4 flex flex-col justify-between gap-2"
          >
            <div className="flex items-start justify-between gap-1">
              <span className="text-xs font-medium text-[#5A5D76] leading-snug">{kpi.label}</span>
              <InfoTooltip
                metricKey={kpi.metricKey}
                title={kpi.tooltipTitle}
                description={kpi.value === 'N/A' ? 'Not enough data' : kpi.tooltipDesc}
              />
            </div>
            <div
              className="text-xl font-bold font-mono-nums text-[#1F1B3A]"
              title={kpi.value === 'N/A' ? 'Not enough data' : undefined}
            >
              {kpi.value}
            </div>
            <div className="text-[11px] text-[#5A5D76] truncate">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-8 text-center space-y-3">
          <p className="text-base font-semibold text-[#1F1B3A]">
            No posts recorded in this date range ({startDate} to {endDate})
          </p>
          <p className="text-sm text-[#5A5D76]">
            Add posts manually or import a CSV/XLSX export to see engagement trends and platform comparisons.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('data')}
            className="px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-sm font-medium hover:bg-[#2d2852] cursor-pointer"
          >
            Add or import posts
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3 lg:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold font-display text-[#1F1B3A]">
                Engagement Rate Over Time (%)
              </h2>
              <span className="text-xs text-[#5A5D76]">
                {filteredPosts.length} posts in range
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#5A5D76' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#5A5D76' }} unit="%" />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="er"
                    name="Engagement Rate (%)"
                    stroke="#2EC4B6"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#1F1B3A' }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3 lg:col-span-1">
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">
              Avg ER by Platform (%)
            </h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={platformData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                  <XAxis dataKey="platform" tick={{ fontSize: 12, fill: '#5A5D76' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#5A5D76' }} unit="%" />
                  <Tooltip />
                  <Bar dataKey="avgER" name="Avg ER (%)" fill="#1F1B3A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3 lg:col-span-2">
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">
              Avg ER by Content Format (%)
            </h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={formatData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                  <XAxis dataKey="format" tick={{ fontSize: 12, fill: '#5A5D76' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#5A5D76' }} unit="%" />
                  <Tooltip />
                  <Bar dataKey="avgER" name="Avg ER (%)" fill="#FF6B4A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Top 3, Needs Attention, Latest Recommendation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">Top 3 posts</h2>
          {top3.length === 0 ? (
            <p className="text-sm text-[#5A5D76]">Not enough engagement data yet.</p>
          ) : (
            <ul className="divide-y divide-[#E2E5F0]">
              {top3.map(({ post, er }) => (
                <li key={post.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-[#5A5D76]">
                    <span>
                      {post.platform} · {post.format} · {post.date}
                    </span>
                    <span className="font-mono-nums font-semibold text-[#2EC4B6]">
                      {formatPct(er.value)}
                    </span>
                  </div>
                  <p className="text-sm text-[#1F1B3A] line-clamp-2">
                    {post.caption || '(No caption)'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#FF6B4A]" />
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">Needs attention</h2>
          </div>
          {needsAttention.length === 0 ? (
            <p className="text-sm text-[#5A5D76]">Not enough engagement data yet.</p>
          ) : (
            <ul className="divide-y divide-[#E2E5F0]">
              {needsAttention.map(({ post, er }) => (
                <li key={post.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-[#5A5D76]">
                    <span>
                      {post.platform} · {post.format} · {post.date}
                    </span>
                    <span className="font-mono-nums font-semibold text-[#FF6B4A]">
                      {formatPct(er.value)}
                    </span>
                  </div>
                  <p className="text-sm text-[#1F1B3A] line-clamp-2">
                    {post.caption || '(No caption)'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display text-[#1F1B3A]">
                Latest recommendation
              </h2>
              <span className="text-xs font-medium text-[#5A5D76]">
                Data sufficiency: <strong className="text-[#1F1B3A]">{advisor.sufficiency}</strong>
              </span>
            </div>

            {advisor.recommendations[0] && (
              <div className="p-3.5 rounded-lg bg-[#F4F5FA] space-y-1.5">
                <div className="text-sm font-bold text-[#1F1B3A]">
                  Focus on {advisor.recommendations[0].platform}{' '}
                  {advisor.recommendations[0].format} ({advisor.recommendations[0].recommendedFrequency})
                </div>
                <p className="text-xs text-[#5A5D76] leading-relaxed">
                  {advisor.recommendations[0].reason}
                </p>
              </div>
            )}

            {aiExplanation && (
              <div className="p-3 rounded-lg bg-[#2EC4B6]/10 border border-[#2EC4B6]/30 text-xs text-[#1F1B3A] leading-relaxed">
                <span className="font-semibold block mb-1">Plain-English summary:</span>
                {aiExplanation}
              </div>
            )}

            <p className="text-[11px] text-[#5A5D76]">Guidance only. Results are not guaranteed.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('advisor')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer"
            >
              Open Advisor
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            {aiAvailable && (
              <button
                type="button"
                onClick={handleExplainDashboard}
                disabled={explaining}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FF6B4A]" />
                {explaining ? 'Explaining...' : 'Explain in simple words'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
