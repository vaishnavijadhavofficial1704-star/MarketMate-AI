import * as XLSX from 'xlsx';
import { ContentFormat, MarketingPost, Platform } from '../types/marketing';

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Record<string, unknown>[];
}

export type PostColumnField =
  | 'date'
  | 'hour'
  | 'platform'
  | 'format'
  | 'caption'
  | 'hashtags'
  | 'likes'
  | 'comments'
  | 'shares'
  | 'saves'
  | 'views'
  | 'reach'
  | 'impressions'
  | 'linkClicks'
  | 'followersAtPost';

export const POST_FIELD_LABELS: Record<PostColumnField, string> = {
  date: 'Date (YYYY-MM-DD) *',
  hour: 'Hour (0–23)',
  platform: 'Platform (Instagram/LinkedIn/Facebook) *',
  format: 'Format (Reel/Carousel/Image/Video/Text/Story) *',
  caption: 'Caption',
  hashtags: 'Hashtags',
  likes: 'Likes *',
  comments: 'Comments *',
  shares: 'Shares',
  saves: 'Saves',
  views: 'Views',
  reach: 'Reach',
  impressions: 'Impressions',
  linkClicks: 'Link Clicks',
  followersAtPost: 'Followers at Post',
};

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheet> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded file contains no readable worksheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const headerSet = new Set<string>();
  rows.forEach((r) => Object.keys(r).forEach((k) => headerSet.add(k)));
  return {
    headers: Array.from(headerSet),
    rows,
  };
}

export function autoGuessColumnMapping(headers: string[]): Partial<Record<PostColumnField, string>> {
  const mapping: Partial<Record<PostColumnField, string>> = {};
  const normalized = headers.map((h) => ({ raw: h, norm: h.toLowerCase().replace(/[^a-z0-9]/g, '') }));

  const matchers: Record<PostColumnField, string[]> = {
    date: ['date', 'postedat', 'postdate', 'publishdate', 'day'],
    hour: ['hour', 'timehour', 'posthour'],
    platform: ['platform', 'channel', 'network', 'socialnetwork'],
    format: ['format', 'type', 'posttype', 'mediatype', 'contentformat'],
    caption: ['caption', 'text', 'copy', 'description', 'message'],
    hashtags: ['hashtags', 'tags'],
    likes: ['likes', 'reactions'],
    comments: ['comments', 'replies'],
    shares: ['shares', 'reposts', 'retweets'],
    saves: ['saves', 'bookmarks'],
    views: ['views', 'videoviews', 'plays'],
    reach: ['reach', 'accountsreached'],
    impressions: ['impressions'],
    linkClicks: ['linkclicks', 'clicks', 'websiteclicks'],
    followersAtPost: ['followers', 'followersatpost', 'followercount'],
  };

  (Object.keys(matchers) as PostColumnField[]).forEach((field) => {
    const candidates = matchers[field];
    const exact = normalized.find((h) => candidates.includes(h.norm));
    if (exact) {
      mapping[field] = exact.raw;
    } else {
      const partial = normalized.find((h) => candidates.some((c) => h.norm.includes(c)));
      if (partial) mapping[field] = partial.raw;
    }
  });

  return mapping;
}

function parseNullableNum(val: unknown): number | null {
  if (val === '' || val === null || val === undefined) return null;
  const cleaned = String(val).replace(/,/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) return null;
  return num;
}

function normalizeDate(val: unknown): string | null {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val ?? '').trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function normalizePlatform(val: unknown): Platform {
  const s = String(val ?? '').toLowerCase();
  if (s.includes('link')) return 'LinkedIn';
  if (s.includes('face') || s === 'fb') return 'Facebook';
  return 'Instagram';
}

function normalizeFormat(val: unknown): ContentFormat {
  const s = String(val ?? '').toLowerCase();
  if (s.includes('reel')) return 'Reel';
  if (s.includes('car')) return 'Carousel';
  if (s.includes('vid')) return 'Video';
  if (s.includes('stor')) return 'Story';
  if (s.includes('text') || s.includes('article')) return 'Text';
  return 'Image';
}

export function parseHashtags(val: unknown): string[] {
  const str = String(val ?? '').trim();
  if (!str) return [];
  return str
    .split(/[\s,;|]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .slice(0, 30);
}

export function mapRowsToPosts(
  rows: Record<string, unknown>[],
  mapping: Partial<Record<PostColumnField, string>>,
  ownerId: string,
  companyId: string
): Omit<MarketingPost, 'id'>[] {
  const results: Omit<MarketingPost, 'id'>[] = [];
  for (const row of rows) {
    const dateVal = mapping.date ? normalizeDate(row[mapping.date]) : null;
    if (!dateVal) continue;

    const likes = mapping.likes ? (parseNullableNum(row[mapping.likes]) ?? 0) : 0;
    const comments = mapping.comments ? (parseNullableNum(row[mapping.comments]) ?? 0) : 0;
    const shares = mapping.shares ? parseNullableNum(row[mapping.shares]) : null;
    const saves = mapping.saves ? parseNullableNum(row[mapping.saves]) : null;
    const views = mapping.views ? parseNullableNum(row[mapping.views]) : null;
    const reach = mapping.reach ? parseNullableNum(row[mapping.reach]) : null;
    const impressions = mapping.impressions ? parseNullableNum(row[mapping.impressions]) : null;
    const linkClicks = mapping.linkClicks ? parseNullableNum(row[mapping.linkClicks]) : null;
    const followersAtPost = mapping.followersAtPost ? parseNullableNum(row[mapping.followersAtPost]) : null;
    const rawHour = mapping.hour ? parseNullableNum(row[mapping.hour]) : null;
    const hour = rawHour != null && rawHour >= 0 && rawHour <= 23 ? Math.floor(rawHour) : null;

    const isPublicOnly = reach == null && impressions == null && saves == null && shares == null;

    results.push({
      ownerId,
      companyId,
      date: dateVal,
      hour,
      platform: mapping.platform ? normalizePlatform(row[mapping.platform]) : 'Instagram',
      format: mapping.format ? normalizeFormat(row[mapping.format]) : 'Image',
      caption: mapping.caption ? String(row[mapping.caption] ?? '').slice(0, 3000) : '',
      hashtags: mapping.hashtags ? parseHashtags(row[mapping.hashtags]) : [],
      likes,
      comments,
      shares,
      saves,
      views,
      reach,
      impressions,
      linkClicks,
      followersAtPost,
      isPublicOnly,
    });
  }
  return results;
}

export function downloadPostTemplate() {
  const headers = [
    'date',
    'hour',
    'platform',
    'format',
    'caption',
    'hashtags',
    'likes',
    'comments',
    'shares',
    'saves',
    'views',
    'reach',
    'impressions',
    'linkClicks',
    'followersAtPost',
  ];
  const sampleRow1 = [
    '2026-11-25',
    '10',
    'LinkedIn',
    'Carousel',
    '5 cloud cost mistakes startups make. Learn more via link.',
    '#CloudOps #SaaS #DevOps',
    '142',
    '18',
    '24',
    '39',
    '3200',
    '2800',
    '3500',
    '95',
    '5400',
  ];
  const sampleRow2 = [
    '2026-11-27',
    '18',
    'Instagram',
    'Reel',
    'Quick 45s demo of our new dashboard.',
    '#ProductDemo #TechStartup',
    '260',
    '21',
    '',
    '',
    '',
    '',
    '',
    '',
    '5420',
  ];
  const csvContent = [headers, sampleRow1, sampleRow2]
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'marketmate_posts_template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPostsToCSV(posts: MarketingPost[], filename = 'marketmate_posts_export.csv') {
  const headers = [
    'Date',
    'Hour',
    'Platform',
    'Format',
    'Caption',
    'Hashtags',
    'Likes',
    'Comments',
    'Shares',
    'Saves',
    'Views',
    'Reach',
    'Impressions',
    'Link Clicks',
    'Followers at Post',
    'Public Only',
  ];
  const rows = posts.map((p) => [
    p.date,
    p.hour ?? '',
    p.platform,
    p.format,
    p.caption,
    p.hashtags.join(' '),
    p.likes,
    p.comments,
    p.shares ?? '',
    p.saves ?? '',
    p.views ?? '',
    p.reach ?? '',
    p.impressions ?? '',
    p.linkClicks ?? '',
    p.followersAtPost ?? '',
    p.isPublicOnly ? 'Yes' : 'No',
  ]);
  const csvContent = [headers, ...rows]
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPostsToExcel(posts: MarketingPost[], filename = 'marketmate_posts_export.xlsx') {
  const rows = posts.map((p) => ({
    Date: p.date,
    Hour: p.hour ?? '',
    Platform: p.platform,
    Format: p.format,
    Caption: p.caption,
    Hashtags: p.hashtags.join(' '),
    Likes: p.likes,
    Comments: p.comments,
    Shares: p.shares ?? '',
    Saves: p.saves ?? '',
    Views: p.views ?? '',
    Reach: p.reach ?? '',
    Impressions: p.impressions ?? '',
    'Link Clicks': p.linkClicks ?? '',
    'Followers at Post': p.followersAtPost ?? '',
    'Public Only': p.isPublicOnly ? 'Yes' : 'No',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Posts');
  XLSX.writeFile(wb, filename);
}
