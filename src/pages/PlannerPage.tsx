import React, { useMemo, useState } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  Campaign,
  Company,
  ContentFormat,
  PlannerItem,
  PlannerStatus,
  Platform,
} from '../types/marketing';
import { improveCaptionWithAi } from '../services/ai';
import { parseHashtags } from '../utils/csvAndExcel';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PageHeader } from '../components/ui/PageHeader';

interface PlannerPageProps {
  company: Company;
  planner: PlannerItem[];
  campaigns: Campaign[];
  aiAvailable: boolean;
  onSaveItem: (
    item: Omit<PlannerItem, 'id' | 'ownerId' | 'companyId'> & { id?: string }
  ) => Promise<void>;
  onMoveItemDate: (itemId: string, newDate: string) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const PLATFORMS: Platform[] = ['Instagram', 'LinkedIn', 'Facebook'];
const FORMATS: ContentFormat[] = ['Reel', 'Carousel', 'Image', 'Video', 'Text', 'Story'];
const STATUSES: PlannerStatus[] = ['Draft', 'Planned', 'Published', 'Needs Review'];

const STATUS_CLASSES: Record<PlannerStatus, string> = {
  Draft: 'bg-slate-100 text-[#5A5D76] border-slate-200',
  Planned: 'bg-[#1F1B3A]/10 text-[#1F1B3A] border-[#1F1B3A]/20',
  Published: 'bg-[#2EC4B6]/15 text-[#0f6b63] border-[#2EC4B6]/40',
  'Needs Review': 'bg-[#FF6B4A]/15 text-[#9e2b14] border-[#FF6B4A]/40',
};

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getMondayOfWeek(ref: Date): Date {
  const d = new Date(ref);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export const PlannerPage: React.FC<PlannerPageProps> = ({
  company,
  planner,
  campaigns,
  aiAvailable,
  onSaveItem,
  onMoveItemDate,
  onDeleteItem,
  onToast,
}) => {
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [cursorDate, setCursorDate] = useState(new Date());
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PlannerItem | null>(null);
  const [date, setDate] = useState(toDateStr(new Date()));
  const [time, setTime] = useState('10:30');
  const [platform, setPlatform] = useState<Platform>('Instagram');
  const [format, setFormat] = useState<ContentFormat>('Carousel');
  const [topic, setTopic] = useState('');
  const [caption, setCaption] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [status, setStatus] = useState<PlannerStatus>('Planned');
  const [saving, setSaving] = useState(false);
  const [improving, setImproving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PlannerItem | null>(null);

  const visibleDays = useMemo(() => {
    if (viewMode === 'week') {
      const monday = getMondayOfWeek(cursorDate);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return { dateStr: toDateStr(d), dateObj: d, inCurrentMonth: true };
      });
    }

    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const start = getMondayOfWeek(first);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return {
        dateStr: toDateStr(d),
        dateObj: d,
        inCurrentMonth: d.getMonth() === month,
      };
    });
  }, [viewMode, cursorDate]);

  const filteredPlanner = useMemo(() => {
    return planner.filter((item) => {
      if (platformFilter !== 'All' && item.platform !== platformFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      return true;
    });
  }, [planner, platformFilter, statusFilter]);

  const openCreateModal = (defaultDate: string) => {
    setEditingItem(null);
    setDate(defaultDate);
    setTime('10:30');
    setPlatform('Instagram');
    setFormat('Carousel');
    setTopic('');
    setCaption('');
    setHashtagsText('');
    setCampaignId('');
    setStatus('Planned');
    setModalOpen(true);
  };

  const openEditModal = (item: PlannerItem) => {
    setEditingItem(item);
    setDate(item.date);
    setTime(item.time);
    setPlatform(item.platform);
    setFormat(item.format);
    setTopic(item.topic);
    setCaption(item.caption);
    setHashtagsText(item.hashtags.join(' '));
    setCampaignId(item.campaignId);
    setStatus(item.status);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      onToast('error', 'Please enter a content topic.');
      return;
    }
    setSaving(true);
    try {
      await onSaveItem({
        id: editingItem?.id,
        date,
        time,
        platform,
        format,
        topic: topic.trim(),
        caption: caption.trim(),
        hashtags: parseHashtags(hashtagsText),
        campaignId,
        status,
      });
      onToast('success', editingItem ? 'Calendar entry updated.' : 'Scheduled entry added.');
      setModalOpen(false);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleImproveCaption = async () => {
    setImproving(true);
    try {
      const improved = await improveCaptionWithAi({
        platform,
        format,
        topic,
        audience: company.targetAudience,
        draft: caption,
      });
      setCaption(improved);
      onToast('success', 'Caption improved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not improve caption.');
    } finally {
      setImproving(false);
    }
  };

  const handleCopyLastWeek = async () => {
    const monday = getMondayOfWeek(cursorDate);
    const prevMonday = new Date(monday);
    prevMonday.setDate(monday.getDate() - 7);
    const prevEnd = new Date(monday);
    prevEnd.setDate(monday.getDate() - 1);

    const prevStartStr = toDateStr(prevMonday);
    const prevEndStr = toDateStr(prevEnd);
    const lastWeekItems = planner.filter((i) => i.date >= prevStartStr && i.date <= prevEndStr);

    if (lastWeekItems.length === 0) {
      onToast('info', 'No entries found in the previous week to copy.');
      return;
    }

    let copied = 0;
    for (const item of lastWeekItems) {
      const d = new Date(`${item.date}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 7);
      const nextDate = d.toISOString().slice(0, 10);
      await onSaveItem({
        date: nextDate,
        time: item.time,
        platform: item.platform,
        format: item.format,
        topic: item.topic,
        caption: item.caption,
        hashtags: item.hashtags,
        campaignId: item.campaignId,
        status: 'Draft',
      });
      copied += 1;
    }
    onToast('success', `Copied ${copied} item${copied === 1 ? '' : 's'} into this week as Drafts.`);
  };

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setCursorDate(next);
  };

  const periodLabel =
    viewMode === 'week'
      ? `Week of ${visibleDays[0].dateStr}`
      : cursorDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Planner"
        description="Plan, filter, and drag-and-drop posts across your weekly or monthly calendar."
        howToTip="Click '+ New entry' or click any day cell to schedule a post. Drag any card onto another day to reschedule it immediately, or open a card to change its status (Draft, Planned, Published, Needs Review)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLastWeek}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy last week&apos;s plan
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(toDateStr(new Date()))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New entry
            </button>
          </div>
        }
      />

      {/* Toolbar */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex p-1 bg-[#F4F5FA] rounded-lg border border-[#E2E5F0]">
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                viewMode === 'week' ? 'bg-white text-[#1F1B3A] shadow-sm' : 'text-[#5A5D76]'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                viewMode === 'month' ? 'bg-white text-[#1F1B3A] shadow-sm' : 'text-[#5A5D76]'
              }`}
            >
              Monthly
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label="Previous period"
              className="p-1.5 rounded-lg border border-[#E2E5F0] hover:bg-[#F4F5FA] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-[#1F1B3A] min-w-[140px] text-center">
              {periodLabel}
            </span>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label="Next period"
              className="p-1.5 rounded-lg border border-[#E2E5F0] hover:bg-[#F4F5FA] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            aria-label="Filter by platform"
            className="px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs bg-white"
          >
            <option value="All">All platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs bg-white"
          >
            <option value="All">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
        {visibleDays.map((day) => {
          const dayItems = filteredPlanner.filter((i) => i.date === day.dateStr);
          const isDropTarget = dragOverDate === day.dateStr;
          const dayLabel = day.dateObj.toLocaleDateString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: viewMode === 'week' ? 'short' : undefined,
          });

          return (
            <div
              key={day.dateStr}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDate(day.dateStr);
              }}
              onDragLeave={() => setDragOverDate(null)}
              onDrop={async (e) => {
                e.preventDefault();
                setDragOverDate(null);
                const id = e.dataTransfer.getData('text/plain') || draggedId;
                setDraggedId(null);
                if (!id) return;
                const existing = planner.find((x) => x.id === id);
                if (!existing || existing.date === day.dateStr) return;
                try {
                  await onMoveItemDate(id, day.dateStr);
                  onToast('success', `Moved "${existing.topic}" to ${day.dateStr}.`);
                } catch (err) {
                  onToast('error', err instanceof Error ? err.message : 'Unable to move item.');
                }
              }}
              className={`min-h-[150px] rounded-xl border p-3 flex flex-col gap-2 transition-colors ${
                isDropTarget
                  ? 'border-[#2EC4B6] bg-[#2EC4B6]/10'
                  : day.inCurrentMonth
                    ? 'border-[#E2E5F0] bg-white'
                    : 'border-[#E2E5F0] bg-[#F4F5FA]/60 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1F1B3A]">{dayLabel}</span>
                <button
                  type="button"
                  onClick={() => openCreateModal(day.dateStr)}
                  aria-label={`Add entry on ${day.dateStr}`}
                  className="p-1 rounded text-[#5A5D76] hover:text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2 flex-1">
                {dayItems.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(item.id);
                      e.dataTransfer.setData('text/plain', item.id);
                    }}
                    onClick={() => openEditModal(item)}
                    className="p-2.5 rounded-lg border border-[#E2E5F0] bg-[#F9FAFD] hover:border-[#1F1B3A]/40 cursor-grab active:cursor-grabbing space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] text-[#5A5D76]">
                      <span className="truncate font-medium">
                        {item.platform} · {item.format}
                      </span>
                      <span className="font-mono-nums shrink-0">{item.time}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#1F1B3A] line-clamp-2">
                      {item.topic}
                    </div>
                    <div
                      className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold ${
                        STATUS_CLASSES[item.status]
                      }`}
                    >
                      {item.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="planner-modal-title"
          className="fixed inset-0 z-50 bg-[#1F1B3A]/45 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-[#E2E5F0] rounded-xl max-w-lg w-full p-6 shadow-xl my-8 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E5F0]">
              <h2 id="planner-modal-title" className="text-lg font-bold font-display text-[#1F1B3A]">
                {editingItem ? 'Edit scheduled post' : 'Schedule new content'}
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
                <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Topic *</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Kubernetes cost reduction checklist"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Time</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm font-mono-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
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
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Format</label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ContentFormat)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E2E5F0] text-xs bg-white"
                  >
                    {FORMATS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PlannerStatus)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E2E5F0] text-xs bg-white"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                  Linked campaign (optional)
                </label>
                <select
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm bg-white"
                >
                  <option value="">None</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#1F1B3A]">Caption</label>
                  {aiAvailable && (
                    <button
                      type="button"
                      onClick={handleImproveCaption}
                      disabled={improving}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F1B3A] hover:text-[#FF6B4A] disabled:opacity-60 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#FF6B4A]" />
                      {improving ? 'Improving...' : 'Improve caption'}
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write your draft caption..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Hashtags</label>
                <input
                  type="text"
                  value={hashtagsText}
                  onChange={(e) => setHashtagsText(e.target.value)}
                  placeholder="#DevOps #CloudOps"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#E2E5F0]">
                {editingItem ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      setDeleteTarget(editingItem);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#FF6B4A] hover:bg-[#FF6B4A]/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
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
                    {saving ? 'Saving...' : 'Save entry'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete calendar entry?"
        description="This removes the scheduled post from your content planner."
        confirmLabel="Delete entry"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await onDeleteItem(deleteTarget.id);
            onToast('success', 'Calendar entry deleted.');
          } catch (err) {
            onToast('error', err instanceof Error ? err.message : 'Unable to delete entry.');
          } finally {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
