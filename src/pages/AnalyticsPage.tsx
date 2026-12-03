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
  ScatterChart,
  Scatter,
} from 'recharts';
import { Download, Search, ArrowUpDown } from 'lucide-react';
import { Company, MarketingPost } from '../types/marketing';
import {
  calcEngagementRate,
  calcInteractions,
  calcPostingFrequency,
  daysBetweenInclusive,
  formatNum,
  formatPct,
} from '../utils/calculations';
import { exportPostsToCSV } from '../utils/csvAndExcel';
import { PageHeader } from '../components/ui/PageHeader';
import { InfoTooltip } from '../components/ui/InfoTooltip';

interface AnalyticsPageProps {
  company: Company;
  posts: MarketingPost[];
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PIE_COLORS = ['#1F1B3A', '#FF6B4A', '#2EC4B6', '#5A5D76', '#8B8EA8', '#F59E0B'];

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ company, posts }) => {
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'er' | 'reach' | 'interactions'>('er');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const filteredPosts = useMemo(
    () => posts.filter((p) => (platformFilter === 'All' ? true : p.platform === platformFilter)),
    [posts, platformFilter]
  );

  const postingFrequency = useMemo(() => {
    if (filteredPosts.length < 2) return null;
    const dates = filteredPosts.map((p) => p.date).sort();
    const days = daysBetweenInclusive(dates[0], dates[dates.length - 1]);
    return calcPostingFrequency(filteredPosts.length, Math.max(7, days));
  }, [filteredPosts]);

  const byPlatform = useMemo(() => {
    const map = new Map<string, { erSum: number; erCount: number; reachSum: number; reachCount: number; count: number }>();
    for (const p of filteredPosts) {
      const cur = map.get(p.platform) || { erSum: 0, erCount: 0, reachSum: 0, reachCount: 0, count: 0 };
      cur.count += 1;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value != null) {
        cur.erSum += er.value;
        cur.erCount += 1;
      }
      if (p.reach != null) {
        cur.reachSum += p.reach;
        cur.reachCount += 1;
      }
      map.set(p.platform, cur);
    }
    return Array.from(map.entries()).map(([name, v]) => ({
      name,
      avgER: v.erCount > 0 ? Number((v.erSum / v.erCount).toFixed(2)) : 0,
      avgReach: v.reachCount > 0 ? Math.round(v.reachSum / v.reachCount) : 0,
      count: v.count,
    }));
  }, [filteredPosts, company.followersCount]);

  const byFormat = useMemo(() => {
    const map = new Map<string, { erSum: number; erCount: number; count: number }>();
    for (const p of filteredPosts) {
      const cur = map.get(p.format) || { erSum: 0, erCount: 0, count: 0 };
      cur.count += 1;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value != null) {
        cur.erSum += er.value;
        cur.erCount += 1;
      }
      map.set(p.format, cur);
    }
    return Array.from(map.entries()).map(([name, v]) => ({
      name,
      avgER: v.erCount > 0 ? Number((v.erSum / v.erCount).toFixed(2)) : 0,
      count: v.count,
    }));
  }, [filteredPosts, company.followersCount]);

  const byWeekday = useMemo(() => {
    const map = new Map<number, { erSum: number; erCount: number; count: number }>();
    for (const p of filteredPosts) {
      const d = new Date(`${p.date}T00:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const wd = d.getDay();
      const cur = map.get(wd) || { erSum: 0, erCount: 0, count: 0 };
      cur.count += 1;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value != null) {
        cur.erSum += er.value;
        cur.erCount += 1;
      }
      map.set(wd, cur);
    }
    return WEEKDAYS.map((day, idx) => {
      const v = map.get(idx);
      return {
        day,
        avgER: v && v.erCount > 0 ? Number((v.erSum / v.erCount).toFixed(2)) : 0,
        posts: v?.count || 0,
      };
    });
  }, [filteredPosts, company.followersCount]);

  const byHour = useMemo(() => {
    const map = new Map<number, { erSum: number; erCount: number }>();
    for (const p of filteredPosts) {
      if (p.hour == null) continue;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value == null) continue;
      const cur = map.get(p.hour) || { erSum: 0, erCount: 0 };
      cur.erSum += er.value;
      cur.erCount += 1;
      map.set(p.hour, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([hour, v]) => ({
        hour: `${hour}:00`,
        avgER: Number((v.erSum / v.erCount).toFixed(2)),
      }));
  }, [filteredPosts, company.followersCount]);

  const hashtagScatter = useMemo(() => {
    return filteredPosts
      .map((p) => {
        const er = calcEngagementRate(p, company.followersCount);
        return {
          hashtags: p.hashtags.length,
          captionLength: p.caption.length,
          er: er.value != null ? Number(er.value.toFixed(2)) : null,
        };
      })
      .filter((x) => x.er != null);
  }, [filteredPosts, company.followersCount]);

  const sortedPosts = useMemo(() => {
    const rows = filteredPosts
      .filter((p) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          p.caption.toLowerCase().includes(q) ||
          p.platform.toLowerCase().includes(q) ||
          p.format.toLowerCase().includes(q)
        );
      })
      .map((p) => ({
        post: p,
        er: calcEngagementRate(p, company.followersCount),
        interactions: calcInteractions(p),
      }));

    rows.sort((a, b) => {
      let diff = 0;
      if (sortBy === 'date') diff = a.post.date.localeCompare(b.post.date);
      else if (sortBy === 'er') diff = (a.er.value ?? -1) - (b.er.value ?? -1);
      else if (sortBy === 'reach') diff = (a.post.reach ?? -1) - (b.post.reach ?? -1);
      else diff = a.interactions - b.interactions;
      return sortDir === 'asc' ? diff : -diff;
    });
    return rows;
  }, [filteredPosts, search, sortBy, sortDir, company.followersCount]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Compare platforms, formats, posting days, hours, hashtags, and caption lengths."
        howToTip="Filter by platform at the top right, or click table column headers to sort from highest to lowest performing posts. Use 'Download CSV' to export the analysed table."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              aria-label="Filter analytics by platform"
              className="px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-medium"
            >
              <option value="All">All platforms</option>
              <option value="Instagram">Instagram</option>
              <option value="LinkedIn">LinkedIn</option>
              <option value="Facebook">Facebook</option>
            </select>
            {filteredPosts.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  exportPostsToCSV(
                    filteredPosts,
                    `${company.name.replace(/\s+/g, '_')}_analytics.csv`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Download CSV
              </button>
            )}
          </div>
        }
      />

      {filteredPosts.length === 0 ? (
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-10 text-center text-sm text-[#5A5D76]">
          No posts found for this filter. Add or import posts in Data Entry & Import to unlock deep analytics.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#5A5D76]">
                <span>Posts analysed</span>
              </div>
              <div className="text-2xl font-bold font-mono-nums text-[#1F1B3A]">
                {filteredPosts.length}
              </div>
            </div>
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#5A5D76]">
                <span>Posting frequency</span>
                <InfoTooltip metricKey="postingFrequency" />
              </div>
              <div className="text-2xl font-bold font-mono-nums text-[#1F1B3A]">
                {postingFrequency != null ? `${formatNum(postingFrequency, 1)} / week` : 'N/A'}
              </div>
            </div>
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-4 space-y-1">
              <div className="text-xs text-[#5A5D76]">Avg hashtags per post</div>
              <div className="text-2xl font-bold font-mono-nums text-[#1F1B3A]">
                {formatNum(
                  filteredPosts.reduce((s, p) => s + p.hashtags.length, 0) / filteredPosts.length,
                  1
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold font-display text-[#1F1B3A]">
                Platform Avg ER (%)
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byPlatform}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A5D76' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#5A5D76' }} unit="%" />
                    <Tooltip />
                    <Bar dataKey="avgER" name="Avg ER (%)" fill="#1F1B3A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold font-display text-[#1F1B3A]">
                Format Avg ER (%)
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byFormat}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A5D76' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#5A5D76' }} unit="%" />
                    <Tooltip />
                    <Bar dataKey="avgER" name="Avg ER (%)" fill="#2EC4B6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold font-display text-[#1F1B3A]">
                Content Mix (Posts by Format)
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={byFormat}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={78}
                      label={(entry) => `${entry.name} (${entry.value})`}
                    >
                      {byFormat.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold font-display text-[#1F1B3A]">
                Weekday Comparison (Avg ER %)
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byWeekday}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#5A5D76' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#5A5D76' }} unit="%" />
                    <Tooltip />
                    <Bar dataKey="avgER" name="Avg ER (%)" fill="#FF6B4A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold font-display text-[#1F1B3A]">
                Posting Hour Comparison (Avg ER %)
              </h2>
              {byHour.length === 0 ? (
                <p className="text-xs text-[#5A5D76] py-16 text-center">
                  No posting hours recorded yet. Add hour (0–23) on posts to see hourly performance.
                </p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byHour}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                      <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#5A5D76' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#5A5D76' }} unit="%" />
                      <Tooltip />
                      <Bar dataKey="avgER" name="Avg ER (%)" fill="#1F1B3A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold font-display text-[#1F1B3A]">
                Hashtag Count vs Engagement Rate (%)
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                    <XAxis type="number" dataKey="hashtags" name="Hashtags" tick={{ fontSize: 11 }} />
                    <YAxis type="number" dataKey="er" name="ER (%)" unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter data={hashtagScatter} fill="#2EC4B6" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold font-display text-[#1F1B3A]">
                Caption Length (chars) vs Engagement Rate (%)
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E5F0" />
                    <XAxis type="number" dataKey="captionLength" name="Characters" tick={{ fontSize: 11 }} />
                    <YAxis type="number" dataKey="er" name="ER (%)" unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter data={hashtagScatter} fill="#FF6B4A" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Sortable & Searchable Posts Table */}
          <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold font-display text-[#1F1B3A]">
                Top & Bottom Posts Comparison
              </h2>
              <div className="relative max-w-xs w-full">
                <Search className="w-4 h-4 text-[#5A5D76] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter posts..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E5F0] text-[#5A5D76]">
                  <tr>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('date')}
                        className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        Date <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Platform / Format</th>
                    <th className="py-2.5 px-3">Caption</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('reach')}
                        className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        Reach <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('interactions')}
                        className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        Interactions <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('er')}
                        className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        ER <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5F0]">
                  {sortedPosts.map(({ post, er, interactions }) => (
                    <tr key={post.id} className="hover:bg-[#F9FAFD]">
                      <td className="py-2.5 px-3 font-mono-nums whitespace-nowrap">{post.date}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {post.platform} · {post.format}
                      </td>
                      <td className="py-2.5 px-3 max-w-sm truncate">
                        {post.caption || '(No caption)'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">
                        {formatNum(post.reach)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">
                        {formatNum(interactions)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums font-semibold text-[#1F1B3A]">
                        {formatPct(er.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
