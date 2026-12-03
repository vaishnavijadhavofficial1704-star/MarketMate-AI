import React, { useState, useRef, useEffect } from 'react';
import { HelpCircle } from 'lucide-react';
import { METRIC_GLOSSARY } from '../../utils/calculations';

interface InfoTooltipProps {
  metricKey?: string;
  title?: string;
  description?: string;
  formula?: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  metricKey,
  title,
  description,
  formula,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const entry = metricKey ? METRIC_GLOSSARY[metricKey] : undefined;
  const displayTitle = title || entry?.name || 'Metric info';
  const displayDesc = description || entry?.plainEnglish || 'Not enough data';
  const displayFormula = formula || entry?.formula;

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={`Explain ${displayTitle}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[#5A5D76] hover:text-[#1F1B3A] hover:bg-[#ECEEF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1B3A] transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          role="tooltip"
          className="absolute z-40 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 rounded-lg bg-[#1F1B3A] text-white text-xs shadow-lg pointer-events-none"
        >
          <div className="font-semibold text-white mb-1">{displayTitle}</div>
          <p className="text-slate-200 leading-relaxed">{displayDesc}</p>
          {displayFormula && (
            <div className="mt-2 pt-2 border-t border-white/15 text-[11px] text-[#2EC4B6] font-mono-nums">
              Formula: {displayFormula}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
