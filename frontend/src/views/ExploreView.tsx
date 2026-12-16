import React, { useState } from 'react';
import { Briefcase, GraduationCap, ChevronRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';

export const ExploreView: React.FC = () => {
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const domains = [
    { id: 'all', label: 'All Disciplines' },
    { id: 'tech', label: 'AI & Computer Science' },
    { id: 'bio', label: 'Medicine & Healthcare' },
    { id: 'business', label: 'FinTech & Economics' },
    { id: 'design', label: 'Design & Human Media' }
  ];

  const careerTracks = [
    {
      domain: 'tech',
      title: 'Artificial Intelligence & Robotics Engineer',
      growth: '+32% Growth',
      degree: 'B.Tech / B.S. in Computer Science & Robotics',
      skills: ['Machine Learning', 'Linear Algebra', 'Python / C++', 'Computer Vision']
    },
    {
      domain: 'bio',
      title: 'Computational Genomicist',
      growth: '+24% Growth',
      degree: 'B.S. in Bioinformatics / Biomedical Engineering',
      skills: ['Molecular Biology', 'NextGen Sequencing', 'R & Bioconductor', 'Data Modeling']
    },
    {
      domain: 'business',
      title: 'Quantitative Risk Analyst',
      growth: '+18% Growth',
      degree: 'B.S. in Financial Mathematics / Quantitative Economics',
      skills: ['Stochastic Calculus', 'Algorithmic Trading', 'Risk Governance', 'Time Series']
    },
    {
      domain: 'design',
      title: 'Human-Centered XR Systems Designer',
      growth: '+28% Growth',
      degree: 'B.Des / B.S. in Cognitive Systems & Interaction',
      skills: ['Spatial Computing', '3D UI Frameworks', 'Usability Testing', 'Unity/Unreal']
    }
  ];

  const filteredTracks = careerTracks.filter((track) => {
    const matchesDomain = selectedDomain === 'all' || track.domain === selectedDomain;
    const matchesSearch =
      track.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      track.skills.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesDomain && matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <Badge variant="primary" size="sm">
            Exploration Hub
          </Badge>
          <span className="text-xs text-slate-400">Curated Academic Pathways</span>
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">Explore Careers & Academic Streams</h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
          Browse vetted careers, degree requirements, and emerging industries aligned with global trends.
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {domains.map((dom) => (
            <button
              key={dom.id}
              onClick={() => setSelectedDomain(dom.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                selectedDomain === dom.id
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {dom.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <Input
            placeholder="Search pathways or skills..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Grid of Careers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTracks.map((item, idx) => (
          <Card key={idx} variant="interactive" className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <span className="p-2 rounded-lg bg-purple-950/40 border border-purple-500/20 text-purple-400">
                  <Briefcase className="w-4 h-4" />
                </span>
                <Badge variant="success" size="sm">
                  {item.growth}
                </Badge>
              </div>
              <CardTitle className="text-base">{item.title}</CardTitle>
              <CardDescription className="flex items-center space-x-1.5 mt-1">
                <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{item.degree}</span>
              </CardDescription>
            </CardHeader>

            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {item.skills.map((skill, sIdx) => (
                  <Badge key={sIdx} variant="outline" size="sm">
                    {skill}
                  </Badge>
                ))}
              </div>
            </CardContent>

            <CardFooter className="justify-between text-xs text-purple-300">
              <span className="text-slate-400">View Curriculum Roadmap</span>
              <ChevronRight className="w-4 h-4 text-purple-400" />
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};
