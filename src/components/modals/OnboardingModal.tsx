import React, { useState } from 'react';
import { Building2, Upload, BarChart3, CheckCircle2, ArrowRight, X } from 'lucide-react';
import { NavSection } from '../../types/marketing';

interface OnboardingModalProps {
  open: boolean;
  initialStep: number;
  onStepChange: (step: number) => void;
  onSkip: () => void;
  onFinish: (targetPage?: NavSection) => void;
  onOpenAddCompany: () => void;
}

const STEPS = [
  {
    title: '1. Add or review your company workspace',
    body: 'MarketMate AI separates each client or brand into its own workspace. We pre-loaded "TechNova Solutions (Sample)" so you can explore right away, or click below to add your own company.',
    icon: Building2,
    actionLabel: 'Add my company',
  },
  {
    title: '2. Add or import marketing posts',
    body: 'Enter posts manually or upload a CSV/XLSX spreadsheet from Instagram, LinkedIn, or Facebook. If you only have public likes and comments, MarketMate AI automatically switches to ER by followers.',
    icon: Upload,
    actionLabel: 'Go to Data Entry & Import',
  },
  {
    title: '3. View your Dashboard, Advisor & Reports',
    body: 'Every KPI uses exact formulas with zero invented numbers. Once your data is in, run the Smart Advisor and generate a printable multi-page Company Analysis Report.',
    icon: BarChart3,
    actionLabel: 'Open Dashboard',
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  initialStep,
  onStepChange,
  onSkip,
  onFinish,
  onOpenAddCompany,
}) => {
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 0), 2));

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;

  const goNext = () => {
    if (step < 2) {
      const next = step + 1;
      setStep(next);
      onStepChange(next);
    } else {
      onFinish('dashboard');
    }
  };

  const handlePrimaryAction = () => {
    if (step === 0) {
      onSkip();
      onOpenAddCompany();
    } else if (step === 1) {
      onFinish('data');
    } else {
      onFinish('dashboard');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 bg-[#1F1B3A]/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E2E5F0] rounded-xl max-w-lg w-full p-6 shadow-xl space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#5A5D76]">
            Getting started · Step {step + 1} of 3
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#5A5D76] hover:text-[#1F1B3A] cursor-pointer"
          >
            Skip guide
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => {
                setStep(idx);
                onStepChange(idx);
              }}
              aria-label={`Step ${idx + 1}`}
              className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                idx <= step ? 'bg-[#2EC4B6]' : 'bg-[#E2E5F0]'
              }`}
            />
          ))}
        </div>

        <div className="space-y-3">
          <div className="w-11 h-11 rounded-lg bg-[#1F1B3A]/5 flex items-center justify-center text-[#1F1B3A]">
            <Icon className="w-6 h-6" />
          </div>
          <h2 id="onboarding-title" className="text-xl font-bold font-display text-[#1F1B3A]">
            {current.title}
          </h2>
          <p className="text-sm text-[#5A5D76] leading-relaxed">{current.body}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E5F0]">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="px-4 py-2 rounded-lg border border-[#E2E5F0] text-sm font-medium text-[#1F1B3A] hover:bg-[#F4F5FA] transition-colors cursor-pointer"
          >
            {current.actionLabel}
          </button>

          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#1F1B3A] text-white text-sm font-medium hover:bg-[#2d2852] transition-colors cursor-pointer"
          >
            {step === 2 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#2EC4B6]" />
                Finish setup
              </>
            ) : (
              <>
                Next step
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
