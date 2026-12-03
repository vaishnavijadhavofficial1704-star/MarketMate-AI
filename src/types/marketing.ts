export type Platform = 'Instagram' | 'LinkedIn' | 'Facebook';
export type ContentFormat = 'Reel' | 'Carousel' | 'Image' | 'Video' | 'Text' | 'Story';
export type MarketingGoal = 'Awareness' | 'Traffic' | 'Leads' | 'Conversions';
export type PlannerStatus = 'Draft' | 'Planned' | 'Published' | 'Needs Review';
export type Sentiment = 'Positive' | 'Neutral' | 'Negative';
export type DataSufficiency = 'High' | 'Moderate' | 'Low' | 'Not enough';

export type NavSection =
  | 'dashboard'
  | 'data'
  | 'planner'
  | 'analytics'
  | 'budget'
  | 'advisor'
  | 'feedback'
  | 'audit'
  | 'reports'
  | 'settings'
  | 'help';

export interface SentimentLexicon {
  positive: string[];
  neutral: string[];
  negative: string[];
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  authMode: 'firebase' | 'local';
  onboardingCompleted: boolean;
  onboardingStep: number;
  lexiconPositive: string[];
  lexiconNeutral: string[];
  lexiconNegative: string[];
}

export interface Company {
  id: string;
  ownerId: string;
  name: string;
  industry: string;
  instagramHandle: string;
  linkedinHandle: string;
  facebookHandle: string;
  targetAudience: string;
  mainGoal: MarketingGoal;
  monthlyBudgetInr: number;
  followersCount: number;
  notes: string;
  isSample: boolean;
  auditHasBio: boolean;
  auditHasLink: boolean;
  auditHasHighlights: boolean;
  auditHasContact: boolean;
  auditConsistentBranding: boolean;
  auditNotes: string;
}

export interface MarketingPost {
  id: string;
  ownerId: string;
  companyId: string;
  date: string; // YYYY-MM-DD
  hour: number | null; // 0-23 or null
  platform: Platform;
  format: ContentFormat;
  caption: string;
  hashtags: string[];
  likes: number;
  comments: number;
  shares: number | null;
  saves: number | null;
  views: number | null;
  reach: number | null;
  impressions: number | null;
  linkClicks: number | null;
  followersAtPost: number | null;
  isPublicOnly: boolean;
}

export interface PlannerItem {
  id: string;
  ownerId: string;
  companyId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  platform: Platform;
  topic: string;
  format: ContentFormat;
  caption: string;
  hashtags: string[];
  campaignId: string;
  status: PlannerStatus;
}

export interface Campaign {
  id: string;
  ownerId: string;
  companyId: string;
  name: string;
  platform: Platform;
  goal: MarketingGoal;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  plannedBudget: number;
  actualSpend: number;
  impressions: number | null;
  clicks: number | null;
  leads: number | null;
  conversions: number | null;
  revenue: number | null;
}

export interface FeedbackItem {
  id: string;
  ownerId: string;
  companyId: string;
  text: string;
  platform: Platform | 'Other';
  date: string; // YYYY-MM-DD
  sentiment: Sentiment;
  matchedKeywords: string[];
}

export interface CompanyWorkspaceData {
  company: Company;
  posts: MarketingPost[];
  planner: PlannerItem[];
  campaigns: Campaign[];
  feedback: FeedbackItem[];
}

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  profile: Pick<
    UserProfile,
    'displayName' | 'onboardingCompleted' | 'onboardingStep' | 'lexiconPositive' | 'lexiconNeutral' | 'lexiconNegative'
  >;
  workspaces: CompanyWorkspaceData[];
}
