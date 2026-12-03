import React from 'react';
import { BookOpen, PlayCircle } from 'lucide-react';
import { METRIC_GLOSSARY } from '../utils/calculations';
import { PageHeader } from '../components/ui/PageHeader';

interface HelpPageProps {
  onReopenOnboarding: () => void;
}

export const HelpPage: React.FC<HelpPageProps> = ({ onReopenOnboarding }) => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Help & Metric Glossary"
        description="Plain-English how-to guide and exact formulas for every metric in MarketMate AI."
        howToTip="Bookmark this page whenever you need a quick refresher on how Engagement Rate, CTR, CPC, or ROI are calculated."
        actions={
          <button
            type="button"
            onClick={onReopenOnboarding}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F1B3A] text-white text-xs font-semibold hover:bg-[#2d2852] cursor-pointer"
          >
            <PlayCircle className="w-4 h-4" />
            Launch 3-step onboarding
          </button>
        }
      />

      <div className="bg-white border border-[#E2E5F0] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#2EC4B6]" />
          <h2 className="text-lg font-bold font-display text-[#1F1B3A]">
            Quick Start Guide (5 Minutes)
          </h2>
        </div>

        <ol className="list-decimal pl-5 space-y-2.5 text-sm text-[#5A5D76] leading-relaxed">
          <li>
            <strong className="text-[#1F1B3A]">Select or create a company:</strong> Use the top bar switcher to choose &ldquo;TechNova Solutions (Sample)&rdquo; or click &ldquo;+ Add company&rdquo; for your own startup or client.
          </li>
          <li>
            <strong className="text-[#1F1B3A]">Enter or import post data:</strong> Go to <em>Data</em> to log posts manually or upload a CSV/XLSX export. Turn on &ldquo;Public data only&rdquo; if you only have likes, comments, and follower counts.
          </li>
          <li>
            <strong className="text-[#1F1B3A]">Schedule content:</strong> Use <em>Planner</em> to drag-and-drop upcoming posts across days and track Draft, Planned, Published, and Needs Review statuses.
          </li>
          <li>
            <strong className="text-[#1F1B3A]">Control budget & run the Advisor:</strong> Log paid ad campaigns in <em>Budget</em> to monitor over-budget warnings and ROI, then open <em>Advisor</em> for ranked goal- and budget-aware recommendations.
          </li>
          <li>
            <strong className="text-[#1F1B3A]">Generate a handover report:</strong> Open <em>Reports</em> to export a multi-page A4 PDF or Word-friendly HTML analysis report for your team or client.
          </li>
        </ol>
      </div>

      <div className="bg-white border border-[#E2E5F0] rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold font-display text-[#1F1B3A]">
          Complete Metric Glossary & Formulas
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E5F0] text-[#5A5D76]">
              <tr>
                <th className="py-2.5 px-3">Metric</th>
                <th className="py-2.5 px-3">Plain-English Explanation</th>
                <th className="py-2.5 px-3">Exact Formula</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E5F0]">
              {Object.values(METRIC_GLOSSARY).map((entry) => (
                <tr key={entry.key}>
                  <td className="py-3 px-3 font-semibold text-[#1F1B3A] whitespace-nowrap">
                    {entry.name}
                  </td>
                  <td className="py-3 px-3 text-[#5A5D76]">{entry.plainEnglish}</td>
                  <td className="py-3 px-3 font-mono-nums text-[#1F1B3A]">{entry.formula}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#5A5D76]">
          Data honesty rule: Whenever an input is missing or a denominator equals zero, MarketMate AI always displays <strong>N/A</strong> (&ldquo;Not enough data&rdquo;) instead of 0.
        </p>
      </div>
    </div>
  );
};
