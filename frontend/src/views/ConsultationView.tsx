import React from 'react';
import { Calendar, Video, Clock, Star, MessageSquare } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export const ConsultationView: React.FC = () => {
  const mentors = [
    {
      name: 'Dr. Aris Thorne',
      title: 'Principal STEM Career Advisor',
      affiliation: 'Ex-Admissions Board & IEEE Senior Fellow',
      rating: '4.98',
      reviews: 142,
      specialties: ['Engineering Degrees', 'AI / Robotics Pathways', 'US/UK College Admissions'],
      nextAvailable: 'Tomorrow, 3:00 PM'
    },
    {
      name: 'Elena Rostova, M.Ed.',
      title: 'Global Scholarship & Financial Aid Specialist',
      affiliation: 'Fulbright Alum & Higher Ed Strategist',
      rating: '4.95',
      reviews: 98,
      specialties: ['Merit Scholarships', 'Ivy League SOPs', 'European Grants'],
      nextAvailable: 'Oct 28, 5:30 PM'
    },
    {
      name: 'Marcus Chen',
      title: 'FinTech & Quantitative Careers Coach',
      affiliation: 'Quantitative Systems Director',
      rating: '4.92',
      reviews: 86,
      specialties: ['Quantitative Finance', 'Math & CS Double Majors', 'Wall Street Internships'],
      nextAvailable: 'Oct 29, 2:00 PM'
    }
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <Badge variant="primary" size="sm">
            Mentorship
          </Badge>
          <span className="text-xs text-slate-400">1-on-1 Personalized Advisory</span>
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">Expert Career & Admissions Consultation</h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
          Book dedicated video sessions with accredited education counselors, admissions evaluators, and senior industry mentors.
        </p>
      </div>

      {/* Value Proposition Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center space-x-3">
          <Video className="w-5 h-5 text-purple-400" />
          <div>
            <span className="text-[10px] uppercase text-slate-500 font-semibold block">Session Mode</span>
            <span className="text-xs sm:text-sm font-bold text-white">45-Min 1-on-1 HD Video</span>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center space-x-3">
          <Calendar className="w-5 h-5 text-indigo-400" />
          <div>
            <span className="text-[10px] uppercase text-slate-500 font-semibold block">Flexible Scheduling</span>
            <span className="text-xs sm:text-sm font-bold text-white">Instant Rescheduling</span>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center space-x-3">
          <MessageSquare className="w-5 h-5 text-emerald-400" />
          <div>
            <span className="text-[10px] uppercase text-slate-500 font-semibold block">Follow-Up Support</span>
            <span className="text-xs sm:text-sm font-bold text-white">Post-Session Action Plan</span>
          </div>
        </div>
      </div>

      {/* Mentors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {mentors.map((m, idx) => (
          <Card key={idx} variant="default" className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-1 text-amber-400 text-xs font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  <span>{m.rating}</span>
                  <span className="text-slate-500">({m.reviews})</span>
                </div>
                <Badge variant="outline" size="sm">
                  Verified Mentor
                </Badge>
              </div>

              <CardTitle className="text-base">{m.name}</CardTitle>
              <CardDescription className="text-purple-300 font-medium">
                {m.title}
              </CardDescription>
              <p className="text-[11px] text-slate-400 mt-1">{m.affiliation}</p>
            </CardHeader>

            <CardContent>
              <div className="space-y-2">
                <span className="text-[10px] uppercase text-slate-500 font-semibold block">Focus Areas:</span>
                <div className="flex flex-wrap gap-1">
                  {m.specialties.map((s, sIdx) => (
                    <Badge key={sIdx} variant="primary" size="sm">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex-col items-stretch space-y-2 pt-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center space-x-1">
                  <Clock className="w-3 h-3 text-slate-500" />
                  <span>Next Slot:</span>
                </span>
                <span className="font-semibold text-slate-200">{m.nextAvailable}</span>
              </div>
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                onClick={() => alert(`Booking integration with ${m.name} will be connected in future milestones.`)}
              >
                Request Slot
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};
