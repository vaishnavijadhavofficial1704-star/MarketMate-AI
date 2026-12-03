import { Campaign, MarketingPost } from '../types/marketing';

export interface MetricGlossaryEntry {
  key: string;
  name: string;
  plainEnglish: string;
  formula: string;
}

export const METRIC_GLOSSARY: Record<string, MetricGlossaryEntry> = {
  reach: {
    key: 'reach',
    name: 'Reach',
    plainEnglish: 'How many unique people saw your post or campaign.',
    formula: 'Entered directly from platform insights.',
  },
  impressions: {
    key: 'impressions',
    name: 'Impressions',
    plainEnglish: 'Total number of times your content was displayed on screens.',
    formula: 'Entered directly from platform insights (includes repeat views).',
  },
  interactions: {
    key: 'interactions',
    name: 'Interactions',
    plainEnglish: 'Total actions people took on a post.',
    formula: 'Likes + Comments + Shares + Saves',
  },
  engagementRate: {
    key: 'engagementRate',
    name: 'Engagement Rate (ER)',
    plainEnglish: 'Share of people who saw a post and interacted with it.',
    formula: 'Interactions / Reach × 100 (or (Likes + Comments) / Followers × 100 for public-only data)',
  },
  erByFollowers: {
    key: 'erByFollowers',
    name: 'ER by followers',
    plainEnglish: 'Public engagement rate when private Reach data is unavailable.',
    formula: '(Likes + Comments) / Followers × 100',
  },
  ctr: {
    key: 'ctr',
    name: 'Click-Through Rate (CTR)',
    plainEnglish: 'Percentage of views that resulted in a link click.',
    formula: 'Clicks / Impressions × 100',
  },
  conversionRate: {
    key: 'conversionRate',
    name: 'Conversion Rate',
    plainEnglish: 'Percentage of link clicks that turned into a goal action (signup, purchase, inquiry).',
    formula: 'Conversions / Clicks × 100',
  },
  cpc: {
    key: 'cpc',
    name: 'Cost Per Click (CPC)',
    plainEnglish: 'Average amount spent for each link click.',
    formula: 'Spend / Clicks',
  },
  costPerConversion: {
    key: 'costPerConversion',
    name: 'Cost Per Conversion',
    plainEnglish: 'Average amount spent to get one completed conversion.',
    formula: 'Spend / Conversions',
  },
  roi: {
    key: 'roi',
    name: 'Return on Investment (ROI)',
    plainEnglish: 'Net profit percentage earned compared to what you spent.',
    formula: '(Revenue − Spend) / Spend × 100',
  },
  postingFrequency: {
    key: 'postingFrequency',
    name: 'Posting Frequency',
    plainEnglish: 'Average number of posts published per week in the selected period.',
    formula: 'Posts in range / (Days in range / 7)',
  },
  leads: {
    key: 'leads',
    name: 'Leads',
    plainEnglish: 'Potential customers who shared contact info or booked a demo.',
    formula: 'Sum of leads recorded across campaigns.',
  },
};

export function calcInteractions(post: MarketingPost): number {
  if (post.isPublicOnly) {
    return (post.likes || 0) + (post.comments || 0);
  }
  return (post.likes || 0) + (post.comments || 0) + (post.shares ?? 0) + (post.saves ?? 0);
}

export interface EngagementRateResult {
  value: number | null;
  mode: 'reach' | 'followers' | 'none';
  label: string;
  formula: string;
}

export function calcEngagementRate(
  post: MarketingPost,
  companyFollowers: number
): EngagementRateResult {
  if (!post.isPublicOnly && post.reach != null && post.reach > 0) {
    const interactions = calcInteractions(post);
    return {
      value: (interactions / post.reach) * 100,
      mode: 'reach',
      label: 'Engagement Rate',
      formula: 'Interactions / Reach × 100',
    };
  }

  const followers = post.followersAtPost != null && post.followersAtPost > 0
    ? post.followersAtPost
    : companyFollowers > 0
      ? companyFollowers
      : null;

  if (followers != null && followers > 0) {
    const publicInteractions = (post.likes || 0) + (post.comments || 0);
    return {
      value: (publicInteractions / followers) * 100,
      mode: 'followers',
      label: 'ER by followers',
      formula: '(Likes + Comments) / Followers × 100',
    };
  }

  return {
    value: null,
    mode: 'none',
    label: 'Engagement Rate',
    formula: 'Not enough data',
  };
}

export function calcCTR(clicks: number | null | undefined, impressions: number | null | undefined): number | null {
  if (clicks == null || impressions == null || impressions <= 0) return null;
  return (clicks / impressions) * 100;
}

export function calcConversionRate(
  conversions: number | null | undefined,
  clicks: number | null | undefined
): number | null {
  if (conversions == null || clicks == null || clicks <= 0) return null;
  return (conversions / clicks) * 100;
}

export function calcCPC(spend: number | null | undefined, clicks: number | null | undefined): number | null {
  if (spend == null || clicks == null || clicks <= 0) return null;
  return spend / clicks;
}

export function calcCostPerConversion(
  spend: number | null | undefined,
  conversions: number | null | undefined
): number | null {
  if (spend == null || conversions == null || conversions <= 0) return null;
  return spend / conversions;
}

export function calcROI(revenue: number | null | undefined, spend: number | null | undefined): number | null {
  if (revenue == null || spend == null || spend <= 0) return null;
  return ((revenue - spend) / spend) * 100;
}

export function calcPostingFrequency(postsCount: number, daysCount: number): number | null {
  if (daysCount <= 0 || postsCount <= 0) return null;
  return postsCount / (daysCount / 7);
}

export function aggregatePostMetrics(posts: MarketingPost[], companyFollowers: number) {
  let totalReach = 0;
  let hasReach = false;
  let totalImpressions = 0;
  let hasImpressions = false;
  let totalClicks = 0;
  let hasClicks = false;
  let totalInteractions = 0;
  let erSum = 0;
  let erCount = 0;
  let erReachCount = 0;
  let erFollowersCount = 0;

  for (const post of posts) {
    totalInteractions += calcInteractions(post);
    if (post.reach != null && post.reach >= 0) {
      totalReach += post.reach;
      hasReach = true;
    }
    if (post.impressions != null && post.impressions >= 0) {
      totalImpressions += post.impressions;
      hasImpressions = true;
    }
    if (post.linkClicks != null && post.linkClicks >= 0) {
      totalClicks += post.linkClicks;
      hasClicks = true;
    }
    const er = calcEngagementRate(post, companyFollowers);
    if (er.value != null) {
      erSum += er.value;
      erCount += 1;
      if (er.mode === 'reach') erReachCount += 1;
      if (er.mode === 'followers') erFollowersCount += 1;
    }
  }

  const avgER = erCount > 0 ? erSum / erCount : null;
  const erMode: 'reach' | 'followers' | 'mixed' | 'none' =
    erCount === 0
      ? 'none'
      : erReachCount > 0 && erFollowersCount > 0
        ? 'mixed'
        : erReachCount > 0
          ? 'reach'
          : 'followers';

  const postCTR = hasClicks && hasImpressions && totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : null;

  return {
    totalReach: hasReach ? totalReach : null,
    totalImpressions: hasImpressions ? totalImpressions : null,
    totalClicks: hasClicks ? totalClicks : null,
    totalInteractions,
    avgER,
    erMode,
    postCTR,
  };
}

export function aggregateCampaignMetrics(campaigns: Campaign[]) {
  if (campaigns.length === 0) {
    return {
      totalPlanned: null,
      totalSpend: null,
      totalImpressions: null,
      totalClicks: null,
      totalLeads: null,
      totalConversions: null,
      totalRevenue: null,
      ctr: null,
      conversionRate: null,
      cpc: null,
      costPerConversion: null,
      roi: null,
    };
  }

  let totalPlanned = 0;
  let totalSpend = 0;
  let totalImpressions = 0;
  let hasImpressions = false;
  let totalClicks = 0;
  let hasClicks = false;
  let totalLeads = 0;
  let hasLeads = false;
  let totalConversions = 0;
  let hasConversions = false;
  let totalRevenue = 0;
  let hasRevenue = false;

  for (const c of campaigns) {
    totalPlanned += c.plannedBudget || 0;
    totalSpend += c.actualSpend || 0;
    if (c.impressions != null) {
      totalImpressions += c.impressions;
      hasImpressions = true;
    }
    if (c.clicks != null) {
      totalClicks += c.clicks;
      hasClicks = true;
    }
    if (c.leads != null) {
      totalLeads += c.leads;
      hasLeads = true;
    }
    if (c.conversions != null) {
      totalConversions += c.conversions;
      hasConversions = true;
    }
    if (c.revenue != null) {
      totalRevenue += c.revenue;
      hasRevenue = true;
    }
  }

  return {
    totalPlanned,
    totalSpend,
    totalImpressions: hasImpressions ? totalImpressions : null,
    totalClicks: hasClicks ? totalClicks : null,
    totalLeads: hasLeads ? totalLeads : null,
    totalConversions: hasConversions ? totalConversions : null,
    totalRevenue: hasRevenue ? totalRevenue : null,
    ctr: calcCTR(hasClicks ? totalClicks : null, hasImpressions ? totalImpressions : null),
    conversionRate: calcConversionRate(hasConversions ? totalConversions : null, hasClicks ? totalClicks : null),
    cpc: calcCPC(totalSpend, hasClicks ? totalClicks : null),
    costPerConversion: calcCostPerConversion(totalSpend, hasConversions ? totalConversions : null),
    roi: calcROI(hasRevenue ? totalRevenue : null, totalSpend),
  };
}

export function formatPct(val: number | null | undefined, decimals = 2): string {
  if (val == null || Number.isNaN(val) || !Number.isFinite(val)) return 'N/A';
  return `${val.toFixed(decimals)}%`;
}

export function formatINR(val: number | null | undefined, decimals = 0): string {
  if (val == null || Number.isNaN(val) || !Number.isFinite(val)) return 'N/A';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function formatNum(val: number | null | undefined, decimals = 0): string {
  if (val == null || Number.isNaN(val) || !Number.isFinite(val)) return 'N/A';
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const s = new Date(`${startDate}T00:00:00Z`).getTime();
  const e = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

export function getDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}
