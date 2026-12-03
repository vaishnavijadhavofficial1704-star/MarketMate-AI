import React, { useState } from 'react';
import {
  Download,
  Upload,
  Plus,
  Pencil,
  Trash2,
  Search,
  Check,
  FileSpreadsheet,
} from 'lucide-react';
import { Company, ContentFormat, MarketingPost, Platform } from '../types/marketing';
import {
  autoGuessColumnMapping,
  downloadPostTemplate,
  exportPostsToCSV,
  mapRowsToPosts,
  parseHashtags,
  parseSpreadsheetFile,
  POST_FIELD_LABELS,
  PostColumnField,
} from '../utils/csvAndExcel';
import { calcEngagementRate, formatNum, formatPct, getTodayStr } from '../utils/calculations';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PageHeader } from '../components/ui/PageHeader';

interface DataEntryPageProps {
  company: Company;
  posts: MarketingPost[];
  onSavePost: (
    post: Omit<MarketingPost, 'id' | 'ownerId' | 'companyId'> & { id?: string }
  ) => Promise<void>;
  onSaveBulkPosts: (posts: Omit<MarketingPost, 'id' | 'ownerId' | 'companyId'>[]) => Promise<number>;
  onDeletePost: (postId: string) => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const PLATFORMS: Platform[] = ['Instagram', 'LinkedIn', 'Facebook'];
const FORMATS: ContentFormat[] = ['Reel', 'Carousel', 'Image', 'Video', 'Text', 'Story'];

export const DataEntryPage: React.FC<DataEntryPageProps> = ({
  company,
  posts,
  onSavePost,
  onSaveBulkPosts,
  onDeletePost,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'manual' | 'import'>('manual');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MarketingPost | null>(null);

  // Manual form state
  const [date, setDate] = useState(getTodayStr());
  const [hour, setHour] = useState('10');
  const [platform, setPlatform] = useState<Platform>('Instagram');
  const [format, setFormat] = useState<ContentFormat>('Reel');
  const [caption, setCaption] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [isPublicOnly, setIsPublicOnly] = useState(false);
  const [likes, setLikes] = useState('0');
  const [comments, setComments] = useState('0');
  const [shares, setShares] = useState('');
  const [saves, setSaves] = useState('');
  const [views, setViews] = useState('');
  const [reach, setReach] = useState('');
  const [impressions, setImpressions] = useState('');
  const [linkClicks, setLinkClicks] = useState('');
  const [followersAtPost, setFollowersAtPost] = useState(
    company.followersCount > 0 ? String(company.followersCount) : ''
  );
  const [saving, setSaving] = useState(false);

  // CSV/XLSX Import state
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<PostColumnField, string>>>({});
  const [importing, setImporting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setDate(getTodayStr());
    setHour('10');
    setPlatform('Instagram');
    setFormat('Reel');
    setCaption('');
    setHashtagsText('');
    setIsPublicOnly(false);
    setLikes('0');
    setComments('0');
    setShares('');
    setSaves('');
    setViews('');
    setReach('');
    setImpressions('');
    setLinkClicks('');
    setFollowersAtPost(company.followersCount > 0 ? String(company.followersCount) : '');
  };

  const loadForEdit = (p: MarketingPost) => {
    setActiveTab('manual');
    setEditingId(p.id);
    setDate(p.date);
    setHour(p.hour != null ? String(p.hour) : '');
    setPlatform(p.platform);
    setFormat(p.format);
    setCaption(p.caption);
    setHashtagsText(p.hashtags.join(' '));
    setIsPublicOnly(p.isPublicOnly);
    setLikes(String(p.likes));
    setComments(String(p.comments));
    setShares(p.shares != null ? String(p.shares) : '');
    setSaves(p.saves != null ? String(p.saves) : '');
    setViews(p.views != null ? String(p.views) : '');
    setReach(p.reach != null ? String(p.reach) : '');
    setImpressions(p.impressions != null ? String(p.impressions) : '');
    setLinkClicks(p.linkClicks != null ? String(p.linkClicks) : '');
    setFollowersAtPost(p.followersAtPost != null ? String(p.followersAtPost) : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const parseOpt = (val: string): number | null => {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isNaN(n) || n < 0 ? null : n;
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      onToast('error', 'Please enter a valid post date.');
      return;
    }
    const likesNum = Number(likes);
    const commentsNum = Number(comments);
    if (Number.isNaN(likesNum) || likesNum < 0 || Number.isNaN(commentsNum) || commentsNum < 0) {
      onToast('error', 'Likes and comments must be 0 or higher.');
      return;
    }

    const hourParsed = parseOpt(hour);
    const cleanHour = hourParsed != null && hourParsed >= 0 && hourParsed <= 23 ? Math.floor(hourParsed) : null;

    setSaving(true);
    try {
      await onSavePost({
        id: editingId || undefined,
        date,
        hour: cleanHour,
        platform,
        format,
        caption: caption.trim(),
        hashtags: parseHashtags(hashtagsText),
        likes: likesNum,
        comments: commentsNum,
        shares: isPublicOnly ? null : parseOpt(shares),
        saves: isPublicOnly ? null : parseOpt(saves),
        views: isPublicOnly ? null : parseOpt(views),
        reach: isPublicOnly ? null : parseOpt(reach),
        impressions: isPublicOnly ? null : parseOpt(impressions),
        linkClicks: isPublicOnly ? null : parseOpt(linkClicks),
        followersAtPost: parseOpt(followersAtPost),
        isPublicOnly,
      });
      onToast('success', editingId ? 'Post updated.' : 'Post added to workspace.');
      resetForm();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save post.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        onToast('error', 'No rows found in this file.');
        return;
      }
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setMapping(autoGuessColumnMapping(parsed.headers));
      onToast('info', `Loaded ${parsed.rows.length} rows. Review column mapping below.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not read CSV/XLSX file.');
    } finally {
      e.target.value = '';
    }
  };

  const previewMapped = rawRows.length > 0
    ? mapRowsToPosts(rawRows, mapping, company.ownerId, company.id)
    : [];

  const handleConfirmImport = async () => {
    if (previewMapped.length === 0) {
      onToast('error', 'No valid rows with dates could be mapped. Check your Date column.');
      return;
    }
    setImporting(true);
    try {
      const count = await onSaveBulkPosts(previewMapped);
      onToast('success', `Imported ${count} posts successfully.`);
      setHeaders([]);
      setRawRows([]);
      setMapping({});
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const filteredPosts = posts.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.caption.toLowerCase().includes(q) ||
      p.platform.toLowerCase().includes(q) ||
      p.format.toLowerCase().includes(q) ||
      p.date.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Entry & Import"
        description="Log posts manually or import CSV/XLSX exports from your social platforms."
        howToTip="Enter your real numbers here. If you are analysing a public account without private insights (no Reach or Impressions), turn on 'Public data only'—MarketMate AI automatically calculates ER by followers instead."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadPostTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              CSV template
            </button>
            {posts.length > 0 && (
              <button
                type="button"
                onClick={() => exportPostsToCSV(posts, `${company.name.replace(/\s+/g, '_')}_posts.csv`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            )}
          </div>
        }
      />

      {/* Mode Switcher */}
      <div className="inline-flex p-1 bg-white border border-[#E2E5F0] rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('manual')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            activeTab === 'manual' ? 'bg-[#1F1B3A] text-white' : 'text-[#5A5D76] hover:text-[#1F1B3A]'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          {editingId ? 'Edit Post' : 'Manual Entry'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            activeTab === 'import' ? 'bg-[#1F1B3A] text-white' : 'text-[#5A5D76] hover:text-[#1F1B3A]'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          Import CSV / XLSX
        </button>
      </div>

      {activeTab === 'manual' ? (
        <form
          onSubmit={handleSaveManual}
          className="bg-white border border-[#E2E5F0] rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E5F0]">
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">
              {editingId ? 'Edit post record' : 'Add a published post'}
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1B3A] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublicOnly}
                onChange={(e) => setIsPublicOnly(e.target.checked)}
                className="rounded border-[#E2E5F0] text-[#1F1B3A]"
              />
              Public data only (likes, comments, followers — no private reach)
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Date *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Post hour (0–23, optional)
              </label>
              <input
                type="number"
                min="0"
                max="23"
                value={hour}
                onChange={(e) => setHour(e.target.value)}
                placeholder="e.g. 14"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Platform *</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm bg-white"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Format *</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ContentFormat)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm bg-white"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Caption</label>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Paste the post caption..."
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Hashtags (space or comma separated)
              </label>
              <textarea
                rows={2}
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                placeholder="#CloudOps #SaaS #DevOps"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Likes *</label>
              <input
                type="number"
                min="0"
                value={likes}
                onChange={(e) => setLikes(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Comments *</label>
              <input
                type="number"
                min="0"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Followers at post
              </label>
              <input
                type="number"
                min="0"
                value={followersAtPost}
                onChange={(e) => setFollowersAtPost(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
              />
            </div>

            {!isPublicOnly && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Shares</label>
                  <input
                    type="number"
                    min="0"
                    value={shares}
                    onChange={(e) => setShares(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Saves</label>
                  <input
                    type="number"
                    min="0"
                    value={saves}
                    onChange={(e) => setSaves(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Views</label>
                  <input
                    type="number"
                    min="0"
                    value={views}
                    onChange={(e) => setViews(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Reach</label>
                  <input
                    type="number"
                    min="0"
                    value={reach}
                    onChange={(e) => setReach(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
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
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Link clicks</label>
                  <input
                    type="number"
                    min="0"
                    value={linkClicks}
                    onChange={(e) => setLinkClicks(e.target.value)}
                    placeholder="N/A if blank"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 rounded-lg border border-[#E2E5F0] text-sm font-medium text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer"
              >
                Cancel edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#1F1B3A] text-white text-sm font-semibold hover:bg-[#2d2852] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Save post'}
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold font-display text-[#1F1B3A]">
                Import CSV or Excel (.xlsx / .xls)
              </h2>
              <p className="text-xs text-[#5A5D76]">
                Upload a spreadsheet, verify the column mapping, and preview rows before saving.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
              Choose CSV / XLSX file
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          {headers.length > 0 && (
            <div className="space-y-5 pt-4 border-t border-[#E2E5F0]">
              <div>
                <h3 className="text-sm font-bold text-[#1F1B3A] mb-3">1. Map spreadsheet columns</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(Object.keys(POST_FIELD_LABELS) as PostColumnField[]).map((field) => (
                    <div key={field} className="space-y-1">
                      <label className="block text-xs font-medium text-[#5A5D76]">
                        {POST_FIELD_LABELS[field]}
                      </label>
                      <select
                        value={mapping[field] || ''}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [field]: e.target.value || undefined,
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs bg-white"
                      >
                        <option value="">-- Not mapped --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-[#1F1B3A]">
                    2. Preview ({previewMapped.length} valid rows ready)
                  </h3>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={importing || previewMapped.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2EC4B6] text-[#1F1B3A] text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    {importing ? 'Importing...' : `Import ${previewMapped.length} posts`}
                  </button>
                </div>

                <div className="overflow-x-auto border border-[#E2E5F0] rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F4F5FA] text-[#5A5D76]">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Platform</th>
                        <th className="px-3 py-2">Format</th>
                        <th className="px-3 py-2">Caption</th>
                        <th className="px-3 py-2 text-right">Likes</th>
                        <th className="px-3 py-2 text-right">Comments</th>
                        <th className="px-3 py-2 text-right">Reach</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E5F0]">
                      {previewMapped.slice(0, 8).map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-mono-nums">{row.date}</td>
                          <td className="px-3 py-2">{row.platform}</td>
                          <td className="px-3 py-2">{row.format}</td>
                          <td className="px-3 py-2 max-w-xs truncate">{row.caption || '—'}</td>
                          <td className="px-3 py-2 text-right font-mono-nums">{row.likes}</td>
                          <td className="px-3 py-2 text-right font-mono-nums">{row.comments}</td>
                          <td className="px-3 py-2 text-right font-mono-nums">
                            {row.reach != null ? row.reach : 'N/A'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Logged Posts Table */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Recorded posts ({posts.length})
          </h2>
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-[#5A5D76] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search caption, platform, date..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs"
            />
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <p className="text-sm text-[#5A5D76] py-6 text-center">
            {posts.length === 0
              ? 'No posts recorded for this company yet. Use the form above or import a spreadsheet.'
              : 'No posts match your search.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E5F0] text-[#5A5D76]">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Platform / Format</th>
                  <th className="py-2.5 px-3">Caption</th>
                  <th className="py-2.5 px-3 text-right">Likes</th>
                  <th className="py-2.5 px-3 text-right">Comments</th>
                  <th className="py-2.5 px-3 text-right">Reach</th>
                  <th className="py-2.5 px-3 text-right">ER</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5F0]">
                {filteredPosts.map((p) => {
                  const er = calcEngagementRate(p, company.followersCount);
                  return (
                    <tr key={p.id} className="hover:bg-[#F9FAFD]">
                      <td className="py-2.5 px-3 font-mono-nums whitespace-nowrap">{p.date}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {p.platform} · {p.format}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs truncate">
                        {p.caption || '(No caption)'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">{formatNum(p.likes)}</td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">
                        {formatNum(p.comments)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums">
                        {formatNum(p.reach)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-nums font-semibold">
                        {formatPct(er.value)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => loadForEdit(p)}
                          aria-label="Edit post"
                          className="p-1 text-[#5A5D76] hover:text-[#1F1B3A] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          aria-label="Delete post"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete post?"
        description="This permanently removes the post record and updates your dashboard metrics."
        confirmLabel="Delete post"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await onDeletePost(deleteTarget.id);
            onToast('success', 'Post deleted.');
          } catch (err) {
            onToast('error', err instanceof Error ? err.message : 'Unable to delete post.');
          } finally {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
