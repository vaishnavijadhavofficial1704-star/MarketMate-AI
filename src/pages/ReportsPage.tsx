import React, { useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import {
  Download,
  Printer,
  FileText,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  Campaign,
  Company,
  FeedbackItem,
  MarketingPost,
} from '../types/marketing';
import {
  aggregateCampaignMetrics,
  aggregatePostMetrics,
  calcCPC,
  calcCostPerConversion,
  calcCTR,
  calcConversionRate,
  calcEngagementRate,
  calcPostingFrequency,
  calcROI,
  daysBetweenInclusive,
  formatINR,
  formatNum,
  formatPct,
  getDateDaysAgo,
  getTodayStr,
  METRIC_GLOSSARY,
} from '../utils/calculations';
import { generateAdvisorOutput } from '../utils/advisor';
import { computeAccountAudit, hasCallToAction } from '../utils/audit';
import { exportPostsToCSV, exportPostsToExcel } from '../utils/csvAndExcel';
import { getTopRecurringWords } from '../utils/sentiment';
import { PageHeader } from '../components/ui/PageHeader';

interface ReportsPageProps {
  company: Company;
  posts: MarketingPost[];
  campaigns: Campaign[];
  feedback: FeedbackItem[];
  preparedByDefault: string;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const SECTION_LABELS = [
  { id: 'cover', label: '1. Cover page' },
  { id: 'summary', label: '2. Executive summary' },
  { id: 'snapshot', label: '3. Account snapshot' },
  { id: 'content', label: '4. Content performance' },
  { id: 'engagement', label: '5. Audience & engagement analysis' },
  { id: 'timing', label: '6. Posting-time & frequency analysis' },
  { id: 'hashtags', label: '7. Hashtag & caption analysis' },
  { id: 'budget', label: '8. Budget & campaign results' },
  { id: 'feedback', label: '9. Customer feedback summary' },
  { id: 'recommendations', label: '10. Recommendations' },
  { id: 'actionPlan', label: '11. 30-day action plan' },
  { id: 'targets', label: '12. KPI targets for next month' },
  { id: 'appendix', label: '13. Appendix & glossary' },
] as const;

type SectionId = (typeof SECTION_LABELS)[number]['id'];

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const ReportsPage: React.FC<ReportsPageProps> = ({
  company,
  posts,
  campaigns,
  feedback,
  preparedByDefault,
  onToast,
}) => {
  const [startDate, setStartDate] = useState(getDateDaysAgo(44));
  const [endDate, setEndDate] = useState(getTodayStr());
  const [coverTitle, setCoverTitle] = useState('Digital Marketing Performance & Strategy Analysis');
  const [preparedBy, setPreparedBy] = useState(preparedByDefault);
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [included, setIncluded] = useState<Record<SectionId, boolean>>({
    cover: true,
    summary: true,
    snapshot: true,
    content: true,
    engagement: true,
    timing: true,
    hashtags: true,
    budget: true,
    feedback: true,
    recommendations: true,
    actionPlan: true,
    targets: true,
    appendix: true,
  });
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const reportRef = useRef<HTMLDivElement>(null);

  const filteredPosts = useMemo(
    () => posts.filter((p) => p.date >= startDate && p.date <= endDate),
    [posts, startDate, endDate]
  );

  const filteredCampaigns = useMemo(
    () =>
      campaigns.filter(
        (c) =>
          (c.startDate <= endDate && c.endDate >= startDate) ||
          (!c.startDate && !c.endDate)
      ),
    [campaigns, startDate, endDate]
  );

  const filteredFeedback = useMemo(
    () => feedback.filter((f) => f.date >= startDate && f.date <= endDate),
    [feedback, startDate, endDate]
  );

  const daysCount = Math.max(1, daysBetweenInclusive(startDate, endDate));
  const postAgg = useMemo(
    () => aggregatePostMetrics(filteredPosts, company.followersCount),
    [filteredPosts, company.followersCount]
  );
  const campAgg = useMemo(
    () => aggregateCampaignMetrics(filteredCampaigns),
    [filteredCampaigns]
  );
  const audit = useMemo(
    () => computeAccountAudit(company, filteredPosts),
    [company, filteredPosts]
  );
  const advisor = useMemo(
    () =>
      generateAdvisorOutput({
        posts: filteredPosts,
        campaigns: filteredCampaigns,
        companyFollowers: company.followersCount,
        goal: company.mainGoal,
        budgetInr: company.monthlyBudgetInr,
      }),
    [filteredPosts, filteredCampaigns, company]
  );

  const postingFreq = calcPostingFrequency(filteredPosts.length, daysCount);

  const platformSummary = useMemo(() => {
    const map = new Map<string, { posts: number; erSum: number; erCount: number; reachSum: number }>();
    for (const p of filteredPosts) {
      const cur = map.get(p.platform) || { posts: 0, erSum: 0, erCount: 0, reachSum: 0 };
      cur.posts += 1;
      cur.reachSum += p.reach ?? 0;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value != null) {
        cur.erSum += er.value;
        cur.erCount += 1;
      }
      map.set(p.platform, cur);
    }
    return Array.from(map.entries()).map(([platform, v]) => ({
      platform,
      posts: v.posts,
      avgER: v.erCount > 0 ? v.erSum / v.erCount : null,
      totalReach: v.reachSum,
    }));
  }, [filteredPosts, company.followersCount]);

  const formatSummary = useMemo(() => {
    const map = new Map<string, { posts: number; erSum: number; erCount: number }>();
    for (const p of filteredPosts) {
      const cur = map.get(p.format) || { posts: 0, erSum: 0, erCount: 0 };
      cur.posts += 1;
      const er = calcEngagementRate(p, company.followersCount);
      if (er.value != null) {
        cur.erSum += er.value;
        cur.erCount += 1;
      }
      map.set(p.format, cur);
    }
    return Array.from(map.entries()).map(([format, v]) => ({
      format,
      posts: v.posts,
      avgER: v.erCount > 0 ? v.erSum / v.erCount : null,
    }));
  }, [filteredPosts, company.followersCount]);

  const rankedPosts = useMemo(() => {
    return [...filteredPosts]
      .map((p) => ({
        post: p,
        er: calcEngagementRate(p, company.followersCount).value,
      }))
      .sort((a, b) => (b.er ?? -1) - (a.er ?? -1));
  }, [filteredPosts, company.followersCount]);

  const weekdayStats = useMemo(() => {
    const map = new Map<number, { count: number; erSum: number; erCount: number }>();
    for (const p of filteredPosts) {
      const d = new Date(`${p.date}T00:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const wd = d.getDay();
      const cur = map.get(wd) || { count: 0, erSum: 0, erCount: 0 };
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
        posts: v?.count || 0,
        avgER: v && v.erCount > 0 ? v.erSum / v.erCount : null,
      };
    });
  }, [filteredPosts, company.followersCount]);

  const hashtagAnalysis = useMemo(() => {
    if (filteredPosts.length === 0) return null;
    const avgTags =
      filteredPosts.reduce((s, p) => s + p.hashtags.length, 0) / filteredPosts.length;
    const avgCaptionLen =
      filteredPosts.reduce((s, p) => s + p.caption.length, 0) / filteredPosts.length;
    const ctaPct =
      (filteredPosts.filter((p) => hasCallToAction(p.caption)).length /
        filteredPosts.length) *
      100;
    return { avgTags, avgCaptionLen, ctaPct };
  }, [filteredPosts]);

  const feedbackSummary = useMemo(() => {
    const counts = { Positive: 0, Neutral: 0, Negative: 0 };
    for (const f of filteredFeedback) counts[f.sentiment] += 1;
    const words = getTopRecurringWords(filteredFeedback.map((f) => f.text), 8);
    return { counts, words };
  }, [filteredFeedback]);

  const executiveBullets = useMemo(() => {
    const bullets: string[] = [];
    bullets.push(
      `Analysed ${filteredPosts.length} published post${filteredPosts.length === 1 ? '' : 's'} and ${filteredCampaigns.length} campaign${filteredCampaigns.length === 1 ? '' : 's'} between ${startDate} and ${endDate} (Overall Audit Score: ${audit.totalScore}/100).`
    );
    bullets.push(
      postAgg.avgER != null
        ? `Average engagement rate was ${formatPct(postAgg.avgER)} with ${formatNum(postAgg.totalReach)} total reach and ${formatNum(postAgg.totalInteractions)} interactions.`
        : 'Not enough reach or follower data to calculate engagement rate for this range.'
    );
    if (audit.bestFormat && audit.bestPlatform) {
      bullets.push(
        `Top-performing content combination in this period: ${audit.bestPlatform.platform} (${formatPct(audit.bestPlatform.avgER)} avg ER) and ${audit.bestFormat.format} format (${formatPct(audit.bestFormat.avgER)} avg ER).`
      );
    } else {
      bullets.push('Not enough post format data to determine top-performing format and platform.');
    }
    if (filteredCampaigns.length > 0) {
      bullets.push(
        `Total paid campaign spend was ${formatINR(campAgg.totalSpend)} generating ${formatNum(campAgg.totalLeads)} leads, ${formatNum(campAgg.totalConversions)} conversions, and ${formatPct(campAgg.roi)} ROI.`
      );
    } else {
      bullets.push('No paid campaigns were recorded during this date range.');
    }
    const topRec = advisor.recommendations[0];
    if (topRec) {
      bullets.push(
        `Primary recommendation for ${company.mainGoal}: prioritize ${topRec.platform} ${topRec.format} (${topRec.recommendedFrequency}) — Data sufficiency: ${advisor.sufficiency}.`
      );
    }
    return bullets;
  }, [filteredPosts, filteredCampaigns, startDate, endDate, audit, postAgg, campAgg, advisor, company.mainGoal]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    setDownloadingPdf(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const sections = reportRef.current.querySelectorAll<HTMLElement>('.report-section-page');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const printableW = pageWidth - margin * 2;

      for (let i = 0; i < sections.length; i += 1) {
        if (i > 0) pdf.addPage();
        const canvas = await html2canvas(sections[i], {
          scale: 2,
          backgroundColor: '#FFFFFF',
          useCORS: true,
        });
        const imgData = canvas.toDataURL('image/png');
        const imgHeight = (canvas.height * printableW) / canvas.width;
        const maxH = pageHeight - 24;
        const finalW = imgHeight > maxH ? (printableW * maxH) / imgHeight : printableW;
        const finalH = imgHeight > maxH ? maxH : imgHeight;
        pdf.addImage(imgData, 'PNG', margin, margin, finalW, finalH);

        pdf.setFontSize(8);
        pdf.setTextColor(90, 93, 118);
        pdf.text(
          `Based only on the data provided; results are not guaranteed. · Page ${i + 1} of ${sections.length}`,
          margin,
          pageHeight - 6
        );
      }

      pdf.save(`${company.name.replace(/\s+/g, '_')}_Analysis_Report.pdf`);
      onToast('success', 'PDF report downloaded.');
    } catch (err) {
      onToast(
        'error',
        err instanceof Error
          ? `PDF export failed (${err.message}). You can also use Print / Save PDF.`
          : 'PDF export failed.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadWordHtml = () => {
    if (!reportRef.current) return;
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${coverTitle} - ${company.name}</title>
<style>
  body { font-family: Arial, sans-serif; color: #1F1B3A; line-height: 1.5; max-width: 820px; margin: 24px auto; padding: 0 16px; }
  h1, h2, h3 { color: #1F1B3A; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12px; }
  th, td { border: 1px solid #D5D9E6; padding: 6px 8px; text-align: left; }
  th { background: #F4F5FA; }
  .section { margin-bottom: 28px; page-break-after: always; }
  .footer { margin-top: 24px; font-size: 11px; color: #5A5D76; border-top: 1px solid #D5D9E6; padding-top: 8px; }
</style>
</head>
<body>
${reportRef.current.innerHTML}
<div class="footer">Based only on the data provided; results are not guaranteed.</div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${company.name.replace(/\s+/g, '_')}_Report.doc`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('success', 'Word-friendly HTML report downloaded.');
  };

  const toggleSection = (id: SectionId) => {
    setIncluded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const reportPagesCount = [
    included.cover,
    included.summary || included.snapshot,
    included.content || included.engagement,
    included.timing || included.hashtags,
    included.budget || included.feedback,
    included.recommendations || included.actionPlan || included.targets,
    included.appendix,
  ].filter(Boolean).length;

  let pageCounter = 0;
  const nextPageNumber = () => {
    pageCounter += 1;
    return pageCounter;
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Company Analysis Reports"
          description="Generate a printable, multi-page A4 client analysis report from your real data."
          howToTip="Configure your date range, cover title, optional logo, and sections below. Use 'Download PDF' for an instant multi-page PDF, 'Print / Save PDF' for browser A4 printing, or 'Download Word-friendly HTML' to edit in Word/Google Docs."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={downloadingPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                {downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadWordHtml}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                Word-friendly HTML
              </button>
              <button
                type="button"
                onClick={() =>
                  exportPostsToExcel(
                    filteredPosts,
                    `${company.name.replace(/\s+/g, '_')}_analysed_posts.xlsx`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() =>
                  exportPostsToCSV(
                    filteredPosts,
                    `${company.name.replace(/\s+/g, '_')}_analysed_posts.csv`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E5F0] bg-white text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer whitespace-nowrap"
              >
                Export CSV
              </button>
            </div>
          }
        />

        {/* Report Wizard Configurator */}
        <div className="bg-white border border-[#E2E5F0] rounded-xl p-5 space-y-5 mb-6">
          <h2 className="text-base font-bold font-display text-[#1F1B3A]">
            Report Wizard Configuration
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Start date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">End date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs font-mono-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Cover title</label>
              <input
                type="text"
                value={coverTitle}
                onChange={(e) => setCoverTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Prepared by</label>
              <input
                type="text"
                value={preparedBy}
                onChange={(e) => setPreparedBy(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#E2E5F0]">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E5F0] text-xs font-semibold text-[#1F1B3A] hover:bg-[#F4F5FA] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {logoDataUrl ? 'Change company logo' : 'Upload logo (optional)'}
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="sr-only" />
            </label>
            {logoDataUrl && (
              <button
                type="button"
                onClick={() => setLogoDataUrl('')}
                className="text-xs text-[#FF6B4A] font-medium cursor-pointer"
              >
                Remove logo
              </button>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold text-[#1F1B3A] mb-2">Sections to include</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {SECTION_LABELS.map((sec) => (
                <label
                  key={sec.id}
                  className="inline-flex items-center gap-2 text-xs text-[#1F1B3A] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={included[sec.id]}
                    onChange={() => toggleSection(sec.id)}
                    className="rounded border-[#E2E5F0]"
                  />
                  <span>{sec.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Printable A4 Multi-page Report Preview */}
      <div ref={reportRef} className="space-y-6 print-only-full">
        {/* Page 1: Cover Page */}
        {included.cover && (
          <section className="report-section-page bg-white border border-[#E2E5F0] rounded-xl p-10 min-h-[760px] flex flex-col justify-between">
            <div className="flex items-start justify-between gap-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#2EC4B6]">
                  MarketMate AI · Client Analysis Report
                </div>
                <h1 className="mt-4 text-3xl font-bold font-display text-[#1F1B3A] leading-tight max-w-xl">
                  {coverTitle}
                </h1>
              </div>
              {logoDataUrl && (
                <img
                  src={logoDataUrl}
                  alt={`${company.name} logo`}
                  className="w-20 h-20 object-contain rounded-lg border border-[#E2E5F0]"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-8 border-y border-[#E2E5F0] text-sm">
              <div className="space-y-1.5">
                <div className="text-xs text-[#5A5D76]">Company / Client</div>
                <div className="text-lg font-bold text-[#1F1B3A]">{company.name}</div>
                <div className="text-xs text-[#5A5D76]">
                  {company.industry || 'IT & Digital Services'}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs text-[#5A5D76]">Social Handles</div>
                <div className="text-xs text-[#1F1B3A]">
                  Instagram: {company.instagramHandle || 'Not provided'}
                </div>
                <div className="text-xs text-[#1F1B3A]">
                  LinkedIn: {company.linkedinHandle || 'Not provided'}
                </div>
                <div className="text-xs text-[#1F1B3A]">
                  Facebook: {company.facebookHandle || 'Not provided'}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs text-[#5A5D76]">Analysis Period</div>
                <div className="text-sm font-mono-nums font-semibold text-[#1F1B3A]">
                  {startDate} to {endDate} ({daysCount} days)
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs text-[#5A5D76]">Prepared By</div>
                <div className="text-sm font-semibold text-[#1F1B3A]">{preparedBy || 'Analyst'}</div>
                <div className="text-xs text-[#5A5D76]">Generated on {getTodayStr()}</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#5A5D76] pt-4">
              <span>Based only on the data provided; results are not guaranteed.</span>
              <span>
                Page {nextPageNumber()} of {reportPagesCount}
              </span>
            </div>
          </section>
        )}

        {/* Page 2: Executive Summary + Account Snapshot */}
        {(included.summary || included.snapshot) && (
          <section className="report-section-page report-page-break bg-white border border-[#E2E5F0] rounded-xl p-8 space-y-6">
            {included.summary && (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#E2E5F0] pb-2">
                  <h2 className="text-lg font-bold font-display text-[#1F1B3A]">
                    2. Executive Summary
                  </h2>
                  <span className="text-xs font-mono-nums font-bold text-[#1F1B3A]">
                    Audit Score: {audit.totalScore} / 100
                  </span>
                </div>
                <ul className="list-disc pl-5 space-y-2 text-xs text-[#1F1B3A] leading-relaxed">
                  {executiveBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            )}

            {included.snapshot && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  3. Account Snapshot
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Followers</div>
                    <div className="text-base font-bold font-mono-nums text-[#1F1B3A]">
                      {company.followersCount > 0 ? formatNum(company.followersCount) : 'N/A'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Posts Analysed</div>
                    <div className="text-base font-bold font-mono-nums text-[#1F1B3A]">
                      {filteredPosts.length}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Posting Frequency</div>
                    <div className="text-base font-bold font-mono-nums text-[#1F1B3A]">
                      {postingFreq != null ? `${formatNum(postingFreq, 1)}/wk` : 'N/A'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Primary Goal</div>
                    <div className="text-base font-bold text-[#1F1B3A]">{company.mainGoal}</div>
                  </div>
                </div>
                <p className="text-xs text-[#5A5D76]">
                  Data sources & limitations: Metrics reflect user-entered and CSV/XLSX-imported records for {company.name}. Public-only posts use (Likes + Comments) / Followers × 100 where private reach is unavailable.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#5A5D76] pt-4 border-t border-[#E2E5F0]">
              <span>Based only on the data provided; results are not guaranteed.</span>
              <span>
                Page {nextPageNumber()} of {reportPagesCount}
              </span>
            </div>
          </section>
        )}

        {/* Page 3: Content Performance & Engagement Analysis */}
        {(included.content || included.engagement) && (
          <section className="report-section-page report-page-break bg-white border border-[#E2E5F0] rounded-xl p-8 space-y-6">
            {included.content && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  4. Content Performance
                </h2>
                {filteredPosts.length === 0 ? (
                  <p className="text-xs text-[#5A5D76]">Not enough data to analyse</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-xs font-bold text-[#1F1B3A] mb-2">By Platform</h3>
                      <table className="w-full text-xs border border-[#E2E5F0]">
                        <thead className="bg-[#F4F5FA]">
                          <tr>
                            <th className="p-2 text-left">Platform</th>
                            <th className="p-2 text-right">Posts</th>
                            <th className="p-2 text-right">Avg ER</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E5F0]">
                          {platformSummary.map((r) => (
                            <tr key={r.platform}>
                              <td className="p-2">{r.platform}</td>
                              <td className="p-2 text-right font-mono-nums">{r.posts}</td>
                              <td className="p-2 text-right font-mono-nums">{formatPct(r.avgER)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div>
                      <h3 className="text-xs font-bold text-[#1F1B3A] mb-2">By Format</h3>
                      <table className="w-full text-xs border border-[#E2E5F0]">
                        <thead className="bg-[#F4F5FA]">
                          <tr>
                            <th className="p-2 text-left">Format</th>
                            <th className="p-2 text-right">Posts</th>
                            <th className="p-2 text-right">Avg ER</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E5F0]">
                          {formatSummary.map((r) => (
                            <tr key={r.format}>
                              <td className="p-2">{r.format}</td>
                              <td className="p-2 text-right font-mono-nums">{r.posts}</td>
                              <td className="p-2 text-right font-mono-nums">{formatPct(r.avgER)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {included.engagement && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  5. Audience & Engagement Analysis
                </h2>
                {filteredPosts.length === 0 ? (
                  <p className="text-xs text-[#5A5D76]">Not enough data to analyse</p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-[#F4F5FA]">
                        <div className="text-[#5A5D76]">Total Reach</div>
                        <div className="font-bold font-mono-nums text-[#1F1B3A]">
                          {formatNum(postAgg.totalReach)}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#F4F5FA]">
                        <div className="text-[#5A5D76]">Total Interactions</div>
                        <div className="font-bold font-mono-nums text-[#1F1B3A]">
                          {formatNum(postAgg.totalInteractions)}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#F4F5FA]">
                        <div className="text-[#5A5D76]">Average ER</div>
                        <div className="font-bold font-mono-nums text-[#1F1B3A]">
                          {formatPct(postAgg.avgER)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <div className="font-bold text-[#1F1B3A] mb-1.5">Top 3 Posts</div>
                        <ul className="space-y-1.5">
                          {rankedPosts.slice(0, 3).map(({ post, er }) => (
                            <li key={post.id} className="p-2 rounded bg-[#F9FAFD] border border-[#E2E5F0]">
                              <div className="font-semibold">
                                {post.platform} {post.format} · {post.date} ({formatPct(er)})
                              </div>
                              <div className="text-[#5A5D76] truncate">
                                {post.caption || '(No caption)'}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-bold text-[#1F1B3A] mb-1.5">Lowest 3 Posts</div>
                        <ul className="space-y-1.5">
                          {rankedPosts
                            .slice(-3)
                            .reverse()
                            .map(({ post, er }) => (
                              <li key={post.id} className="p-2 rounded bg-[#F9FAFD] border border-[#E2E5F0]">
                                <div className="font-semibold">
                                  {post.platform} {post.format} · {post.date} ({formatPct(er)})
                                </div>
                                <div className="text-[#5A5D76] truncate">
                                  {post.caption || '(No caption)'}
                                </div>
                              </li>
                            ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#5A5D76] pt-4 border-t border-[#E2E5F0]">
              <span>Based only on the data provided; results are not guaranteed.</span>
              <span>
                Page {nextPageNumber()} of {reportPagesCount}
              </span>
            </div>
          </section>
        )}

        {/* Page 4: Timing, Frequency, Hashtags & Caption */}
        {(included.timing || included.hashtags) && (
          <section className="report-section-page report-page-break bg-white border border-[#E2E5F0] rounded-xl p-8 space-y-6">
            {included.timing && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  6. Posting-Time & Frequency Analysis
                </h2>
                {filteredPosts.length === 0 ? (
                  <p className="text-xs text-[#5A5D76]">Not enough data to analyse</p>
                ) : (
                  <>
                    <p className="text-xs text-[#5A5D76]">{advisor.timingAdvice.explanation}</p>
                    <table className="w-full text-xs border border-[#E2E5F0]">
                      <thead className="bg-[#F4F5FA]">
                        <tr>
                          <th className="p-2 text-left">Weekday</th>
                          <th className="p-2 text-right">Posts</th>
                          <th className="p-2 text-right">Avg ER</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E5F0]">
                        {weekdayStats.map((w) => (
                          <tr key={w.day}>
                            <td className="p-2">{w.day}</td>
                            <td className="p-2 text-right font-mono-nums">{w.posts}</td>
                            <td className="p-2 text-right font-mono-nums">{formatPct(w.avgER)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </div>
            )}

            {included.hashtags && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  7. Hashtag & Caption Analysis
                </h2>
                {!hashtagAnalysis ? (
                  <p className="text-xs text-[#5A5D76]">Not enough data to analyse</p>
                ) : (
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#F4F5FA]">
                      <div className="text-[#5A5D76]">Avg Hashtags / Post</div>
                      <div className="font-bold font-mono-nums text-[#1F1B3A]">
                        {formatNum(hashtagAnalysis.avgTags, 1)}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4F5FA]">
                      <div className="text-[#5A5D76]">Avg Caption Length</div>
                      <div className="font-bold font-mono-nums text-[#1F1B3A]">
                        {formatNum(hashtagAnalysis.avgCaptionLen, 0)} chars
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F4F5FA]">
                      <div className="text-[#5A5D76]">Posts With Clear CTA</div>
                      <div className="font-bold font-mono-nums text-[#1F1B3A]">
                        {formatPct(hashtagAnalysis.ctaPct, 0)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#5A5D76] pt-4 border-t border-[#E2E5F0]">
              <span>Based only on the data provided; results are not guaranteed.</span>
              <span>
                Page {nextPageNumber()} of {reportPagesCount}
              </span>
            </div>
          </section>
        )}

        {/* Page 5: Budget & Campaign Results + Customer Feedback */}
        {(included.budget || included.feedback) && (
          <section className="report-section-page report-page-break bg-white border border-[#E2E5F0] rounded-xl p-8 space-y-6">
            {included.budget && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  8. Budget & Campaign Results
                </h2>
                {filteredCampaigns.length === 0 ? (
                  <p className="text-xs text-[#5A5D76]">Not enough data to analyse</p>
                ) : (
                  <table className="w-full text-xs border border-[#E2E5F0]">
                    <thead className="bg-[#F4F5FA]">
                      <tr>
                        <th className="p-2 text-left">Campaign</th>
                        <th className="p-2 text-right">Spend</th>
                        <th className="p-2 text-right">CTR</th>
                        <th className="p-2 text-right">CPC</th>
                        <th className="p-2 text-right">Conv. Rate</th>
                        <th className="p-2 text-right">ROI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E5F0]">
                      {filteredCampaigns.map((c) => (
                        <tr key={c.id}>
                          <td className="p-2 font-medium">{c.name}</td>
                          <td className="p-2 text-right font-mono-nums">{formatINR(c.actualSpend)}</td>
                          <td className="p-2 text-right font-mono-nums">
                            {formatPct(calcCTR(c.clicks, c.impressions))}
                          </td>
                          <td className="p-2 text-right font-mono-nums">
                            {formatINR(calcCPC(c.actualSpend, c.clicks), 0)}
                          </td>
                          <td className="p-2 text-right font-mono-nums">
                            {formatPct(calcConversionRate(c.conversions, c.clicks))}
                          </td>
                          <td className="p-2 text-right font-mono-nums">
                            {formatPct(calcROI(c.revenue, c.actualSpend))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {included.feedback && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  9. Customer Feedback Summary
                </h2>
                {filteredFeedback.length === 0 ? (
                  <p className="text-xs text-[#5A5D76]">Not enough data to analyse</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    <div>
                      Comments analysed: <strong>{filteredFeedback.length}</strong> · Positive:{' '}
                      <strong>{feedbackSummary.counts.Positive}</strong> · Neutral:{' '}
                      <strong>{feedbackSummary.counts.Neutral}</strong> · Negative:{' '}
                      <strong>{feedbackSummary.counts.Negative}</strong>
                    </div>
                    <div>
                      Recurring terms:{' '}
                      {feedbackSummary.words.map((w) => `${w.word} (${w.count})`).join(', ')}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#5A5D76] pt-4 border-t border-[#E2E5F0]">
              <span>Based only on the data provided; results are not guaranteed.</span>
              <span>
                Page {nextPageNumber()} of {reportPagesCount}
              </span>
            </div>
          </section>
        )}

        {/* Page 6: Recommendations, 30-day Action Plan, KPI Targets */}
        {(included.recommendations || included.actionPlan || included.targets) && (
          <section className="report-section-page report-page-break bg-white border border-[#E2E5F0] rounded-xl p-8 space-y-6">
            {included.recommendations && (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#E2E5F0] pb-2">
                  <h2 className="text-lg font-bold font-display text-[#1F1B3A]">
                    10. Advisor Recommendations
                  </h2>
                  <span className="text-xs text-[#5A5D76]">
                    Sufficiency: <strong>{advisor.sufficiency}</strong>
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {advisor.recommendations.map((r) => (
                    <div key={r.rank} className="p-3 rounded-lg bg-[#F9FAFD] border border-[#E2E5F0]">
                      <div className="font-bold text-[#1F1B3A]">
                        #{r.rank} {r.platform} {r.format} ({r.recommendedFrequency})
                      </div>
                      <p className="text-[#5A5D76] mt-0.5">{r.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {included.actionPlan && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  11. 30-Day Action Plan
                </h2>
                <table className="w-full text-xs border border-[#E2E5F0]">
                  <thead className="bg-[#F4F5FA]">
                    <tr>
                      <th className="p-2 text-left">Week</th>
                      <th className="p-2 text-left">Focus Action</th>
                      <th className="p-2 text-left">Channel</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E5F0]">
                    <tr>
                      <td className="p-2 font-semibold">Week 1</td>
                      <td className="p-2">
                        Fix missing profile checklist items and schedule 3 posts on top format
                      </td>
                      <td className="p-2">{advisor.recommendations[0]?.platform || 'Primary'}</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-semibold">Week 2</td>
                      <td className="p-2">
                        Test CTA variations and post during recommended time slots
                      </td>
                      <td className="p-2">{advisor.recommendations[1]?.platform || 'Secondary'}</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-semibold">Week 3</td>
                      <td className="p-2">
                        Review mid-month CPC & cost per conversion; pause over-budget underperformers
                      </td>
                      <td className="p-2">All active campaigns</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-semibold">Week 4</td>
                      <td className="p-2">
                        Import updated metrics, classify comments, and generate next monthly review
                      </td>
                      <td className="p-2">All channels</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {included.targets && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
                  12. KPI Targets for Next Month
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Target Posting Pace</div>
                    <div className="font-bold font-mono-nums text-[#1F1B3A]">3+ posts / week</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Target Avg ER</div>
                    <div className="font-bold font-mono-nums text-[#1F1B3A]">
                      {postAgg.avgER != null ? formatPct(postAgg.avgER * 1.1) : '3.00%+'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Budget Cap</div>
                    <div className="font-bold font-mono-nums text-[#1F1B3A]">
                      {formatINR(company.monthlyBudgetInr)}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F4F5FA]">
                    <div className="text-[#5A5D76]">Audit Score Target</div>
                    <div className="font-bold font-mono-nums text-[#1F1B3A]">
                      {Math.min(100, Math.max(80, audit.totalScore + 10))} / 100
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#5A5D76] pt-4 border-t border-[#E2E5F0]">
              <span>Based only on the data provided; results are not guaranteed.</span>
              <span>
                Page {nextPageNumber()} of {reportPagesCount}
              </span>
            </div>
          </section>
        )}

        {/* Page 7: Appendix & Glossary */}
        {included.appendix && (
          <section className="report-section-page report-page-break bg-white border border-[#E2E5F0] rounded-xl p-8 space-y-5">
            <h2 className="text-lg font-bold font-display text-[#1F1B3A] border-b border-[#E2E5F0] pb-2">
              13. Appendix: Methodology, Formulas & Glossary
            </h2>
            <p className="text-xs text-[#5A5D76] leading-relaxed">
              All metrics are computed deterministically from entered or imported records. Any metric with missing input data or a zero denominator is reported as N/A rather than zero.
            </p>
            <table className="w-full text-xs border border-[#E2E5F0]">
              <thead className="bg-[#F4F5FA]">
                <tr>
                  <th className="p-2 text-left">Metric</th>
                  <th className="p-2 text-left">Plain-English Meaning</th>
                  <th className="p-2 text-left">Exact Formula</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5F0]">
                {Object.values(METRIC_GLOSSARY).map((m) => (
                  <tr key={m.key}>
                    <td className="p-2 font-semibold">{m.name}</td>
                    <td className="p-2 text-[#5A5D76]">{m.plainEnglish}</td>
                    <td className="p-2 font-mono-nums">{m.formula}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between text-[11px] text-[#5A5D76] pt-4 border-t border-[#E2E5F0]">
              <span>Based only on the data provided; results are not guaranteed.</span>
              <span>
                Page {nextPageNumber()} of {reportPagesCount}
              </span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
