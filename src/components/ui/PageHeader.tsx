import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Lightbulb } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  description: string;
  howToTip: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  howToTip,
  actions,
}) => {
  const [tipOpen, setTipOpen] = useState(false);

  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold font-display text-[#1F1B3A] tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-[#5A5D76]">{description}</p>
        </div>
        {actions && <div className="flex items-center gap-2.5 flex-wrap shrink-0">{actions}</div>}
      </div>

      <div className="border border-[#E2E5F0] bg-white rounded-lg">
        <button
          type="button"
          onClick={() => setTipOpen((v) => !v)}
          aria-expanded={tipOpen}
          className="w-full flex items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-[#1F1B3A] hover:bg-[#F9FAFD] rounded-lg transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Lightbulb className="w-3.5 h-3.5 text-[#FF6B4A]" />
            How to use this page
          </span>
          {tipOpen ? (
            <ChevronDown className="w-4 h-4 text-[#5A5D76]" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#5A5D76]" />
          )}
        </button>
        {tipOpen && (
          <div className="px-4 pb-3 pt-1 text-sm text-[#5A5D76] border-t border-[#E2E5F0] leading-relaxed">
            {howToTip}
          </div>
        )}
      </div>
    </div>
  );
};
