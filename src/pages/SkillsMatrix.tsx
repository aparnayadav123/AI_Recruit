import React, { useState, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Award } from 'lucide-react';
import api from '../api';
import { useSearchHighlight } from '../hooks/useSearchHighlight';
import { useSearch } from '../contexts/SearchContext';

const SKILLS_MATRIX_CACHE_KEY = 'recruitai_skills_matrix_cache_v1';

const SkillsMatrix: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const highlightCandidateId = searchParams.get('highlight');
  void location;
  const { highlightKeyword } = useSearch();
  const initialCache = React.useMemo(() => {
    try {
      const raw = localStorage.getItem(SKILLS_MATRIX_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }, []);
  const [candidates, setCandidates] = useState<any[]>(initialCache?.candidates || []);
  const [skillMatrices, setSkillMatrices] = useState<{ [key: string]: any }>(initialCache?.skillMatrices || {});
  const [isLoading, setIsLoading] = useState(!initialCache);
  const [error, setError] = useState<string | null>(null);

  // Scroll the matched candidate's row into view + highlight the keyword.
  useEffect(() => {
    if (!highlightCandidateId || candidates.length === 0) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(`skills-row-${highlightCandidateId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
    return () => window.clearTimeout(t);
  }, [highlightCandidateId, candidates.length]);
  useSearchHighlight(highlightKeyword, [candidates.length, isLoading]);

  const fetchData = async () => {
    setError(null);
    try {
      const [candidatesRes, latestRes] = await Promise.all([
        api.get('/candidates?size=100'),
        api.get('/skill-matrix/latest').catch(() => null),
      ]);
      const rawCandidates = Array.isArray(candidatesRes.data)
        ? candidatesRes.data
        : (candidatesRes.data?.content || []);
      const candidatesData = rawCandidates.filter((c: any, index: number, self: any[]) =>
        index === self.findIndex((t: any) => 
          (t.id && t.id === c.id) || 
          (t.email && c.email && t.email.toLowerCase() === c.email.toLowerCase()) || 
          (t.name && c.name && t.name.trim().toLowerCase() === c.name.trim().toLowerCase())
        )
      );
      setCandidates(candidatesData);

      let matrices: { [key: string]: any } = {};
      if (latestRes && latestRes.data && typeof latestRes.data === 'object') {
        matrices = latestRes.data;
      } else {
        // Fallback if /skill-matrix/latest isn't deployed yet
        await Promise.all(candidatesData.map(async (c: any) => {
          try {
            const res = await api.get(`/skill-matrix/candidate/${c.id}`);
            if (res.data && res.data.length > 0) {
              matrices[c.id] = res.data[0];
            }
          } catch (e) {
            console.error(`Failed to load matrix for ${c.name}`, e);
          }
        }));
      }
      setSkillMatrices(matrices);
      try {
        localStorage.setItem(SKILLS_MATRIX_CACHE_KEY, JSON.stringify({ candidates: candidatesData, skillMatrices: matrices }));
      } catch { /* ignore */ }
    } catch (err) {
      console.error('Error fetching data:', err);
      if (!initialCache) setError('Failed to load skills matrix.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-4 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-300 shadow-sm transition-all duration-300">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg text-white shadow-lg shadow-blue-100/50">
            <Award size={16} />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-0.5 leading-none">
              <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest leading-none">Competency Analysis</span>
            </div>
            <h2 className="text-lg font-black text-gray-900 tracking-tight leading-none">Skills Matrix</h2>
            <p className="text-[10px] text-gray-600 font-medium leading-none mt-1">Dynamic proficiency analysis based on resume content.</p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-300 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-slate-200">
          <table className="w-full min-w-[760px] table-fixed text-left border-collapse">
            <colgroup>
              <col className="w-[22%]" />
              <col className="w-[60%]" />
              <col className="w-[18%]" />
            </colgroup>
            <thead className="bg-slate-100 border-b border-slate-300">
              <tr className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="px-4 py-3 border-r border-slate-300 whitespace-nowrap">Candidate</th>
                <th className="px-4 py-3 border-r border-slate-300 whitespace-nowrap">Extracted Proficiency Matrix</th>
                <th className="px-4 py-3 whitespace-nowrap">Core Strength</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {isLoading && candidates.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-6 py-12 text-center text-gray-600 text-xs font-semibold uppercase tracking-wider">Detecting skills...</td>
                </tr>
              ) : !isLoading && error && candidates.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-3">
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">{error}</div>
                  </td>
                </tr>
              ) : (
                candidates.map((candidate) => {
                  const matrix = skillMatrices[candidate.id];
                  const metrics = matrix?.skillMetrics || [];
                  const topMetric = metrics.length > 0 ? metrics[0] : null;

                  return (
                    <tr key={candidate.id} id={`skills-row-${candidate.id}`} className={`hover:bg-slate-50/80 transition-colors border-b border-slate-200 last:border-b-0 ${highlightCandidateId === candidate.id ? 'bg-blue-50 ring-2 ring-blue-500/40 ring-inset' : ''}`}>
                      <td className="px-4 py-3 border-r border-slate-200 align-middle">
                        <div className="font-semibold text-slate-900 text-[13px] truncate" title={candidate.name}>{candidate.name}</div>
                        <div className="text-[11px] font-semibold text-blue-600 truncate mt-0.5" title={candidate.role || 'Candidate'}>{candidate.role || 'Candidate'}</div>
                      </td>
                      <td className="px-4 py-3 border-r border-slate-200 align-middle">
                        <div className="flex flex-wrap gap-1.5">
                          {metrics.length > 0 ? (
                            metrics.slice(0, 8).map((m: any, idx: number) => (
                              <div
                                key={idx}
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap
                                  ${m.percentage >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                    m.percentage >= 50 ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                    'bg-slate-50 text-slate-700 border-slate-300'
                                  }`}
                              >
                                <span>{m.skill}</span>
                                <span className="font-bold opacity-80">{m.percentage}%</span>
                              </div>
                            ))
                          ) : (
                            <span className="text-slate-400 italic text-xs font-medium">Analysis pending...</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {topMetric ? (
                            <>
                              <div className="text-base font-bold text-slate-900 tabular-nums leading-none shrink-0">{topMetric.percentage}%</div>
                              <div className="min-w-0">
                                <div className="text-[10px] text-slate-500 uppercase font-semibold tracking-wider leading-none mb-1">Top Skill</div>
                                <div className="font-bold text-slate-800 text-xs truncate leading-none" title={topMetric.skill}>{topMetric.skill}</div>
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400 text-xs font-semibold uppercase">N/A</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SkillsMatrix;
