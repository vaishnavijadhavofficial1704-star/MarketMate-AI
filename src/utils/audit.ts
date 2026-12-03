import { Company, ContentFormat, MarketingPost, Platform } from '../types/marketing';
import {
  aggregatePostMetrics,
  calcPostingFrequency,
  daysBetweenInclusive,
  formatNum,
  formatPct,
  getDateDaysAgo,
  getTodayStr,
} from './calculations';

export interface AuditRuleScore {
  category: string;
  score: number;
  maxScore: number;
  rule: string;
  finding: string;
}

export interface AuditBreakdown {
  totalScore: number;
  maxScore: 100;
  categories: AuditRuleScore[];
  bestFormat: { format: ContentFormat; avgER: number } | null;
  bestPlatform: { platform: Platform; avgER: number } | null;
  avgHashtagCount: number | null;
  ctaSharePct: number | null;
  postingFrequencyPerWeek: number | null;
}

const CTA_PATTERNS = [
  'link in bio',
  'learn more',
  'sign up',
  'register',
  'book a',
  'book now',
  'dm us',
  'comment',
  'download',
  'try free',
  'get started',
  'visit',
  'read more',
  'click',
  '?',
];

export function hasCallToAction(caption: string): boolean {
  const lower = caption.toLowerCase();
  return CTA_PATTERNS.some((p) => lower.includes(p));
}

export function computeAccountAudit(company: Company, posts: MarketingPost[]): AuditBreakdown {
  // 1. Profile Completeness (25 pts: 5 pts each)
  const checks = [
    company.auditHasBio,
    company.auditHasLink,
    company.auditHasHighlights,
    company.auditHasContact,
    company.auditConsistentBranding,
  ];
  const passedChecks = checks.filter(Boolean).length;
  const profileScore = passedChecks * 5;

  // 2. Posting Consistency (20 pts: based on last 30 days frequency; target >= 3/wk)
  const start30 = getDateDaysAgo(29);
  const today = getTodayStr();
  const recentPosts = posts.filter((p) => p.date >= start30 && p.date <= today);
  const days = daysBetweenInclusive(start30, today);
  const freq = calcPostingFrequency(recentPosts.length, days);
  let consistencyScore = 0;
  if (freq != null) {
    if (freq >= 3) consistencyScore = 20;
    else if (freq >= 2) consistencyScore = 15;
    else if (freq >= 1) consistencyScore = 10;
    else if (freq > 0) consistencyScore = 5;
  }

  // 3. Content Mix Variety (15 pts: unique formats + unique platforms)
  const uniqueFormats = new Set(posts.map((p) => p.format));
  const uniquePlatforms = new Set(posts.map((p) => p.platform));
  let mixScore = 0;
  if (posts.length > 0) {
    const formatPts = Math.min(uniqueFormats.size * 3, 9);
    const platformPts = Math.min(uniquePlatforms.size * 2, 6);
    mixScore = formatPts + platformPts;
  }

  // 4. Engagement Quality (20 pts: based on average ER across posts)
  const agg = aggregatePostMetrics(posts, company.followersCount);
  let erScore = 0;
  if (agg.avgER != null) {
    if (agg.avgER >= 5) erScore = 20;
    else if (agg.avgER >= 3) erScore = 16;
    else if (agg.avgER >= 1.5) erScore = 12;
    else if (agg.avgER >= 0.5) erScore = 8;
    else erScore = 4;
  }

  // 5. Hashtag & CTA Use (20 pts: 10 pts hashtags + 10 pts CTA)
  let avgHashtags: number | null = null;
  let ctaShare: number | null = null;
  let hashtagPts = 0;
  let ctaPts = 0;

  if (posts.length > 0) {
    const totalTags = posts.reduce((sum, p) => sum + p.hashtags.length, 0);
    avgHashtags = totalTags / posts.length;
    if (avgHashtags >= 3 && avgHashtags <= 12) hashtagPts = 10;
    else if (avgHashtags >= 1 && avgHashtags <= 18) hashtagPts = 6;
    else if (avgHashtags > 0) hashtagPts = 3;

    const ctaCount = posts.filter((p) => hasCallToAction(p.caption)).length;
    ctaShare = (ctaCount / posts.length) * 100;
    if (ctaShare >= 60) ctaPts = 10;
    else if (ctaShare >= 35) ctaPts = 7;
    else if (ctaShare > 0) ctaPts = 4;
  }

  // Best format & platform
  const formatPerf = new Map<ContentFormat, { sum: number; count: number }>();
  const platformPerf = new Map<Platform, { sum: number; count: number }>();
  for (const p of posts) {
    const er = aggregatePostMetrics([p], company.followersCount).avgER;
    if (er == null) continue;
    const fp = formatPerf.get(p.format) || { sum: 0, count: 0 };
    formatPerf.set(p.format, { sum: fp.sum + er, count: fp.count + 1 });

    const pp = platformPerf.get(p.platform) || { sum: 0, count: 0 };
    platformPerf.set(p.platform, { sum: pp.sum + er, count: pp.count + 1 });
  }

  let bestFormat: AuditBreakdown['bestFormat'] = null;
  formatPerf.forEach((v, k) => {
    const avg = v.sum / v.count;
    if (!bestFormat || avg > bestFormat.avgER) bestFormat = { format: k, avgER: avg };
  });

  let bestPlatform: AuditBreakdown['bestPlatform'] = null;
  platformPerf.forEach((v, k) => {
    const avg = v.sum / v.count;
    if (!bestPlatform || avg > bestPlatform.avgER) bestPlatform = { platform: k, avgER: avg };
  });

  const categories: AuditRuleScore[] = [
    {
      category: 'Profile Completeness',
      score: profileScore,
      maxScore: 25,
      rule: '5 points for each completed item: Bio, Link, Highlights, Contact info, Consistent branding.',
      finding: `${passedChecks} of 5 profile checklist items completed.`,
    },
    {
      category: 'Posting Consistency',
      score: consistencyScore,
      maxScore: 20,
      rule: '3+ posts/week = 20 pts, 2+/wk = 15 pts, 1+/wk = 10 pts, <1/wk = 5 pts (last 30 days).',
      finding:
        freq != null
          ? `${formatNum(freq, 1)} posts/week across the last 30 days (${recentPosts.length} posts).`
          : 'Not enough data (0 posts in the last 30 days).',
    },
    {
      category: 'Content Mix Variety',
      score: mixScore,
      maxScore: 15,
      rule: '3 pts per unique format (max 9) + 2 pts per active platform (max 6).',
      finding:
        posts.length > 0
          ? `${uniqueFormats.size} content format(s) across ${uniquePlatforms.size} platform(s).`
          : 'Not enough data (no posts logged yet).',
    },
    {
      category: 'Engagement Quality',
      score: erScore,
      maxScore: 20,
      rule: 'Avg ER >=5% = 20 pts, >=3% = 16 pts, >=1.5% = 12 pts, >=0.5% = 8 pts, <0.5% = 4 pts.',
      finding:
        agg.avgER != null
          ? `Average engagement rate is ${formatPct(agg.avgER)} across ${posts.length} posts.`
          : 'Not enough data (missing Reach and Followers).',
    },
    {
      category: 'Hashtag & Call-to-Action Use',
      score: hashtagPts + ctaPts,
      maxScore: 20,
      rule: '10 pts for 3–12 hashtags/post + 10 pts if >=60% of captions include a clear CTA.',
      finding:
        posts.length > 0
          ? `Avg ${formatNum(avgHashtags, 1)} hashtags/post; ${formatPct(ctaShare, 0)} of posts include a CTA.`
          : 'Not enough data (no posts logged yet).',
    },
  ];

  const totalScore = categories.reduce((sum, c) => sum + c.score, 0);

  return {
    totalScore,
    maxScore: 100,
    categories,
    bestFormat,
    bestPlatform,
    avgHashtagCount: avgHashtags,
    ctaSharePct: ctaShare,
    postingFrequencyPerWeek: freq,
  };
}
