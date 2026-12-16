import React, { useState } from 'react';
import { Search, Send, ChevronDown } from 'lucide-react';

export const HelpSupportView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const faqs = [
    {
      q: 'How does GeniusPie calculate my Scholarship Match %?',
      a: 'Every match is evaluated deterministically against verified Knowledge Graph criteria (income thresholds, academic percentage, state domicile, and mandatory documents). We never invent or hallucinate scholarship listings.'
    },
    {
      q: 'How are Genius Test scores calculated?',
      a: 'Genius Test reports use transparent raw and percentage accuracy across cognitive dimensions classified into Developing (<50%), Proficient (50–74%), Advanced (75–89%), and Exceptional (90%+). They are educational indicators, not clinical diagnoses.'
    },
    {
      q: 'Why is moving an application to SUBMITTED sometimes blocked?',
      a: 'To prevent rejected applications, the Application Tracker enforces mandatory document requirements (such as an Income Certificate or Marksheet) before allowing submission.'
    },
    {
      q: 'How does under-18 guardian consent work?',
      a: 'Minor profiles (age < 18) require verified parental consent in Profile Settings before external application tracking is enabled.'
    }
  ];

  const filteredFaqs = faqs.filter(
    (f) =>
      !query.trim() ||
      f.q.toLowerCase().includes(query.toLowerCase()) ||
      f.a.toLowerCase().includes(query.toLowerCase())
  );

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setSubmitted(true);
    setSubject('');
    setDetails('');
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Centered Search Bar */}
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Help &amp; Support Center
        </h2>
        <p className="text-sm text-slate-500">
          Search verified answers or reach our human academic support team.
        </p>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search FAQs (e.g., Income Certificate, NRI Quota, Genius Test)..."
            className="w-full bg-white border border-slate-200 rounded-2xl pl-11 pr-4 py-3 text-sm text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* 2-Column Layout: Accordions + Human Support Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="text-base font-bold text-slate-900">Frequently Asked Questions</h3>
          {filteredFaqs.map((faq, idx) => (
            <details
              key={idx}
              className="group bg-white rounded-2xl border border-slate-200 p-4 shadow-xs"
            >
              <summary className="flex items-center justify-between text-sm font-bold text-slate-800 cursor-pointer list-none">
                <span>{faq.q}</span>
                <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform shrink-0" />
              </summary>
              <p className="text-xs text-slate-600 leading-relaxed mt-3 pt-3 border-t border-slate-100">
                {faq.a}
              </p>
            </details>
          ))}
        </div>

        <form
          onSubmit={handleSubmitTicket}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 h-fit"
        >
          <h3 className="text-base font-bold text-slate-900">Human Support Ticket</h3>
          <p className="text-xs text-slate-500">
            Need help with a scholarship deadline or document verification? Send us a message.
          </p>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Help verifying NSP Income Certificate"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Details</label>
            <textarea
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe your question..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
            />
          </div>

          {submitted && (
            <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-xs font-semibold text-green-700">
              Support ticket logged. Our academic ops team will respond shortly.
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Submit Support Request</span>
          </button>
        </form>
      </div>
    </div>
  );
};
