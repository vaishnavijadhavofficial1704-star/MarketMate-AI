import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Campaign,
  Company,
  CompanyWorkspaceData,
  ExportBundle,
  FeedbackItem,
  MarketingPost,
  PlannerItem,
  SentimentLexicon,
  UserProfile,
} from '../types/marketing';
import { createSampleWorkspace } from '../utils/sampleData';
import { DEFAULT_LEXICON } from '../utils/sentiment';
import { generateValidId } from './cryptoAuth';
import { db, handleFirestoreError, OperationType } from './firebase';

interface LocalUserStore {
  profile: UserProfile;
  workspaces: Record<string, CompanyWorkspaceData>;
}

function getLocalStoreKey(uid: string): string {
  return `marketmate_local_data_${uid}`;
}

function sanitizeStringList(arr: string[], maxLen: number, maxItemLen: number): string[] {
  return arr
    .map((s) => String(s).trim().slice(0, maxItemLen))
    .filter(Boolean)
    .slice(0, maxLen);
}

function sanitizeDateStr(d: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const parsed = new Date(d);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function clampNum(n: number | null | undefined): number | null {
  if (n == null || Number.isNaN(n) || !Number.isFinite(n)) return null;
  return Math.max(0, n);
}

function clampNonNeg(n: number | null | undefined): number {
  if (n == null || Number.isNaN(n) || !Number.isFinite(n)) return 0;
  return Math.max(0, n);
}

function readLocalStore(uid: string): LocalUserStore | null {
  try {
    const raw = localStorage.getItem(getLocalStoreKey(uid));
    if (!raw) return null;
    return JSON.parse(raw) as LocalUserStore;
  } catch {
    return null;
  }
}

const localSubscribers = new Map<string, Set<() => void>>();

function notifyLocalSubscribers(uid: string) {
  const subs = localSubscribers.get(uid);
  if (subs) subs.forEach((fn) => fn());
}

function addLocalSubscriber(uid: string, fn: () => void): () => void {
  let subs = localSubscribers.get(uid);
  if (!subs) {
    subs = new Set();
    localSubscribers.set(uid, subs);
  }
  subs.add(fn);
  return () => {
    subs?.delete(fn);
  };
}

function writeLocalStore(uid: string, store: LocalUserStore): void {
  localStorage.setItem(getLocalStoreKey(uid), JSON.stringify(store));
  notifyLocalSubscribers(uid);
}

export async function ensureUserInitialized(params: {
  uid: string;
  email: string;
  displayName: string;
  authMode: 'firebase' | 'local';
}): Promise<{ profile: UserProfile; seededSample: boolean }> {
  const { uid, email, displayName, authMode } = params;

  if (authMode === 'local') {
    let store = readLocalStore(uid);
    if (!store) {
      const sample = createSampleWorkspace(uid);
      const profile: UserProfile = {
        uid,
        email,
        displayName: displayName || 'Marketing Analyst',
        authMode: 'local',
        onboardingCompleted: false,
        onboardingStep: 0,
        lexiconPositive: [...DEFAULT_LEXICON.positive],
        lexiconNeutral: [...DEFAULT_LEXICON.neutral],
        lexiconNegative: [...DEFAULT_LEXICON.negative],
      };
      store = {
        profile,
        workspaces: {
          [sample.company.id]: sample,
        },
      };
      writeLocalStore(uid, store);
      return { profile, seededSample: true };
    }
    return { profile: store.profile, seededSample: false };
  }

  // Firebase Firestore mode
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (!userSnap.exists()) {
    const safeName = (displayName || email.split('@')[0] || 'Marketer').slice(0, 120);
    const profilePayload = {
      uid,
      email: email.slice(0, 320),
      displayName: safeName,
      onboardingCompleted: false,
      onboardingStep: 0,
      lexiconPositive: sanitizeStringList(DEFAULT_LEXICON.positive, 100, 40),
      lexiconNeutral: sanitizeStringList(DEFAULT_LEXICON.neutral, 100, 40),
      lexiconNegative: sanitizeStringList(DEFAULT_LEXICON.negative, 100, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(userRef, profilePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    // Seed sample company and data in Firestore
    const sample = createSampleWorkspace(uid);
    await seedCompanyWorkspaceToFirestore(uid, sample);

    const profile: UserProfile = {
      uid,
      email: profilePayload.email,
      displayName: profilePayload.displayName,
      authMode: 'firebase',
      onboardingCompleted: false,
      onboardingStep: 0,
      lexiconPositive: profilePayload.lexiconPositive,
      lexiconNeutral: profilePayload.lexiconNeutral,
      lexiconNegative: profilePayload.lexiconNegative,
    };
    return { profile, seededSample: true };
  }

  const data = userSnap.data();
  const profile: UserProfile = {
    uid: data.uid,
    email: data.email,
    displayName: data.displayName,
    authMode: 'firebase',
    onboardingCompleted: Boolean(data.onboardingCompleted),
    onboardingStep: Number(data.onboardingStep || 0),
    lexiconPositive: Array.isArray(data.lexiconPositive) ? data.lexiconPositive : [...DEFAULT_LEXICON.positive],
    lexiconNeutral: Array.isArray(data.lexiconNeutral) ? data.lexiconNeutral : [...DEFAULT_LEXICON.neutral],
    lexiconNegative: Array.isArray(data.lexiconNegative) ? data.lexiconNegative : [...DEFAULT_LEXICON.negative],
  };
  return { profile, seededSample: false };
}

async function seedCompanyWorkspaceToFirestore(
  uid: string,
  workspace: CompanyWorkspaceData
): Promise<void> {
  const { company, posts, planner, campaigns, feedback } = workspace;
  const companyPath = `users/${uid}/companies/${company.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'companies', company.id), {
      ...sanitizeCompanyFields(company, uid, company.id),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, companyPath);
  }

  const batch = writeBatch(db);
  for (const p of posts) {
    const ref = doc(db, 'users', uid, 'companies', company.id, 'posts', p.id);
    batch.set(ref, {
      ...sanitizePostFields(p, uid, company.id, p.id),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const item of planner) {
    const ref = doc(db, 'users', uid, 'companies', company.id, 'planner', item.id);
    batch.set(ref, {
      ...sanitizePlannerFields(item, uid, company.id, item.id),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const c of campaigns) {
    const ref = doc(db, 'users', uid, 'companies', company.id, 'campaigns', c.id);
    batch.set(ref, {
      ...sanitizeCampaignFields(c, uid, company.id, c.id),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const fb of feedback) {
    const ref = doc(db, 'users', uid, 'companies', company.id, 'feedback', fb.id);
    batch.set(ref, {
      ...sanitizeFeedbackFields(fb, uid, company.id, fb.id),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${companyPath}/seed`);
  }
}

function sanitizeCompanyFields(c: Company, ownerId: string, id: string) {
  return {
    id,
    ownerId,
    name: c.name.trim().slice(0, 120) || 'Untitled Company',
    industry: c.industry.trim().slice(0, 80),
    instagramHandle: c.instagramHandle.trim().slice(0, 80),
    linkedinHandle: c.linkedinHandle.trim().slice(0, 80),
    facebookHandle: c.facebookHandle.trim().slice(0, 80),
    targetAudience: c.targetAudience.trim().slice(0, 300),
    mainGoal: c.mainGoal,
    monthlyBudgetInr: clampNonNeg(c.monthlyBudgetInr),
    followersCount: clampNonNeg(c.followersCount),
    notes: c.notes.trim().slice(0, 2000),
    isSample: Boolean(c.isSample),
    auditHasBio: Boolean(c.auditHasBio),
    auditHasLink: Boolean(c.auditHasLink),
    auditHasHighlights: Boolean(c.auditHasHighlights),
    auditHasContact: Boolean(c.auditHasContact),
    auditConsistentBranding: Boolean(c.auditConsistentBranding),
    auditNotes: c.auditNotes.trim().slice(0, 2000),
  };
}

function sanitizePostFields(p: Omit<MarketingPost, 'id'>, ownerId: string, companyId: string, id: string) {
  return {
    id,
    ownerId,
    companyId,
    date: sanitizeDateStr(p.date),
    hour: p.hour != null && p.hour >= 0 && p.hour <= 23 ? Math.floor(p.hour) : null,
    platform: p.platform,
    format: p.format,
    caption: p.caption.slice(0, 3000),
    hashtags: sanitizeStringList(p.hashtags, 30, 64),
    likes: clampNonNeg(p.likes),
    comments: clampNonNeg(p.comments),
    shares: clampNum(p.shares),
    saves: clampNum(p.saves),
    views: clampNum(p.views),
    reach: clampNum(p.reach),
    impressions: clampNum(p.impressions),
    linkClicks: clampNum(p.linkClicks),
    followersAtPost: clampNum(p.followersAtPost),
    isPublicOnly: Boolean(p.isPublicOnly),
  };
}

function sanitizePlannerFields(item: Omit<PlannerItem, 'id'>, ownerId: string, companyId: string, id: string) {
  return {
    id,
    ownerId,
    companyId,
    date: sanitizeDateStr(item.date),
    time: item.time.trim().slice(0, 10) || '10:00',
    platform: item.platform,
    topic: item.topic.trim().slice(0, 200) || 'Untitled topic',
    format: item.format,
    caption: item.caption.slice(0, 3000),
    hashtags: sanitizeStringList(item.hashtags, 30, 64),
    campaignId: item.campaignId.trim().slice(0, 128),
    status: item.status,
  };
}

function sanitizeCampaignFields(c: Omit<Campaign, 'id'>, ownerId: string, companyId: string, id: string) {
  return {
    id,
    ownerId,
    companyId,
    name: c.name.trim().slice(0, 160) || 'Untitled Campaign',
    platform: c.platform,
    goal: c.goal,
    startDate: sanitizeDateStr(c.startDate),
    endDate: sanitizeDateStr(c.endDate),
    plannedBudget: clampNonNeg(c.plannedBudget),
    actualSpend: clampNonNeg(c.actualSpend),
    impressions: clampNum(c.impressions),
    clicks: clampNum(c.clicks),
    leads: clampNum(c.leads),
    conversions: clampNum(c.conversions),
    revenue: clampNum(c.revenue),
  };
}

function sanitizeFeedbackFields(f: Omit<FeedbackItem, 'id'>, ownerId: string, companyId: string, id: string) {
  return {
    id,
    ownerId,
    companyId,
    text: f.text.trim().slice(0, 1500) || '(empty comment)',
    platform: f.platform,
    date: sanitizeDateStr(f.date),
    sentiment: f.sentiment,
    matchedKeywords: sanitizeStringList(f.matchedKeywords, 30, 40),
  };
}

// --- Subscriptions ---
export function subscribeCompanies(
  uid: string,
  authMode: 'firebase' | 'local',
  onChange: (companies: Company[]) => void
): () => void {
  if (authMode === 'local') {
    const emit = () => {
      const store = readLocalStore(uid);
      const list = store ? Object.values(store.workspaces).map((w) => w.company) : [];
      onChange(list);
    };
    emit();
    return addLocalSubscriber(uid, emit);
  }

  const colPath = `users/${uid}/companies`;
  const q = query(collection(db, 'users', uid, 'companies'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const companies: Company[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id,
          ownerId: data.ownerId,
          name: data.name,
          industry: data.industry || '',
          instagramHandle: data.instagramHandle || '',
          linkedinHandle: data.linkedinHandle || '',
          facebookHandle: data.facebookHandle || '',
          targetAudience: data.targetAudience || '',
          mainGoal: data.mainGoal || 'Leads',
          monthlyBudgetInr: Number(data.monthlyBudgetInr || 0),
          followersCount: Number(data.followersCount || 0),
          notes: data.notes || '',
          isSample: Boolean(data.isSample),
          auditHasBio: Boolean(data.auditHasBio),
          auditHasLink: Boolean(data.auditHasLink),
          auditHasHighlights: Boolean(data.auditHasHighlights),
          auditHasContact: Boolean(data.auditHasContact),
          auditConsistentBranding: Boolean(data.auditConsistentBranding),
          auditNotes: data.auditNotes || '',
        };
      });
      onChange(companies);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, colPath)
  );
}

export function subscribeCompanyCollections(
  uid: string,
  companyId: string,
  authMode: 'firebase' | 'local',
  callbacks: {
    onPosts: (posts: MarketingPost[]) => void;
    onPlanner: (items: PlannerItem[]) => void;
    onCampaigns: (campaigns: Campaign[]) => void;
    onFeedback: (items: FeedbackItem[]) => void;
  }
): () => void {
  if (authMode === 'local') {
    const emit = () => {
      const store = readLocalStore(uid);
      const ws = store?.workspaces[companyId];
      callbacks.onPosts([...(ws?.posts || [])].sort((a, b) => b.date.localeCompare(a.date)));
      callbacks.onPlanner([...(ws?.planner || [])].sort((a, b) => a.date.localeCompare(b.date)));
      callbacks.onCampaigns([...(ws?.campaigns || [])]);
      callbacks.onFeedback([...(ws?.feedback || [])].sort((a, b) => b.date.localeCompare(a.date)));
    };
    emit();
    return addLocalSubscriber(uid, emit);
  }

  const postsPath = `users/${uid}/companies/${companyId}/posts`;
  const plannerPath = `users/${uid}/companies/${companyId}/planner`;
  const campaignsPath = `users/${uid}/companies/${companyId}/campaigns`;
  const feedbackPath = `users/${uid}/companies/${companyId}/feedback`;

  const unsubPosts = onSnapshot(
    query(collection(db, 'users', uid, 'companies', companyId, 'posts'), where('ownerId', '==', uid)),
    (snap) => {
      callbacks.onPosts(
        snap.docs.map((d) => d.data() as MarketingPost).sort((a, b) => b.date.localeCompare(a.date))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, postsPath)
  );

  const unsubPlanner = onSnapshot(
    query(collection(db, 'users', uid, 'companies', companyId, 'planner'), where('ownerId', '==', uid)),
    (snap) => {
      callbacks.onPlanner(
        snap.docs.map((d) => d.data() as PlannerItem).sort((a, b) => a.date.localeCompare(b.date))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, plannerPath)
  );

  const unsubCampaigns = onSnapshot(
    query(collection(db, 'users', uid, 'companies', companyId, 'campaigns'), where('ownerId', '==', uid)),
    (snap) => {
      callbacks.onCampaigns(snap.docs.map((d) => d.data() as Campaign));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, campaignsPath)
  );

  const unsubFeedback = onSnapshot(
    query(collection(db, 'users', uid, 'companies', companyId, 'feedback'), where('ownerId', '==', uid)),
    (snap) => {
      callbacks.onFeedback(
        snap.docs.map((d) => d.data() as FeedbackItem).sort((a, b) => b.date.localeCompare(a.date))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, feedbackPath)
  );

  return () => {
    unsubPosts();
    unsubPlanner();
    unsubCampaigns();
    unsubFeedback();
  };
}

// --- Profile Mutations ---
export async function updateOnboardingState(
  uid: string,
  authMode: 'firebase' | 'local',
  onboardingCompleted: boolean,
  onboardingStep: number
): Promise<void> {
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store) {
      store.profile = { ...store.profile, onboardingCompleted, onboardingStep };
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      onboardingCompleted,
      onboardingStep,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserLexicon(
  uid: string,
  authMode: 'firebase' | 'local',
  lexicon: SentimentLexicon
): Promise<void> {
  const pos = sanitizeStringList(lexicon.positive, 100, 40);
  const neu = sanitizeStringList(lexicon.neutral, 100, 40);
  const neg = sanitizeStringList(lexicon.negative, 100, 40);

  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store) {
      store.profile = {
        ...store.profile,
        lexiconPositive: pos,
        lexiconNeutral: neu,
        lexiconNegative: neg,
      };
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      lexiconPositive: pos,
      lexiconNeutral: neu,
      lexiconNegative: neg,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserDisplayName(
  uid: string,
  authMode: 'firebase' | 'local',
  displayName: string
): Promise<void> {
  const clean = displayName.trim().slice(0, 120) || 'Marketer';
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store) {
      store.profile = { ...store.profile, displayName: clean };
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Company CRUD ---
export async function saveCompany(
  uid: string,
  authMode: 'firebase' | 'local',
  input: Omit<Company, 'id' | 'ownerId'> & { id?: string }
): Promise<Company> {
  const id = input.id || generateValidId('comp');
  const full: Company = { ...input, id, ownerId: uid };
  const sanitized = sanitizeCompanyFields(full, uid, id);

  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store) {
      const prev = store.workspaces[id];
      store.workspaces[id] = {
        company: sanitized,
        posts: prev?.posts || [],
        planner: prev?.planner || [],
        campaigns: prev?.campaigns || [],
        feedback: prev?.feedback || [],
      };
      writeLocalStore(uid, store);
    }
    return sanitized;
  }

  const path = `users/${uid}/companies/${id}`;
  if (input.id) {
    try {
      await updateDoc(doc(db, 'users', uid, 'companies', id), {
        name: sanitized.name,
        industry: sanitized.industry,
        instagramHandle: sanitized.instagramHandle,
        linkedinHandle: sanitized.linkedinHandle,
        facebookHandle: sanitized.facebookHandle,
        targetAudience: sanitized.targetAudience,
        mainGoal: sanitized.mainGoal,
        monthlyBudgetInr: sanitized.monthlyBudgetInr,
        followersCount: sanitized.followersCount,
        notes: sanitized.notes,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(doc(db, 'users', uid, 'companies', id), {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
  return sanitized;
}

export async function updateCompanyAudit(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  audit: Pick<
    Company,
    | 'auditHasBio'
    | 'auditHasLink'
    | 'auditHasHighlights'
    | 'auditHasContact'
    | 'auditConsistentBranding'
    | 'auditNotes'
  >
): Promise<void> {
  const cleanNotes = audit.auditNotes.trim().slice(0, 2000);
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      store.workspaces[companyId].company = {
        ...store.workspaces[companyId].company,
        ...audit,
        auditNotes: cleanNotes,
      };
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}/companies/${companyId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'companies', companyId), {
      auditHasBio: Boolean(audit.auditHasBio),
      auditHasLink: Boolean(audit.auditHasLink),
      auditHasHighlights: Boolean(audit.auditHasHighlights),
      auditHasContact: Boolean(audit.auditHasContact),
      auditConsistentBranding: Boolean(audit.auditConsistentBranding),
      auditNotes: cleanNotes,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCompany(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string
): Promise<void> {
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store) {
      delete store.workspaces[companyId];
      writeLocalStore(uid, store);
    }
    return;
  }

  const subcollections = ['posts', 'planner', 'campaigns', 'feedback'] as const;
  for (const sub of subcollections) {
    const subPath = `users/${uid}/companies/${companyId}/${sub}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'users', uid, 'companies', companyId, sub), where('ownerId', '==', uid))
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, subPath);
    }
  }

  const companyPath = `users/${uid}/companies/${companyId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'companies', companyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, companyPath);
  }
}

// --- Posts CRUD ---
export async function savePost(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  input: Omit<MarketingPost, 'id' | 'ownerId' | 'companyId'> & { id?: string }
): Promise<MarketingPost> {
  const id = input.id || generateValidId('post');
  const full = sanitizePostFields({ ...input, ownerId: uid, companyId }, uid, companyId, id);

  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      const list = store.workspaces[companyId].posts;
      const idx = list.findIndex((p) => p.id === id);
      if (idx >= 0) list[idx] = full;
      else list.unshift(full);
      writeLocalStore(uid, store);
    }
    return full;
  }

  const path = `users/${uid}/companies/${companyId}/posts/${id}`;
  if (input.id) {
    try {
      await updateDoc(doc(db, 'users', uid, 'companies', companyId, 'posts', id), {
        date: full.date,
        hour: full.hour,
        platform: full.platform,
        format: full.format,
        caption: full.caption,
        hashtags: full.hashtags,
        likes: full.likes,
        comments: full.comments,
        shares: full.shares,
        saves: full.saves,
        views: full.views,
        reach: full.reach,
        impressions: full.impressions,
        linkClicks: full.linkClicks,
        followersAtPost: full.followersAtPost,
        isPublicOnly: full.isPublicOnly,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(doc(db, 'users', uid, 'companies', companyId, 'posts', id), {
        ...full,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
  return full;
}

export async function savePostsBulk(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  posts: Omit<MarketingPost, 'id' | 'ownerId' | 'companyId'>[]
): Promise<number> {
  if (posts.length === 0) return 0;

  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (!store?.workspaces[companyId]) return 0;
    const added: MarketingPost[] = posts.map((p) => {
      const id = generateValidId('post');
      return sanitizePostFields({ ...p, ownerId: uid, companyId }, uid, companyId, id);
    });
    store.workspaces[companyId].posts = [...added, ...store.workspaces[companyId].posts];
    writeLocalStore(uid, store);
    return added.length;
  }

  // Firestore batch writes (max 400 per batch)
  let count = 0;
  for (let i = 0; i < posts.length; i += 400) {
    const chunk = posts.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const p of chunk) {
      const id = generateValidId('post');
      const full = sanitizePostFields({ ...p, ownerId: uid, companyId }, uid, companyId, id);
      batch.set(doc(db, 'users', uid, 'companies', companyId, 'posts', id), {
        ...full,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/companies/${companyId}/posts`);
    }
  }
  return count;
}

export async function deletePost(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  postId: string
): Promise<void> {
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      store.workspaces[companyId].posts = store.workspaces[companyId].posts.filter((p) => p.id !== postId);
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}/companies/${companyId}/posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'companies', companyId, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Planner CRUD ---
export async function savePlannerItem(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  input: Omit<PlannerItem, 'id' | 'ownerId' | 'companyId'> & { id?: string }
): Promise<PlannerItem> {
  const id = input.id || generateValidId('plan');
  const full = sanitizePlannerFields({ ...input, ownerId: uid, companyId }, uid, companyId, id);

  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      const list = store.workspaces[companyId].planner;
      const idx = list.findIndex((i) => i.id === id);
      if (idx >= 0) list[idx] = full;
      else list.push(full);
      writeLocalStore(uid, store);
    }
    return full;
  }

  const path = `users/${uid}/companies/${companyId}/planner/${id}`;
  if (input.id) {
    try {
      await updateDoc(doc(db, 'users', uid, 'companies', companyId, 'planner', id), {
        date: full.date,
        time: full.time,
        platform: full.platform,
        topic: full.topic,
        format: full.format,
        caption: full.caption,
        hashtags: full.hashtags,
        campaignId: full.campaignId,
        status: full.status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(doc(db, 'users', uid, 'companies', companyId, 'planner', id), {
        ...full,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
  return full;
}

export async function movePlannerItemDate(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  itemId: string,
  newDate: string
): Promise<void> {
  const cleanDate = sanitizeDateStr(newDate);
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      store.workspaces[companyId].planner = store.workspaces[companyId].planner.map((i) =>
        i.id === itemId ? { ...i, date: cleanDate } : i
      );
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}/companies/${companyId}/planner/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'companies', companyId, 'planner', itemId), {
      date: cleanDate,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePlannerItem(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  itemId: string
): Promise<void> {
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      store.workspaces[companyId].planner = store.workspaces[companyId].planner.filter((i) => i.id !== itemId);
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}/companies/${companyId}/planner/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'companies', companyId, 'planner', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Campaigns CRUD ---
export async function saveCampaign(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  input: Omit<Campaign, 'id' | 'ownerId' | 'companyId'> & { id?: string }
): Promise<Campaign> {
  const id = input.id || generateValidId('camp');
  const full = sanitizeCampaignFields({ ...input, ownerId: uid, companyId }, uid, companyId, id);

  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      const list = store.workspaces[companyId].campaigns;
      const idx = list.findIndex((c) => c.id === id);
      if (idx >= 0) list[idx] = full;
      else list.push(full);
      writeLocalStore(uid, store);
    }
    return full;
  }

  const path = `users/${uid}/companies/${companyId}/campaigns/${id}`;
  if (input.id) {
    try {
      await updateDoc(doc(db, 'users', uid, 'companies', companyId, 'campaigns', id), {
        name: full.name,
        platform: full.platform,
        goal: full.goal,
        startDate: full.startDate,
        endDate: full.endDate,
        plannedBudget: full.plannedBudget,
        actualSpend: full.actualSpend,
        impressions: full.impressions,
        clicks: full.clicks,
        leads: full.leads,
        conversions: full.conversions,
        revenue: full.revenue,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(doc(db, 'users', uid, 'companies', companyId, 'campaigns', id), {
        ...full,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
  return full;
}

export async function deleteCampaign(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  campaignId: string
): Promise<void> {
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      store.workspaces[companyId].campaigns = store.workspaces[companyId].campaigns.filter(
        (c) => c.id !== campaignId
      );
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}/companies/${companyId}/campaigns/${campaignId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'companies', companyId, 'campaigns', campaignId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Feedback CRUD ---
export async function saveFeedbackBulk(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  items: Omit<FeedbackItem, 'id' | 'ownerId' | 'companyId'>[]
): Promise<number> {
  if (items.length === 0) return 0;

  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (!store?.workspaces[companyId]) return 0;
    const added = items.map((item) => {
      const id = generateValidId('fb');
      return sanitizeFeedbackFields({ ...item, ownerId: uid, companyId }, uid, companyId, id);
    });
    store.workspaces[companyId].feedback = [...added, ...store.workspaces[companyId].feedback];
    writeLocalStore(uid, store);
    return added.length;
  }

  let count = 0;
  for (let i = 0; i < items.length; i += 400) {
    const chunk = items.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const id = generateValidId('fb');
      const full = sanitizeFeedbackFields({ ...item, ownerId: uid, companyId }, uid, companyId, id);
      batch.set(doc(db, 'users', uid, 'companies', companyId, 'feedback', id), {
        ...full,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/companies/${companyId}/feedback`);
    }
  }
  return count;
}

export async function deleteFeedbackItem(
  uid: string,
  authMode: 'firebase' | 'local',
  companyId: string,
  feedbackId: string
): Promise<void> {
  if (authMode === 'local') {
    const store = readLocalStore(uid);
    if (store?.workspaces[companyId]) {
      store.workspaces[companyId].feedback = store.workspaces[companyId].feedback.filter(
        (f) => f.id !== feedbackId
      );
      writeLocalStore(uid, store);
    }
    return;
  }
  const path = `users/${uid}/companies/${companyId}/feedback/${feedbackId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'companies', companyId, 'feedback', feedbackId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Export & Import JSON ---
export async function exportAllUserData(
  profile: UserProfile
): Promise<ExportBundle> {
  const workspaces: CompanyWorkspaceData[] = [];
  if (profile.authMode === 'local') {
    const store = readLocalStore(profile.uid);
    if (store) {
      workspaces.push(...Object.values(store.workspaces));
    }
  } else {
    const compSnap = await getDocs(
      query(collection(db, 'users', profile.uid, 'companies'), where('ownerId', '==', profile.uid))
    );
    for (const compDoc of compSnap.docs) {
      const company = compDoc.data() as Company;
      const [postsSnap, plannerSnap, campSnap, fbSnap] = await Promise.all([
        getDocs(query(collection(db, 'users', profile.uid, 'companies', company.id, 'posts'), where('ownerId', '==', profile.uid))),
        getDocs(query(collection(db, 'users', profile.uid, 'companies', company.id, 'planner'), where('ownerId', '==', profile.uid))),
        getDocs(query(collection(db, 'users', profile.uid, 'companies', company.id, 'campaigns'), where('ownerId', '==', profile.uid))),
        getDocs(query(collection(db, 'users', profile.uid, 'companies', company.id, 'feedback'), where('ownerId', '==', profile.uid))),
      ]);
      workspaces.push({
        company,
        posts: postsSnap.docs.map((d) => d.data() as MarketingPost),
        planner: plannerSnap.docs.map((d) => d.data() as PlannerItem),
        campaigns: campSnap.docs.map((d) => d.data() as Campaign),
        feedback: fbSnap.docs.map((d) => d.data() as FeedbackItem),
      });
    }
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: {
      displayName: profile.displayName,
      onboardingCompleted: profile.onboardingCompleted,
      onboardingStep: profile.onboardingStep,
      lexiconPositive: profile.lexiconPositive,
      lexiconNeutral: profile.lexiconNeutral,
      lexiconNegative: profile.lexiconNegative,
    },
    workspaces,
  };
}

export async function importAllUserData(
  profile: UserProfile,
  rawJson: string
): Promise<number> {
  const parsed = JSON.parse(rawJson) as ExportBundle;
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.workspaces)) {
    throw new Error('Invalid MarketMate AI backup file.');
  }

  if (parsed.profile) {
    await updateUserLexicon(profile.uid, profile.authMode, {
      positive: parsed.profile.lexiconPositive || DEFAULT_LEXICON.positive,
      neutral: parsed.profile.lexiconNeutral || DEFAULT_LEXICON.neutral,
      negative: parsed.profile.lexiconNegative || DEFAULT_LEXICON.negative,
    });
  }

  let importedCompanies = 0;
  for (const ws of parsed.workspaces) {
    if (!ws.company || !ws.company.name) continue;
    const compId = generateValidId('imp');
    const cleanCompany = sanitizeCompanyFields(ws.company, profile.uid, compId);

    const workspaceData: CompanyWorkspaceData = {
      company: cleanCompany,
      posts: (ws.posts || []).map((p) =>
        sanitizePostFields(p, profile.uid, compId, generateValidId('post'))
      ),
      planner: (ws.planner || []).map((item) =>
        sanitizePlannerFields(item, profile.uid, compId, generateValidId('plan'))
      ),
      campaigns: (ws.campaigns || []).map((c) =>
        sanitizeCampaignFields(c, profile.uid, compId, generateValidId('camp'))
      ),
      feedback: (ws.feedback || []).map((fb) =>
        sanitizeFeedbackFields(fb, profile.uid, compId, generateValidId('fb'))
      ),
    };

    if (profile.authMode === 'local') {
      const store = readLocalStore(profile.uid);
      if (store) {
        store.workspaces[compId] = workspaceData;
        writeLocalStore(profile.uid, store);
      }
    } else {
      await seedCompanyWorkspaceToFirestore(profile.uid, workspaceData);
    }
    importedCompanies += 1;
  }

  return importedCompanies;
}

export async function deleteAllFirebaseUserData(uid: string): Promise<void> {
  const compSnap = await getDocs(
    query(collection(db, 'users', uid, 'companies'), where('ownerId', '==', uid))
  );
  for (const d of compSnap.docs) {
    await deleteCompany(uid, 'firebase', d.id);
  }
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
