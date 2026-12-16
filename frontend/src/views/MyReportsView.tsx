import React from 'react';
import { FileText, Download, Calendar, BarChart3, AlertCircle, Eye } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export const MyReportsView: React.FC = () => {
  const sampleReports = [
    {
      id: 'REP-2026-081',
      title: 'Comprehensive Aptitude & Personality Profile',
      date: 'Oct 24, 2026',
      status: 'Ready',
      scores: {
        analytical: 92,
        spatial: 84,
        verbal: 88,
        consistency: 96
      },
      recommendedFields: ['Computer Systems Architecture', 'Robotics & Automation']
    },
    {
      id: 'REP-2026-045',
      title: 'STEM Affinity & Problem-Solving Diagnostic',
      date: 'Oct 15, 2026',
      status: 'Ready',
      scores: {
        analytical: 89,
        spatial: 81,
        verbal: 85,
        consistency: 94
      },
      recommendedFields: ['Applied Mathematics', 'Computational Physics']
    }
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Badge variant="primary" size="sm">
              Diagnostics
            </Badge>
            <span className="text-xs text-slate-400">Validated Reports Repository</span>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">My Assessment Reports</h2>
          <p className="text-xs sm:text-sm text-slate-300">
            Review detailed analytical breakdowns, score percentiles, and university recommendation sheets.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<BarChart3 className="w-4 h-4" />}
          onClick={() => alert('Comparative analytics will be enabled once multiple assessments are logged.')}
        >
          Compare Scores
        </Button>
      </div>

      {/* Reports List */}
      <div className="space-y-4">
        {sampleReports.map((report) => (
          <Card key={report.id} variant="default" className="border-slate-800">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="p-1.5 rounded-lg bg-purple-950/40 text-purple-400 border border-purple-500/20">
                    <FileText className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-mono text-purple-300">{report.id}</span>
                  <Badge variant="success" size="sm">
                    {report.status}
                  </Badge>
                </div>
                <h3 className="text-base font-bold text-white">{report.title}</h3>
                <div className="flex items-center space-x-4 text-xs text-slate-400">
                  <span className="flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>Generated: {report.date}</span>
                  </span>
                  <span>Primary Fit: {report.recommendedFields.join(', ')}</span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center space-x-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Eye className="w-3.5 h-3.5" />}
                  onClick={() => alert(`Previewing report ${report.id}`)}
                >
                  Preview
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => alert('PDF generation engine is scheduled for future sprint.')}
                >
                  Download PDF
                </Button>
              </div>
            </div>

            {/* Score Grid Preview */}
            <div className="mt-4 pt-4 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/60 text-center">
                <span className="text-[10px] uppercase text-slate-500 block">Analytical</span>
                <span className="text-sm font-bold text-purple-300">{report.scores.analytical}%</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/60 text-center">
                <span className="text-[10px] uppercase text-slate-500 block">Spatial</span>
                <span className="text-sm font-bold text-indigo-300">{report.scores.spatial}%</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/60 text-center">
                <span className="text-[10px] uppercase text-slate-500 block">Verbal</span>
                <span className="text-sm font-bold text-cyan-300">{report.scores.verbal}%</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/60 text-center">
                <span className="text-[10px] uppercase text-slate-500 block">Reliability</span>
                <span className="text-sm font-bold text-emerald-300">{report.scores.consistency}%</span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Notice Banner */}
      <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 flex items-start space-x-3 text-xs text-slate-400">
        <AlertCircle className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
        <div>
          <span className="text-slate-300 font-semibold block">PDF Rendering & Export Service</span>
          Report summaries shown above are structured mock records. PDF document generation and automated download endpoints will be implemented in subsequent phases.
        </div>
      </div>
    </div>
  );
};
