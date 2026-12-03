import {
  Campaign,
  ContentFormat,
  DataSufficiency,
  MarketingGoal,
  MarketingPost,
  Platform,
} from '../types/marketing';
import {
  calcCPC,
  calcCostPerConversion,
  calcCTR,
  calcConversionRate,
  calcEngagementRate,
  calcROI,
  formatINR,
  formatNum,
  formatPct,
} from './calculations';

export interface AdvisorRecommendation {
  rank: number;
  platform: Platform;
  format: ContentFormat;
  isGeneralSuggestion: boolean;
  recommendedFrequency: string;
  recommendedPostingTime: string;
  reason: string;
  metricsSummary: string;
  score: number;
  estimatedMonthlyCostInr: number | null;
}

export interface BaselineSuggestion {
  platform: Platform;
  format: ContentFormat;
  avgEngagementRate: number | null;
  postCount: number;
  reason: string;
}

export interface AdvisorOutput {
  goal: MarketingGoal;
  budgetInr: number;
  sufficiency: DataSufficiency;
  sufficiencyReason: string;
  postsCount: number;
  campaignsCount: number;
  recommendations: AdvisorRecommendation[];
  timingAdvice: {
    available: boolean;
    bestWeekday: string | null;
    bestHourLabel: string | null;
    explanation: string;
  };
  baselineComparison: BaselineSuggestion | null;
  weeklyChecklist: string[];
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function formatHour(hour: number): string {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:00 ${suffix}`;
}

export function computeDataSufficiency(postsCount: number, campaignsCount: number): {
  level: DataSufficiency;
  reason: string;
} {
  if (postsCount < 5) {
    return {
      level: 'Not enough',
      reason: `Only ${postsCount} post${postsCount === 1 ? '' : 's'} recorded. At least 5 posts are needed for data-backed ranking.`,
    };
  }
  if (postsCount <= 14) {
    return {
      level: 'Low',
      reason: `${postsCount} posts and ${campaignsCount} campaign${campaignsCount === 1 ? '' : 's'} recorded. Early trends are visible; add 15+ posts for stronger confidence.`,
    };
  }
  if (postsCount >= 30 && campaignsCount >= 2) {
    return {
      level: 'High',
      reason: `${postsCount} posts and ${campaignsCount} campaigns recorded. Strong sample size across content and paid metrics.`,
    };
  }
  return {
    level: 'Moderate',
    reason: `${postsCount} posts and ${campaignsCount} campaign${campaignsCount === 1 ? '' : 's'} recorded. Good baseline; 30+ posts and 2+ campaigns reach High confidence.`,
  };
}

function getGeneralBestPractices(goal: MarketingGoal, budgetInr: number): AdvisorRecommendation[] {
  const budgetNote =
    budgetInr <= 10000
      ? 'Zero-to-low paid spend: focus on organic reach and creator/founder posts.'
      : `Monthly budget of ${formatINR(budgetInr)} supports boosting top organic posts.`;

  if (goal === 'Awareness') {
    return [
      {
        rank: 1,
        platform: 'Instagram',
        format: 'Reel',
        isGeneralSuggestion: true,
        recommendedFrequency: '3 posts per week',
        recommendedPostingTime: 'Mid-morning or early evening (add 10+ posts to personalize)',
        reason: `General suggestion: Short-form Reels typically reach more non-followers for product explainers and behind-the-scenes clips. ${budgetNote}`,
        metricsSummary: 'Goal focus: Reach & Engagement Rate',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
      {
        rank: 2,
        platform: 'LinkedIn',
        format: 'Carousel',
        isGeneralSuggestion: true,
        recommendedFrequency: '2 posts per week',
        recommendedPostingTime: 'Weekday mornings (add 10+ posts to personalize)',
        reason: 'General suggestion: Document/slide carousels work well for IT buyers and founders who save checklists.',
        metricsSummary: 'Goal focus: Reach & Saves',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
      {
        rank: 3,
        platform: 'Facebook',
        format: 'Video',
        isGeneralSuggestion: true,
        recommendedFrequency: '1–2 posts per week',
        recommendedPostingTime: 'Afternoon (add 10+ posts to personalize)',
        reason: 'General suggestion: Short native videos help build steady brand familiarity across broader communities.',
        metricsSummary: 'Goal focus: Reach & Views',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
    ];
  }

  if (goal === 'Traffic') {
    return [
      {
        rank: 1,
        platform: 'LinkedIn',
        format: 'Text',
        isGeneralSuggestion: true,
        recommendedFrequency: '3 posts per week',
        recommendedPostingTime: 'Weekday mornings (add 10+ posts to personalize)',
        reason: `General suggestion: Clear problem-solution posts with a direct article or landing page link tend to drive higher CTR in IT B2B. ${budgetNote}`,
        metricsSummary: 'Goal focus: Clicks, CTR & CPC',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
      {
        rank: 2,
        platform: 'Instagram',
        format: 'Story',
        isGeneralSuggestion: true,
        recommendedFrequency: '4–5 stories per week',
        recommendedPostingTime: 'Lunchtime & evening (add 10+ posts to personalize)',
        reason: 'General suggestion: Stories include clickable link stickers that make website visits frictionless.',
        metricsSummary: 'Goal focus: Link Clicks',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
      {
        rank: 3,
        platform: 'Facebook',
        format: 'Image',
        isGeneralSuggestion: true,
        recommendedFrequency: '2 posts per week',
        recommendedPostingTime: 'Evenings (add 10+ posts to personalize)',
        reason: 'General suggestion: Clean visual cards paired with a short headline and link keep CPC predictable.',
        metricsSummary: 'Goal focus: CTR & CPC',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
    ];
  }

  if (goal === 'Leads') {
    return [
      {
        rank: 1,
        platform: 'LinkedIn',
        format: 'Carousel',
        isGeneralSuggestion: true,
        recommendedFrequency: '2–3 posts per week',
        recommendedPostingTime: 'Tuesday–Thursday mornings (add 10+ posts to personalize)',
        reason: `General suggestion: Case-study carousels and lead-magnet guides attract high-intent IT decision makers. ${budgetNote}`,
        metricsSummary: 'Goal focus: Conversion Rate & Cost per Conversion',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
      {
        rank: 2,
        platform: 'Instagram',
        format: 'Reel',
        isGeneralSuggestion: true,
        recommendedFrequency: '2–3 posts per week',
        recommendedPostingTime: 'Early evening (add 10+ posts to personalize)',
        reason: 'General suggestion: Quick demo Reels paired with a "DM DEMO" or bio-link CTA generate inbound inquiries.',
        metricsSummary: 'Goal focus: Leads & Inquiries',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
      {
        rank: 3,
        platform: 'Facebook',
        format: 'Image',
        isGeneralSuggestion: true,
        recommendedFrequency: '2 posts per week',
        recommendedPostingTime: 'Afternoons (add 10+ posts to personalize)',
        reason: 'General suggestion: Retargeting website visitors with clear webinar/trial offers supports lead capture.',
        metricsSummary: 'Goal focus: Cost per Lead',
        score: 0,
        estimatedMonthlyCostInr: 0,
      },
    ];
  }

  return [
    {
      rank: 1,
      platform: 'LinkedIn',
      format: 'Video',
      isGeneralSuggestion: true,
      recommendedFrequency: '2 posts per week',
      recommendedPostingTime: 'Tuesday–Thursday mornings (add 10+ posts to personalize)',
      reason: `General suggestion: Product walkthrough videos reduce buyer hesitation and drive higher-ROI conversions. ${budgetNote}`,
      metricsSummary: 'Goal focus: Conversions & ROI',
      score: 0,
      estimatedMonthlyCostInr: 0,
    },
    {
      rank: 2,
      platform: 'Instagram',
      format: 'Carousel',
      isGeneralSuggestion: true,
      recommendedFrequency: '2–3 posts per week',
      recommendedPostingTime: 'Early evening (add 10+ posts to personalize)',
      reason: 'General suggestion: Before/after results and customer proof carousels convert warm audiences effectively.',
      metricsSummary: 'Goal focus: Conversions & ROI',
      score: 0,
      estimatedMonthlyCostInr: 0,
    },
    {
      rank: 3,
      platform: 'Facebook',
      format: 'Video',
      isGeneralSuggestion: true,
      recommendedFrequency: '2 posts per week',
      recommendedPostingTime: 'Evenings (add 10+ posts to personalize)',
      reason: 'General suggestion: Retargeting trial users with social proof videos helps close pending signups.',
      metricsSummary: 'Goal focus: ROI',
      score: 0,
      estimatedMonthlyCostInr: 0,
    },
  ];
}

export function generateAdvisorOutput(params: {
  posts: MarketingPost[];
  campaigns: Campaign[];
  companyFollowers: number;
  goal: MarketingGoal;
  budgetInr: number;
}): AdvisorOutput {
  const { posts, campaigns, companyFollowers, goal, budgetInr } = params;
  const sufficiencyInfo = computeDataSufficiency(posts.length, campaigns.length);

  // Timing analysis (>= 10 posts gate)
  let timingAdvice: AdvisorOutput['timingAdvice'] = {
    available: false,
    bestWeekday: null,
    bestHourLabel: null,
    explanation: `Need at least 10 posts with engagement data to recommend specific days and hours (currently ${posts.length}).`,
  };

  if (posts.length >= 10) {
    const weekdayStats = new Map<number, { erSum: number; count: number }>();
    const hourStats = new Map<number, { erSum: number; count: number }>();

    for (const p of posts) {
      const er = calcEngagementRate(p, companyFollowers);
      if (er.value == null) continue;
      const d = new Date(`${p.date}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        const wd = d.getDay();
        const prev = weekdayStats.get(wd) || { erSum: 0, count: 0 };
        weekdayStats.set(wd, { erSum: prev.erSum + er.value, count: prev.count + 1 });
      }
      if (p.hour != null && p.hour >= 0 && p.hour <= 23) {
        const prevH = hourStats.get(p.hour) || { erSum: 0, count: 0 };
        hourStats.set(p.hour, { erSum: prevH.erSum + er.value, count: prevH.count + 1 });
      }
    }

    let bestWd: { day: string; avg: number; count: number } | null = null;
    weekdayStats.forEach((v, k) => {
      const avg = v.erSum / v.count;
      if (!bestWd || avg > bestWd.avg) {
        bestWd = { day: WEEKDAYS[k], avg, count: v.count };
      }
    });

    let bestHr: { hour: number; avg: number; count: number } | null = null;
    hourStats.forEach((v, k) => {
      const avg = v.erSum / v.count;
      if (!bestHr || avg > bestHr.avg) {
        bestHr = { hour: k, avg, count: v.count };
      }
    });

    if (bestWd) {
      const wdInfo = bestWd as { day: string; avg: number; count: number };
      const hrInfo = bestHr as { hour: number; avg: number; count: number } | null;
      timingAdvice = {
        available: true,
        bestWeekday: wdInfo.day,
        bestHourLabel: hrInfo ? formatHour(hrInfo.hour) : null,
        explanation: hrInfo
          ? `${wdInfo.day}s averaged ${formatPct(wdInfo.avg)} engagement across ${wdInfo.count} posts, and posts around ${formatHour(hrInfo.hour)} averaged ${formatPct(hrInfo.avg)}.`
          : `${wdInfo.day}s averaged ${formatPct(wdInfo.avg)} engagement across ${wdInfo.count} posts. Add posting hours to pinpoint the best time of day.`,
      };
    }
  }

  // Group posts by (platform, format)
  interface ComboStats {
    platform: Platform;
    format: ContentFormat;
    postCount: number;
    reachSum: number;
    reachCount: number;
    erSum: number;
    erCount: number;
    clicksSum: number;
    clicksCount: number;
    impressionsSum: number;
    impressionsCount: number;
  }

  const comboMap = new Map<string, ComboStats>();
  for (const p of posts) {
    const key = `${p.platform}::${p.format}`;
    const existing = comboMap.get(key) || {
      platform: p.platform,
      format: p.format,
      postCount: 0,
      reachSum: 0,
      reachCount: 0,
      erSum: 0,
      erCount: 0,
      clicksSum: 0,
      clicksCount: 0,
      impressionsSum: 0,
      impressionsCount: 0,
    };
    existing.postCount += 1;
    if (p.reach != null) {
      existing.reachSum += p.reach;
      existing.reachCount += 1;
    }
    const er = calcEngagementRate(p, companyFollowers);
    if (er.value != null) {
      existing.erSum += er.value;
      existing.erCount += 1;
    }
    if (p.linkClicks != null) {
      existing.clicksSum += p.linkClicks;
      existing.clicksCount += 1;
    }
    if (p.impressions != null) {
      existing.impressionsSum += p.impressions;
      existing.impressionsCount += 1;
    }
    comboMap.set(key, existing);
  }

  // Platform-level campaign stats
  interface PlatformCampaignStats {
    spendSum: number;
    count: number;
    impressionsSum: number;
    clicksSum: number;
    leadsSum: number;
    conversionsSum: number;
    revenueSum: number;
  }
  const platformCampMap = new Map<Platform, PlatformCampaignStats>();
  for (const c of campaigns) {
    const prev = platformCampMap.get(c.platform) || {
      spendSum: 0,
      count: 0,
      impressionsSum: 0,
      clicksSum: 0,
      leadsSum: 0,
      conversionsSum: 0,
      revenueSum: 0,
    };
    prev.spendSum += c.actualSpend || 0;
    prev.count += 1;
    prev.impressionsSum += c.impressions ?? 0;
    prev.clicksSum += c.clicks ?? 0;
    prev.leadsSum += c.leads ?? 0;
    prev.conversionsSum += c.conversions ?? 0;
    prev.revenueSum += c.revenue ?? 0;
    platformCampMap.set(c.platform, prev);
  }

  // Baseline comparison: highest average engagement only
  let baselineComparison: BaselineSuggestion | null = null;
  for (const combo of comboMap.values()) {
    if (combo.erCount === 0) continue;
    const avgER = combo.erSum / combo.erCount;
    if (!baselineComparison || (baselineComparison.avgEngagementRate ?? -1) < avgER) {
      baselineComparison = {
        platform: combo.platform,
        format: combo.format,
        avgEngagementRate: avgER,
        postCount: combo.postCount,
        reason: `If we ignored your goal (${goal}) and budget (${formatINR(budgetInr)}) and picked purely by highest average engagement rate, ${combo.platform} ${combo.format} leads at ${formatPct(avgER)} across ${combo.postCount} post${combo.postCount === 1 ? '' : 's'}.`,
      };
    }
  }

  // If < 5 posts: General suggestions
  if (posts.length < 5) {
    const general = getGeneralBestPractices(goal, budgetInr);
    return {
      goal,
      budgetInr,
      sufficiency: sufficiencyInfo.level,
      sufficiencyReason: sufficiencyInfo.reason,
      postsCount: posts.length,
      campaignsCount: campaigns.length,
      recommendations: general,
      timingAdvice,
      baselineComparison,
      weeklyChecklist: [
        `Log at least ${5 - posts.length} more posts in Data Entry so MarketMate AI can rank your own channels.`,
        `Publish 2–3 ${general[0].platform} ${general[0].format} posts focused on ${goal.toLowerCase()}.`,
        'Record reach, clicks, and campaign spend consistently at the end of the week.',
      ],
    };
  }

  // Score each combo using goal-linked metrics and budget filter
  const scored: AdvisorRecommendation[] = [];
  for (const combo of comboMap.values()) {
    const avgReach = combo.reachCount > 0 ? combo.reachSum / combo.reachCount : null;
    const avgER = combo.erCount > 0 ? combo.erSum / combo.erCount : null;
    const postCTR =
      combo.impressionsSum > 0 ? calcCTR(combo.clicksSum, combo.impressionsSum) : null;
    const avgClicks = combo.clicksCount > 0 ? combo.clicksSum / combo.clicksCount : null;

    const camp = platformCampMap.get(combo.platform);
    const typicalCost = camp && camp.count > 0 ? camp.spendSum / camp.count : 0;

    // Budget rule: remove options whose typical cost exceeds user's budget
    if (budgetInr > 0 && typicalCost > budgetInr) {
      continue;
    }
    if (budgetInr === 0 && typicalCost > 0) {
      // Zero budget excludes paid-heavy channels if an organic option exists
      // Keep organic calculation if posts exist, with estimatedMonthlyCostInr = 0
    }

    const campCTR = camp ? calcCTR(camp.clicksSum, camp.impressionsSum) : null;
    const campCPC = camp ? calcCPC(camp.spendSum, camp.clicksSum) : null;
    const campConvRate = camp ? calcConversionRate(camp.conversionsSum, camp.clicksSum) : null;
    const campCostPerConv = camp ? calcCostPerConversion(camp.spendSum, camp.conversionsSum) : null;
    const campROI = camp ? calcROI(camp.revenueSum, camp.spendSum) : null;

    let score = 0;
    let reason = '';
    let metricsSummary = '';

    if (goal === 'Awareness') {
      const reachScore = avgReach != null ? Math.min(avgReach / 100, 60) : 0;
      const erScore = avgER != null ? avgER * 8 : 0;
      score = reachScore + erScore;
      reason = `${combo.platform} ${combo.format} delivered ${avgReach != null ? `${formatNum(avgReach, 0)} avg reach` : 'N/A avg reach'} and ${formatPct(avgER)} avg engagement across ${combo.postCount} post${combo.postCount === 1 ? '' : 's'}.`;
      metricsSummary = `Avg Reach: ${formatNum(avgReach, 0)} · Avg ER: ${formatPct(avgER)}`;
    } else if (goal === 'Traffic') {
      const effectiveCTR = campCTR ?? postCTR;
      const clicksScore = avgClicks != null ? avgClicks * 1.5 : 0;
      const ctrScore = effectiveCTR != null ? effectiveCTR * 15 : 0;
      const cpcBonus = campCPC != null && campCPC > 0 ? Math.max(0, 30 - campCPC / 10) : 0;
      score = clicksScore + ctrScore + cpcBonus;
      reason = `${combo.platform} ${combo.format} generated ${avgClicks != null ? `${formatNum(avgClicks, 1)} avg link clicks/post` : 'N/A post clicks'}, ${formatPct(effectiveCTR)} CTR, and ${campCPC != null ? `${formatINR(campCPC, 0)} CPC` : 'N/A CPC'}.`;
      metricsSummary = `Avg Clicks: ${formatNum(avgClicks, 1)} · CTR: ${formatPct(effectiveCTR)} · CPC: ${formatINR(campCPC, 0)}`;
    } else if (goal === 'Leads') {
      const convScore = campConvRate != null ? campConvRate * 12 : 0;
      const cpcScore =
        campCostPerConv != null && campCostPerConv > 0 ? Math.max(0, 50 - campCostPerConv / 100) : 0;
      const leadBonus = camp ? camp.leadsSum * 1.2 : 0;
      const erFallback = avgER != null ? avgER * 3 : 0;
      score = convScore + cpcScore + leadBonus + erFallback;
      reason = camp
        ? `${combo.platform} campaigns produced ${formatNum(camp.leadsSum, 0)} leads with a ${formatPct(campConvRate)} conversion rate and ${formatINR(campCostPerConv, 0)} cost per conversion, paired with ${formatPct(avgER)} ER on ${combo.format}s.`
        : `${combo.platform} ${combo.format} has ${formatPct(avgER)} ER across ${combo.postCount} posts (add ${combo.platform} campaign lead & spend data to measure cost per conversion).`;
      metricsSummary = `Conv Rate: ${formatPct(campConvRate)} · Cost/Conv: ${formatINR(campCostPerConv, 0)}`;
    } else {
      // Conversions
      const roiScore = campROI != null ? Math.max(-20, Math.min(campROI / 3, 80)) : 0;
      const convCountScore = camp ? camp.conversionsSum * 2 : 0;
      const ctrFallback = postCTR != null ? postCTR * 5 : 0;
      score = roiScore + convCountScore + ctrFallback;
      reason = camp
        ? `${combo.platform} achieved ${formatNum(camp.conversionsSum, 0)} conversions and ${formatPct(campROI)} ROI across ${camp.count} campaign${camp.count === 1 ? '' : 's'}, supported by ${combo.postCount} ${combo.format} posts.`
        : `${combo.platform} ${combo.format} shows ${formatPct(postCTR)} CTR across ${combo.postCount} posts (log ${combo.platform} campaign revenue & conversions to calculate ROI).`;
      metricsSummary = `Conversions: ${camp ? formatNum(camp.conversionsSum, 0) : 'N/A'} · ROI: ${formatPct(campROI)}`;
    }

    const freq =
      combo.postCount >= 6
        ? '3 posts per week'
        : combo.postCount >= 3
          ? '2 posts per week'
          : '1–2 posts per week';

    const timeNote = timingAdvice.available
      ? `${timingAdvice.bestWeekday}${timingAdvice.bestHourLabel ? ` at ${timingAdvice.bestHourLabel}` : ''}`
      : 'Keep logging post hours (10+ posts needed)';

    scored.push({
      rank: 0,
      platform: combo.platform,
      format: combo.format,
      isGeneralSuggestion: false,
      recommendedFrequency: freq,
      recommendedPostingTime: timeNote,
      reason,
      metricsSummary,
      score,
      estimatedMonthlyCostInr: camp ? Math.round(typicalCost) : 0,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  let top3 = scored.slice(0, 3).map((item, idx) => ({ ...item, rank: idx + 1 }));

  if (top3.length === 0) {
    top3 = getGeneralBestPractices(goal, budgetInr);
  }

  const top = top3[0];
  const weeklyChecklist = [
    `Create 2–3 ${top.platform} ${top.format} pieces aligned with your ${goal} goal.`,
    timingAdvice.available
      ? `Schedule key posts on ${timingAdvice.bestWeekday}${timingAdvice.bestHourLabel ? ` around ${timingAdvice.bestHourLabel}` : ''}.`
      : `Log posting hours on at least ${Math.max(1, 10 - posts.length)} more posts to unlock personalized time-of-day advice.`,
    campaigns.length > 0
      ? `Keep campaign spend within ${formatINR(budgetInr)} and review CPC/ROI in Budget & Campaigns.`
      : 'Add at least 1 campaign in Budget & Campaigns to track CPC, cost per conversion, and ROI.',
    'Reply to recent audience comments and log 5+ comments in Feedback Analyzer.',
  ];

  return {
    goal,
    budgetInr,
    sufficiency: sufficiencyInfo.level,
    sufficiencyReason: sufficiencyInfo.reason,
    postsCount: posts.length,
    campaignsCount: campaigns.length,
    recommendations: top3,
    timingAdvice,
    baselineComparison,
    weeklyChecklist,
  };
}
