import React, { useState } from 'react';
import { Check, Plane, Lock, CheckSquare, Square } from 'lucide-react';

export const ConciergeView: React.FC = () => {
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    passport: true,
    aps: false,
    blockedAccount: false,
    offerLetter: true
  });

  const toggleItem = (key: string) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const visaItems = [
    { key: 'offerLetter', label: 'Official University / Scholarship Offer Letter' },
    { key: 'passport', label: 'Valid Passport (minimum 12 months validity)' },
    { key: 'aps', label: 'APS India Certificate / Embassy Attestation' },
    { key: 'blockedAccount', label: 'Financial Proof / Blocked Account Confirmation' }
  ];

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Post-Selection Concierge
        </h2>
        <p className="text-sm text-slate-500">
          Your guided timeline from offer acceptance to campus arrival.
        </p>
      </div>

      {/* Centered Vertical Stepper Timeline */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 lg:p-8">
        <div className="border-l-2 border-slate-200 ml-4 space-y-8">
          {/* Step 1: Completed */}
          <div className="relative pl-8">
            <div className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center absolute -left-[17px] top-0 ring-4 ring-white">
              <Check className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-green-600">
              Completed
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              1. Offer Letter &amp; Scholarship Acceptance
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Admission offer verified and enrollment deposit checklist cleared.
            </p>
          </div>

          {/* Step 2: Active Visa Node */}
          <div className="relative pl-8">
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center absolute -left-[17px] top-0 ring-4 ring-indigo-100 animate-pulse">
              <Plane className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              In Progress
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              2. Student Visa &amp; Embassy Documentation
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-3">
              Complete the mandatory pre-visa verification items below before scheduling biometrics.
            </p>

            {/* Inline Document Checklist Card */}
            <div className="rounded-xl bg-indigo-50/50 border border-indigo-100 p-4 space-y-2.5">
              {visaItems.map((item) => {
                const done = Boolean(checklist[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleItem(item.key)}
                    className="w-full flex items-center space-x-2.5 text-left text-xs cursor-pointer"
                  >
                    {done ? (
                      <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className={done ? 'text-slate-500 line-through' : 'text-slate-800 font-medium'}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Locked Accommodation Node */}
          <div className="relative pl-8 opacity-65">
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center absolute -left-[17px] top-0 ring-4 ring-white">
              <Lock className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Locked (Unlocks after Visa Approval)
            </span>
            <h3 className="text-base font-bold text-slate-700 mt-0.5">
              3. Verified Student Housing &amp; Forex Card
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Reserve university dorms, airport pickup, and zero-markup student forex cards.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
