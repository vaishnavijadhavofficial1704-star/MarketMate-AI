import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  LayoutDashboard,
  Database,
  CalendarDays,
  BarChart2,
  Wallet,
  Compass,
  MessageSquareText,
  ClipboardCheck,
  FileText,
  Settings,
  HelpCircle,
  Plus,
  LogOut,
  Menu,
  X,
  BarChart3,
  Building2,
} from 'lucide-react';
import { auth, testFirestoreConnection } from './services/firebase';
import {
  changeLocalPassword,
  deleteLocalAccount,
  getActiveLocalSession,
  LocalSession,
  logoutLocalUser,
  updateLocalDisplayName,
} from './services/cryptoAuth';
import {
  deleteAllFirebaseUserData,
  deleteCampaign,
  deleteCompany,
  deleteFeedbackItem,
  deletePlannerItem,
  deletePost,
  ensureUserInitialized,
  exportAllUserData,
  importAllUserData,
  movePlannerItemDate,
  saveCampaign,
  saveCompany,
  saveFeedbackBulk,
  savePlannerItem,
  savePost,
  savePostsBulk,
  subscribeCompanies,
  subscribeCompanyCollections,
  updateCompanyAudit,
  updateOnboardingState,
  updateUserDisplayName,
  updateUserLexicon,
} from './services/storage';
import { checkAiAvailability } from './services/ai';
import {
  Campaign,
  Company,
  FeedbackItem,
  MarketingPost,
  NavSection,
  PlannerItem,
  SentimentLexicon,
  UserProfile,
} from './types/marketing';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { ToastContainer, ToastMessage } from './components/ui/Toast';
import { CompanyModal } from './components/modals/CompanyModal';
import { OnboardingModal } from './components/modals/OnboardingModal';
import { DashboardPage } from './pages/DashboardPage';
import { DataEntryPage } from './pages/DataEntryPage';
import { PlannerPage } from './pages/PlannerPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BudgetPage } from './pages/BudgetPage';
import { AdvisorPage } from './pages/AdvisorPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { AuditPage } from './pages/AuditPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { HelpPage } from './pages/HelpPage';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'planner', label: 'Planner', icon: CalendarDays },
  { id: 'analytics', label: 'Analytics', icon: BarChart2 },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'advisor', label: 'Advisor', icon: Compass },
  { id: 'feedback', label: 'Feedback', icon: MessageSquareText },
  { id: 'audit', label: 'Audit', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'help', label: 'Help', icon: HelpCircle },
];

function MarketMateApp() {
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [activeCompanyId, setActiveCompanyId] = useState<string>('');
  const [posts, setPosts] = useState<MarketingPost[]>([]);
  const [planner, setPlanner] = useState<PlannerItem[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [activePage, setActivePage] = useState<NavSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);

  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const initUserSession = useCallback(
    async (params: {
      uid: string;
      email: string;
      displayName: string;
      authMode: 'firebase' | 'local';
    }) => {
      try {
        const { profile: loadedProfile } = await ensureUserInitialized(params);
        setProfile(loadedProfile);
        if (!loadedProfile.onboardingCompleted) {
          setOnboardingOpen(true);
        }
      } catch (err) {
        addToast('error', err instanceof Error ? err.message : 'Unable to load your workspace.');
      } finally {
        setAuthLoading(false);
      }
    },
    [addToast]
  );

  // Startup checks: Firestore connectivity, AI status, and Auth listener
  useEffect(() => {
    testFirestoreConnection();
    checkAiAvailability().then(setAiAvailable);

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        await initUserSession({
          uid: fbUser.uid,
          email: fbUser.email || 'user@marketmate.local',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Marketer',
          authMode: 'firebase',
        });
      } else {
        const local = getActiveLocalSession();
        if (local) {
          await initUserSession({
            uid: local.uid,
            email: local.email,
            displayName: local.displayName,
            authMode: 'local',
          });
        } else {
          setProfile(null);
          setCompanies([]);
          setCompaniesLoaded(false);
          setActiveCompanyId('');
          setAuthLoading(false);
        }
      }
    });

    return () => unsubscribe();
  }, [initUserSession]);

  // Subscribe to companies for authenticated user
  useEffect(() => {
    if (!profile) return;
    setCompaniesLoaded(false);
    const unsub = subscribeCompanies(profile.uid, profile.authMode, (list) => {
      setCompanies(list);
      setCompaniesLoaded(true);
      setActiveCompanyId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id || '';
      });
    });
    return () => unsub();
  }, [profile]);

  // Subscribe to active company subcollections
  useEffect(() => {
    if (!profile || !activeCompanyId) {
      setPosts([]);
      setPlanner([]);
      setCampaigns([]);
      setFeedback([]);
      return;
    }
    const unsub = subscribeCompanyCollections(profile.uid, activeCompanyId, profile.authMode, {
      onPosts: setPosts,
      onPlanner: setPlanner,
      onCampaigns: setCampaigns,
      onFeedback: setFeedback,
    });
    return () => unsub();
  }, [profile, activeCompanyId]);

  const handleLocalLoginSuccess = async (session: LocalSession) => {
    setAuthLoading(true);
    await initUserSession({
      uid: session.uid,
      email: session.email,
      displayName: session.displayName,
      authMode: 'local',
    });
  };

  const handleLogout = async () => {
    if (profile?.authMode === 'firebase') {
      await signOut(auth);
    } else {
      logoutLocalUser();
    }
    setProfile(null);
    setCompanies([]);
    setActiveCompanyId('');
    setActivePage('dashboard');
    addToast('info', 'Signed out.');
  };

  const activeCompany = companies.find((c) => c.id === activeCompanyId) || null;

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4F5FA] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E2E5F0] rounded-xl px-8 py-6 text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#1F1B3A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#1F1B3A]">Loading MarketMate AI...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <>
        <AuthScreen onLocalLoginSuccess={handleLocalLoginSuccess} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const lexicon: SentimentLexicon = {
    positive: profile.lexiconPositive,
    neutral: profile.lexiconNeutral,
    negative: profile.lexiconNegative,
  };

  const handleExportJson = async () => {
    try {
      const bundle = await exportAllUserData(profile);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `marketmate_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('success', 'Full JSON backup downloaded.');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Unable to export data.');
    }
  };

  const handleImportJson = async (jsonText: string) => {
    const count = await importAllUserData(profile, jsonText);
    addToast('success', `Restored ${count} company workspace${count === 1 ? '' : 's'}.`);
  };

  const handleDeleteAccount = async () => {
    try {
      if (profile.authMode === 'local') {
        deleteLocalAccount(profile.uid);
        setProfile(null);
        setCompanies([]);
        setActiveCompanyId('');
        addToast('success', 'Local account deleted.');
      } else {
        await deleteAllFirebaseUserData(profile.uid);
        await signOut(auth);
        setProfile(null);
        setCompanies([]);
        setActiveCompanyId('');
        addToast('success', 'Your Firebase data was deleted and you have been signed out.');
      }
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Unable to delete account.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5FA] flex flex-col lg:flex-row">
      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-[#1F1B3A]/45 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-60 bg-[#1F1B3A] text-white flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FF6B4A] flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4 text-white" />
              </div>
              <span className="text-base font-bold font-display tracking-tight whitespace-nowrap">
                MarketMate AI
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="lg:hidden text-slate-300 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePage(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-white/15 text-white font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#2EC4B6]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/10 text-xs text-slate-300 space-y-2 shrink-0">
            <div className="truncate font-medium text-white">{profile.displayName}</div>
            <div className="truncate text-[11px] text-slate-400">{profile.email}</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print h-16 bg-white border-b border-[#E2E5F0] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-[#E2E5F0] text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#5A5D76] hidden sm:block shrink-0" />
              <select
                aria-label="Select active company"
                value={activeCompanyId}
                onChange={(e) => setActiveCompanyId(e.target.value)}
                disabled={companies.length === 0}
                className="px-3 py-1.5 rounded-lg border border-[#E2E5F0] bg-[#F4F5FA] text-xs sm:text-sm font-semibold text-[#1F1B3A] max-w-[200px] sm:max-w-[260px] truncate"
              >
                {companies.length === 0 ? (
                  <option value="">No company yet</option>
                ) : (
                  companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>

              <button
                type="button"
                onClick={() => {
                  setEditingCompany(null);
                  setCompanyModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add company</span>
                <span className="sm:hidden">Add</span>
              </button>

              {activeCompany?.isSample && (
                <span className="hidden md:inline-block text-xs font-semibold text-[#FF6B4A] whitespace-nowrap">
                  Sample data
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </header>

        {/* Main Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!companiesLoaded ? (
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-10 text-center space-y-3">
              <div className="w-7 h-7 border-2 border-[#1F1B3A] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-[#5A5D76]">Loading company workspaces...</p>
            </div>
          ) : !activeCompany && activePage !== 'settings' && activePage !== 'help' ? (
            <div className="bg-white border border-[#E2E5F0] rounded-xl p-10 text-center space-y-4">
              <h2 className="text-xl font-bold font-display text-[#1F1B3A]">
                Add your first company workspace
              </h2>
              <p className="text-sm text-[#5A5D76] max-w-md mx-auto">
                Create a company profile for your startup or client so you can log posts, plan content, track budgets, and generate reports.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingCompany(null);
                  setCompanyModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1F1B3A] text-white text-sm font-semibold hover:bg-[#2d2852] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add company
              </button>
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && activeCompany && (
                <DashboardPage
                  company={activeCompany}
                  posts={posts}
                  planner={planner}
                  campaigns={campaigns}
                  aiAvailable={aiAvailable}
                  onNavigate={setActivePage}
                  onDeleteSample={
                    activeCompany.isSample
                      ? async () => {
                          await deleteCompany(profile.uid, profile.authMode, activeCompany.id);
                          addToast('success', 'Sample data deleted.');
                        }
                      : undefined
                  }
                  onToast={addToast}
                />
              )}

              {activePage === 'data' && activeCompany && (
                <DataEntryPage
                  company={activeCompany}
                  posts={posts}
                  onSavePost={async (post) => {
                    await savePost(profile.uid, profile.authMode, activeCompany.id, post);
                  }}
                  onSaveBulkPosts={async (list) => {
                    return savePostsBulk(profile.uid, profile.authMode, activeCompany.id, list);
                  }}
                  onDeletePost={async (id) => {
                    await deletePost(profile.uid, profile.authMode, activeCompany.id, id);
                  }}
                  onToast={addToast}
                />
              )}

              {activePage === 'planner' && activeCompany && (
                <PlannerPage
                  company={activeCompany}
                  planner={planner}
                  campaigns={campaigns}
                  aiAvailable={aiAvailable}
                  onSaveItem={async (item) => {
                    await savePlannerItem(profile.uid, profile.authMode, activeCompany.id, item);
                  }}
                  onMoveItemDate={async (itemId, newDate) => {
                    await movePlannerItemDate(
                      profile.uid,
                      profile.authMode,
                      activeCompany.id,
                      itemId,
                      newDate
                    );
                  }}
                  onDeleteItem={async (itemId) => {
                    await deletePlannerItem(
                      profile.uid,
                      profile.authMode,
                      activeCompany.id,
                      itemId
                    );
                  }}
                  onToast={addToast}
                />
              )}

              {activePage === 'analytics' && activeCompany && (
                <AnalyticsPage company={activeCompany} posts={posts} />
              )}

              {activePage === 'budget' && activeCompany && (
                <BudgetPage
                  company={activeCompany}
                  campaigns={campaigns}
                  onSaveCampaign={async (c) => {
                    await saveCampaign(profile.uid, profile.authMode, activeCompany.id, c);
                  }}
                  onDeleteCampaign={async (id) => {
                    await deleteCampaign(profile.uid, profile.authMode, activeCompany.id, id);
                  }}
                  onToast={addToast}
                />
              )}

              {activePage === 'advisor' && activeCompany && (
                <AdvisorPage
                  company={activeCompany}
                  posts={posts}
                  campaigns={campaigns}
                  aiAvailable={aiAvailable}
                  onToast={addToast}
                />
              )}

              {activePage === 'feedback' && activeCompany && (
                <FeedbackPage
                  company={activeCompany}
                  feedback={feedback}
                  lexicon={lexicon}
                  onSaveBulkFeedback={async (items) => {
                    return saveFeedbackBulk(profile.uid, profile.authMode, activeCompany.id, items);
                  }}
                  onDeleteFeedback={async (id) => {
                    await deleteFeedbackItem(profile.uid, profile.authMode, activeCompany.id, id);
                  }}
                  onToast={addToast}
                />
              )}

              {activePage === 'audit' && activeCompany && (
                <AuditPage
                  company={activeCompany}
                  posts={posts}
                  onSaveAudit={async (audit) => {
                    await updateCompanyAudit(
                      profile.uid,
                      profile.authMode,
                      activeCompany.id,
                      audit
                    );
                  }}
                  onToast={addToast}
                />
              )}

              {activePage === 'reports' && activeCompany && (
                <ReportsPage
                  company={activeCompany}
                  posts={posts}
                  campaigns={campaigns}
                  feedback={feedback}
                  preparedByDefault={profile.displayName}
                  onToast={addToast}
                />
              )}

              {activePage === 'settings' && (
                <SettingsPage
                  profile={profile}
                  companies={companies}
                  activeCompanyId={activeCompanyId}
                  onSelectCompany={(id) => {
                    setActiveCompanyId(id);
                    addToast('info', 'Switched active company.');
                  }}
                  onOpenAddCompany={() => {
                    setEditingCompany(null);
                    setCompanyModalOpen(true);
                  }}
                  onOpenEditCompany={(c) => {
                    setEditingCompany(c);
                    setCompanyModalOpen(true);
                  }}
                  onDeleteCompany={async (id) => {
                    await deleteCompany(profile.uid, profile.authMode, id);
                  }}
                  onUpdateDisplayName={async (name) => {
                    await updateUserDisplayName(profile.uid, profile.authMode, name);
                    if (profile.authMode === 'local') {
                      updateLocalDisplayName(profile.uid, name);
                    }
                    setProfile((prev) => (prev ? { ...prev, displayName: name } : prev));
                  }}
                  onChangeLocalPassword={async (cur, next) => {
                    await changeLocalPassword(profile.uid, cur, next);
                  }}
                  onSaveLexicon={async (lex) => {
                    await updateUserLexicon(profile.uid, profile.authMode, lex);
                    setProfile((prev) =>
                      prev
                        ? {
                            ...prev,
                            lexiconPositive: lex.positive,
                            lexiconNeutral: lex.neutral,
                            lexiconNegative: lex.negative,
                          }
                        : prev
                    );
                  }}
                  onExportJson={handleExportJson}
                  onImportJson={handleImportJson}
                  onDeleteAccount={handleDeleteAccount}
                  onToast={addToast}
                />
              )}

              {activePage === 'help' && (
                <HelpPage onReopenOnboarding={() => setOnboardingOpen(true)} />
              )}
            </>
          )}
        </main>
      </div>

      <CompanyModal
        open={companyModalOpen}
        initialCompany={editingCompany}
        onClose={() => {
          setCompanyModalOpen(false);
          setEditingCompany(null);
        }}
        onSave={async (data) => {
          const saved = await saveCompany(profile.uid, profile.authMode, data);
          setActiveCompanyId(saved.id);
          addToast(
            'success',
            editingCompany ? 'Company profile updated.' : `Created "${saved.name}".`
          );
        }}
      />

      <OnboardingModal
        open={onboardingOpen}
        initialStep={profile.onboardingStep}
        onStepChange={(step) => {
          updateOnboardingState(profile.uid, profile.authMode, false, step).catch(() => {});
        }}
        onSkip={() => {
          setOnboardingOpen(false);
          updateOnboardingState(profile.uid, profile.authMode, true, 3).catch(() => {});
        }}
        onFinish={(target) => {
          setOnboardingOpen(false);
          updateOnboardingState(profile.uid, profile.authMode, true, 3).catch(() => {});
          if (target) setActivePage(target);
        }}
        onOpenAddCompany={() => {
          setEditingCompany(null);
          setCompanyModalOpen(true);
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketMateApp />
    </ErrorBoundary>
  );
}
