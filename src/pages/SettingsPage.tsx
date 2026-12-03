import React, { useState } from 'react';
import {
  Download,
  Upload,
  Plus,
  Trash2,
  Pencil,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { Company, SentimentLexicon, UserProfile } from '../types/marketing';
import { METRIC_GLOSSARY, formatINR } from '../utils/calculations';
import { PageHeader } from '../components/ui/PageHeader';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface SettingsPageProps {
  profile: UserProfile;
  companies: Company[];
  activeCompanyId: string;
  onSelectCompany: (id: string) => void;
  onOpenAddCompany: () => void;
  onOpenEditCompany: (c: Company) => void;
  onDeleteCompany: (id: string) => Promise<void>;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onChangeLocalPassword: (cur: string, next: string) => Promise<void>;
  onSaveLexicon: (lex: SentimentLexicon) => Promise<void>;
  onExportJson: () => Promise<void>;
  onImportJson: (jsonText: string) => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  companies,
  activeCompanyId,
  onSelectCompany,
  onOpenAddCompany,
  onOpenEditCompany,
  onDeleteCompany,
  onUpdateDisplayName,
  onChangeLocalPassword,
  onSaveLexicon,
  onExportJson,
  onImportJson,
  onDeleteAccount,
  onToast,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [posWords, setPosWords] = useState(profile.lexiconPositive.join(', '));
  const [neuWords, setNeuWords] = useState(profile.lexiconNeutral.join(', '));
  const [negWords, setNegWords] = useState(profile.lexiconNegative.join(', '));
  const [deleteCompanyTarget, setDeleteCompanyTarget] = useState<Company | null>(null);
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState(false);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      onToast('error', 'Name cannot be empty.');
      return;
    }
    try {
      await onUpdateDisplayName(displayName.trim());
      onToast('success', 'Profile name updated.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update name.');
    }
  };

  const handleChangePw = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onChangeLocalPassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      onToast('success', 'Local account password updated.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  const handleSaveLexicon = async (e: React.FormEvent) => {
    e.preventDefault();
    const parse = (s: string) =>
      s
        .split(',')
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 100);
    try {
      await onSaveLexicon({
        positive: parse(posWords),
        neutral: parse(neuWords),
        negative: parse(negWords),
      });
      onToast('success', 'Sentiment lexicon saved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save lexicon.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await onImportJson(text);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Invalid JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account, companies, sentiment keywords, and JSON backups."
        howToTip="Export all your workspaces as a JSON backup anytime, or import a backup file to restore companies, posts, campaigns, planner items, and feedback."
      />

      {/* Auth Notice */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-4 flex items-center justify-between gap-4 text-xs">
        <div>
          <span className="font-semibold text-[#1F1B3A]">Account storage status: </span>
          <span className="text-[#5A5D76]">
            {profile.authMode === 'firebase'
              ? `Signed in with Google (${profile.email}) — synced via Firebase Authentication & Firestore.`
              : 'Demo login stored on this device. Use Firebase Authentication for production.'}
          </span>
        </div>
      </div>

      {/* Profile & Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveName}
          className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">Profile</h2>
          <div>
            <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Email</label>
            <input
              type="text"
              value={profile.email}
              disabled
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] bg-[#F4F5FA] text-sm text-[#5A5D76]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Display name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save profile
          </button>
        </form>

        {profile.authMode === 'local' ? (
          <form
            onSubmit={handleChangePw}
            className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">Change Password</h2>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                Current password
              </label>
              <input
                type="password"
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                New password (min 6 chars)
              </label>
              <input
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                minLength={6}
                required
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer"
            >
              Update password
            </button>
          </form>
        ) : (
          <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-2 flex flex-col justify-center">
            <h2 className="text-base font-bold font-display text-[#1F1B3A]">
              Google Sign-In Security
            </h2>
            <p className="text-sm text-[#5A5D76] leading-relaxed">
              Your account uses Firebase Google Sign-In. Password and multi-factor settings are managed directly through your Google account.
            </p>
          </div>
        )}
      </div>

      {/* Company Management */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Company Workspaces ({companies.length})
          </h2>
          <button
            type="button"
            onClick={onOpenAddCompany}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add company
          </button>
        </div>

        <div className="divide-y divide-[#E2E5F0]">
          {companies.map((c) => (
            <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#1F1B3A]">{c.name}</span>
                  {c.isSample && (
                    <span className="text-[11px] font-semibold text-[#FF6B4A]">Sample data</span>
                  )}
                  {c.id === activeCompanyId && (
                    <span className="text-[11px] font-semibold text-[#2EC4B6]">Active</span>
                  )}
                </div>
                <div className="text-xs text-[#5A5D76]">
                  Goal: {c.mainGoal} · Budget: {formatINR(c.monthlyBudgetInr)} ·{' '}
                  {c.instagramHandle || c.linkedinHandle || 'No handle set'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {c.id !== activeCompanyId && (
                  <button
                    type="button"
                    onClick={() => onSelectCompany(c.id)}
                    className="px-3 py-1 rounded-lg border border-[#E2E5F0] text-xs font-medium hover:bg-[#F4F5FA] cursor-pointer"
                  >
                    Switch
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenEditCompany(c)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[#E2E5F0] text-xs font-medium hover:bg-[#F4F5FA] cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteCompanyTarget(c)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[#FF6B4A]/30 text-xs font-medium text-[#FF6B4A] hover:bg-[#FF6B4A]/10 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  {c.isSample ? 'Delete sample data' : 'Delete'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sentiment Lexicon Editor */}
      <form
        onSubmit={handleSaveLexicon}
        className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-4"
      >
        <h2 className="text-base font-bold font-display text-[#1F1B3A]">
          Feedback Sentiment Lexicon (comma-separated words)
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0f6b63] mb-1">
              Positive keywords
            </label>
            <textarea
              rows={3}
              value={posWords}
              onChange={(e) => setPosWords(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5A5D76] mb-1">
              Neutral keywords
            </label>
            <textarea
              rows={3}
              value={neuWords}
              onChange={(e) => setNeuWords(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9e2b14] mb-1">
              Negative keywords
            </label>
            <textarea
              rows={3}
              value={negWords}
              onChange={(e) => setNegWords(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer"
        >
          Save keyword lexicon
        </button>
      </form>

      {/* Export / Import JSON & Delete Account */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Backup & Restore (JSON)
          </h2>
          <p className="text-xs text-[#5A5D76]">
            Export every company, post, planner entry, campaign, and feedback comment into one portable JSON file.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export all data (JSON)
            </button>
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E5F0] text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer">
              <Upload className="w-4 h-4" />
              Import data (JSON)
              <input type="file" accept=".json" onChange={handleImportFile} className="sr-only" />
            </label>
          </div>
        </div>

        <div className="bg-white border border-[#FF6B4A]/40 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#1F1B3A]">
            <ShieldAlert className="w-4 h-4 text-[#FF6B4A]" />
            <h2 className="text-base font-bold font-display">Delete Account</h2>
          </div>
          <p className="text-xs text-[#5A5D76]">
            Permanently remove your account profile and all company workspaces stored for this login.
          </p>
          <button
            type="button"
            onClick={() => setDeleteAccountConfirm(true)}
            className="px-4 py-2 rounded-lg bg-[#FF6B4A] text-white text-xs font-semibold hover:bg-[#e85a3a] cursor-pointer"
          >
            Delete my account
          </button>
        </div>
      </div>

      {/* Quick Glossary Reference */}
      <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-3">
        <h2 className="text-base font-bold font-display text-[#1F1B3A]">Metric Glossary</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {Object.values(METRIC_GLOSSARY).map((m) => (
            <div key={m.key} className="p-3 rounded-lg bg-[#F9FAFD] border border-[#E2E5F0] space-y-1">
              <div className="font-bold text-[#1F1B3A]">{m.name}</div>
              <div className="text-[#5A5D76]">{m.plainEnglish}</div>
              <div className="font-mono-nums text-[11px] text-[#1F1B3A]">Formula: {m.formula}</div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteCompanyTarget)}
        title={`Delete "${deleteCompanyTarget?.name}"?`}
        description="This permanently deletes the company workspace along with all of its posts, planner items, campaigns, and feedback comments."
        confirmLabel="Delete company"
        onCancel={() => setDeleteCompanyTarget(null)}
        onConfirm={async () => {
          if (!deleteCompanyTarget) return;
          try {
            await onDeleteCompany(deleteCompanyTarget.id);
            onToast('success', 'Company workspace deleted.');
          } catch (err) {
            onToast('error', err instanceof Error ? err.message : 'Unable to delete company.');
          } finally {
            setDeleteCompanyTarget(null);
          }
        }}
      />

      <ConfirmDialog
        open={deleteAccountConfirm}
        title="Delete your entire account?"
        description="This deletes all your companies, posts, campaigns, planner schedules, and feedback data. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Yes, delete account"
        onCancel={() => setDeleteAccountConfirm(false)}
        onConfirm={async () => {
          setDeleteAccountConfirm(false);
          await onDeleteAccount();
        }}
      />
    </div>
  );
};
