import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import { Upload, MessageSquarePlus, Trash2, AlertCircle } from 'lucide-react';
import { Company, FeedbackItem, Platform, Sentiment, SentimentLexicon } from '../types/marketing';
import { classifyComment, getTopRecurringWords } from '../utils/sentiment';
import { getTodayStr } from '../utils/calculations';
import { parseSpreadsheetFile } from '../utils/csvAndExcel';
import { PageHeader } from '../components/ui/PageHeader';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface FeedbackPageProps {
  company: Company;
  feedback: FeedbackItem[];
  lexicon: SentimentLexicon;
  onSaveBulkFeedback: (items: Omit<FeedbackItem, 'id' | 'ownerId' | 'companyId'>[]) => Promise<number>;
  onDeleteFeedback: (id: string) => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const SENTIMENT_COLORS: Record<Sentiment, string> = {
  Positive: '#2EC4B6',
  Neutral: '#5A5D76',
  Negative: '#FF6B4A',
};

export const FeedbackPage: React.FC<FeedbackPageProps> = ({
  company,
  feedback,
  lexicon,
  onSaveBulkFeedback,
  onDeleteFeedback,
  onToast,
}) => {
  const [rawText, setRawText] = useState('');
  const [platform, setPlatform] = useState<Platform | 'Other'>('Instagram');
  const [date, setDate] = useState(getTodayStr());
  const [filterSentiment, setFilterSentiment] = useState<'All' | Sentiment>('All');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FeedbackItem | null>(null);

  const counts = useMemo(() => {
    const c = { Positive: 0, Neutral: 0, Negative: 0 };
    for (const item of feedback) {
      c[item.sentiment] += 1;
    }
    return c;
  }, [feedback]);

  const donutData = useMemo(
    () =>
      (['Positive', 'Neutral', 'Negative'] as Sentiment[])
        .map((s) => ({ name: s, value: counts[s], color: SENTIMENT_COLORS[s] }))
        .filter((d) => d.value > 0),
    [counts]
  );

  const topWords = useMemo(
    () => getTopRecurringWords(feedback.map((f) => f.text), 12),
    [feedback]
  );

  const filteredFeedback = useMemo(
    () =>
      feedback.filter((f) =>
        filterSentiment === 'All' ? true : f.sentiment === filterSentiment
      ),
    [feedback, filterSentiment]
  );

  const handleAnalyzePaste = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      onToast('error', 'Paste at least one customer comment (one per line).');
      return;
    }

    setSaving(true);
    try {
      const items = lines.map((line) => {
        const res = classifyComment(line, lexicon);
        return {
          text: line.slice(0, 1500),
          platform,
          date,
          sentiment: res.sentiment,
          matchedKeywords: res.matchedKeywords,
        };
      });
      const count = await onSaveBulkFeedback(items);
      onToast('success', `Classified and saved ${count} comment${count === 1 ? '' : 's'}.`);
      setRawText('');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save comments.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let lines: string[] = [];
      if (file.name.toLowerCase().endsWith('.txt')) {
        const text = await file.text();
        lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
      } else {
        const parsed = await parseSpreadsheetFile(file);
        const commentCol =
          parsed.headers.find((h) => /comment|text|feedback|review|message/i.test(h)) ||
          parsed.headers[0];
        if (commentCol) {
          lines = parsed.rows
            .map((r) => String(r[commentCol] ?? '').trim())
            .filter(Boolean);
        }
      }

      if (lines.length === 0) {
        onToast('error', 'No comments found in the uploaded file.');
        return;
      }

      const items = lines.map((line) => {
        const res = classifyComment(line, lexicon);
        return {
          text: line.slice(0, 1500),
          platform,
          date,
          sentiment: res.sentiment,
          matchedKeywords: res.matchedKeywords,
        };
      });
      const count = await onSaveBulkFeedback(items);
      onToast('success', `Imported and classified ${count} comments.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to read comments file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feedback Analyzer"
        description="Paste or import customer comments to spot sentiment trends and recurring topics."
        howToTip="Paste one comment per line or upload a CSV/TXT file. Comments are classified using a transparent keyword list that you can customize in Settings."
      />

      <div className="p-3.5 rounded-xl bg-white border border-[#E2E5F0] flex items-center gap-2.5 text-xs text-[#5A5D76]">
        <AlertCircle className="w-4 h-4 text-[#FF6B4A] shrink-0" />
        <span>
          Classification may be inaccurate. Read important comments yourself. (Keywords are editable in Settings.)
        </span>
      </div>

      {/* Paste / Import Form */}
      <form
        onSubmit={handleAnalyzePaste}
        className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Add comments for {company.name}
          </h2>
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import CSV / TXT
            <input
              type="file"
              accept=".txt,.csv,.xlsx,.xls"
              onChange={handleFileImport}
              className="sr-only"
            />
          </label>
        </div>

        <textarea
          rows={4}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Paste customer comments here (one comment per line)..."
          className="w-full px-3 py-2.5 rounded-lg border border-[#E2E5F0] text-sm"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform | 'Other')}
              aria-label="Feedback platform"
              className="px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs bg-white"
            >
              <option value="Instagram">Instagram</option>
              <option value="LinkedIn">LinkedIn</option>
              <option value="Facebook">Facebook</option>
              <option value="Other">Other</option>
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Feedback date"
              className="px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs font-mono-nums"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] disabled:opacity-60 cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4" />
            {saving ? 'Analyzing...' : 'Classify & save comments'}
          </button>
        </div>
      </form>

      {/* Summary Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Sentiment Breakdown
          </h2>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-lg bg-[#2EC4B6]/10">
              <div className="text-lg font-bold font-mono-nums text-[#0f6b63]">
                {counts.Positive}
              </div>
              <div className="text-[11px] text-[#5A5D76]">Positive</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F4F5FA]">
              <div className="text-lg font-bold font-mono-nums text-[#1F1B3A]">
                {counts.Neutral}
              </div>
              <div className="text-[11px] text-[#5A5D76]">Neutral</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FF6B4A]/10">
              <div className="text-lg font-bold font-mono-nums text-[#9e2b14]">
                {counts.Negative}
              </div>
              <div className="text-[11px] text-[#5A5D76]">Negative</div>
            </div>
          </div>

          {donutData.length === 0 ? (
            <p className="text-xs text-[#5A5D76] py-10 text-center">
              No comments analyzed yet.
            </p>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={72}
                  >
                    {donutData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3 lg:col-span-2">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Top Recurring Words
          </h2>
          {topWords.length === 0 ? (
            <p className="text-sm text-[#5A5D76] py-8 text-center">
              Add comments to see frequently repeated customer themes.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {topWords.map((w) => (
                <div
                  key={w.word}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border border-[#E2E5F0] bg-[#F9FAFD] text-xs"
                >
                  <span className="font-medium text-[#1F1B3A] truncate">{w.word}</span>
                  <span className="font-mono-nums font-semibold text-[#5A5D76]">{w.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Comments List */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Comments ({filteredFeedback.length})
          </h2>
          <div className="flex items-center gap-1 p-1 bg-[#F4F5FA] rounded-lg border border-[#E2E5F0]">
            {(['All', 'Positive', 'Neutral', 'Negative'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilterSentiment(s)}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  filterSentiment === s ? 'bg-white text-[#1F1B3A] shadow-sm' : 'text-[#5A5D76]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {filteredFeedback.length === 0 ? (
          <p className="text-sm text-[#5A5D76] py-6 text-center">
            No comments match this filter.
          </p>
        ) : (
          <ul className="divide-y divide-[#E2E5F0]">
            {filteredFeedback.map((item) => (
              <li key={item.id} className="py-3 flex items-start justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A5D76]">
                    <span
                      className="font-semibold"
                      style={{ color: SENTIMENT_COLORS[item.sentiment] }}
                    >
                      {item.sentiment}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-nums">{item.date}</span>
                    {item.matchedKeywords.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Matched: {item.matchedKeywords.join(', ')}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-[#1F1B3A]">{item.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  aria-label="Delete comment"
                  className="p-1.5 text-[#5A5D76] hover:text-[#FF6B4A] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete comment?"
        description="This permanently removes the comment from this company's feedback analysis."
        confirmLabel="Delete comment"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await onDeleteFeedback(deleteTarget.id);
            onToast('success', 'Comment deleted.');
          } catch (err) {
            onToast('error', err instanceof Error ? err.message : 'Unable to delete comment.');
          } finally {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
