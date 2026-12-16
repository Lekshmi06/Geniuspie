import React from 'react';
import { Play, FileCheck2, BrainCircuit, ArrowRight } from 'lucide-react';

export const LearnPracticeView: React.FC = () => {
  const mockTests = [
    {
      title: 'KEAM / JEE Logical & Quantitative Mock #4',
      questions: '60 Questions • 90 mins',
      status: 'Ready'
    },
    {
      title: 'IELTS Academic Reading & Listening Drill',
      questions: '40 Questions • 60 mins',
      status: 'Completed (7.5 Band)'
    },
    {
      title: 'MEXT Undergraduate Math & Reasoning Set',
      questions: '30 Questions • 45 mins',
      status: 'Ready'
    }
  ];

  const weaknessTopics = [
    {
      topic: 'Multi-Step Conditional Deduction',
      accuracy: 58,
      recommendation: 'Complete 15 targeted syllogism drills'
    },
    {
      topic: '3D Spatial Rotation Matrices',
      accuracy: 64,
      recommendation: 'Review visual transformation walkthrough'
    },
    {
      topic: 'Data Interpretation & Ratios',
      accuracy: 82,
      recommendation: 'On track for Advanced tier'
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          LMS &amp; Coaching
        </h2>
        <p className="text-sm text-slate-500">
          Targeted exam prep, mock tests, and cognitive drill sets linked to your admission goals.
        </p>
      </div>

      {/* Active Course Progress Banner */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 p-6 lg:p-8 space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
            Active Track • 68% Complete
          </span>
          <h3 className="text-xl lg:text-2xl font-extrabold text-slate-900">
            Entrance &amp; Scholarship Aptitude Bootcamp
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Master pattern recognition, quantitative reasoning, and verbal comprehension for KEAM, CUSAT CAT, and MEXT screening exams.
          </p>
          <div className="max-w-md space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-500">
              <span>Module 7 of 10: Abstract Matrices</span>
              <span className="text-indigo-600">68%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-indigo-600 rounded-full w-[68%]" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-indigo-700 to-indigo-900 p-6 lg:p-8 text-white flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-indigo-200 uppercase tracking-wider">
              Up Next
            </p>
            <p className="text-base font-bold">Timed Logical Deduction Sprint (20m)</p>
          </div>
          <button className="w-full py-3 rounded-xl bg-white hover:bg-indigo-50 text-indigo-900 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer">
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Learning</span>
          </button>
        </div>
      </div>

      {/* 2-Column Mock Tests & AI Weakness Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-indigo-600" />
              <span>Mock Tests</span>
            </h3>
            <span className="text-xs text-slate-400">{mockTests.length} Available</span>
          </div>
          <div className="space-y-3">
            {mockTests.map((t, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-slate-800">{t.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{t.questions}</p>
                </div>
                <button className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 text-xs font-semibold text-indigo-600 inline-flex items-center gap-1 cursor-pointer shrink-0">
                  <span>{t.status === 'Ready' ? 'Start' : 'Review'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-indigo-600" />
              <span>AI Weakness Analysis</span>
            </h3>
            <span className="text-xs text-slate-400">From Genius Test</span>
          </div>
          <div className="space-y-4">
            {weaknessTopics.map((w, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-800">{w.topic}</span>
                  <span className={w.accuracy < 65 ? 'text-amber-600' : 'text-green-600'}>
                    {w.accuracy}% Accuracy
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      w.accuracy < 65 ? 'bg-amber-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${w.accuracy}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">{w.recommendation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
