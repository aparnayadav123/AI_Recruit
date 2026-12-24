import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, MapPin, Users, User, Clock, MoreVertical, Briefcase, X, IndianRupee, Calendar, GraduationCap, Building2, Search, CheckCircle, Download, Mail, Phone, ExternalLink } from 'lucide-react';
import api from '../api';
import { formatCandidateId } from '../utils';
import { useSearchHighlight } from '../hooks/useSearchHighlight';
import { useSearch } from '../contexts/SearchContext';

// API base URL - configured in vite.config.ts proxy
const API_URL = '/jobs';

interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  department: string;
  type: string;
  employmentType: string;
  salary: string;
  experienceLevel: string;
  skills: { name: string; weight: number }[];
  education: string[];
  industry: string;
  benefits: string[];
  remote: boolean;
  deadline: string;
  status: 'Open' | 'Hold' | 'Closed' | 'Active' | 'Draft' | 'Cancelled' | 'Archived';
  postedDate: string;
  applicants: number;
  description: string;
  createdAt: string;
  requirements?: string[];
  responsibilities?: string[];
  publishedToCareers?: boolean;
}

interface JobFormData {
  title: string;
  description: string;
  company: string;
  department: string;
  location: string;
  employmentType: 'Full-time' | 'Part-time' | 'Contract' | 'Internship' | 'Temporary';
  remote: boolean;
  salary: string;
  experienceLevel: 'Entry Level' | 'Mid Level' | 'Senior Level' | 'Lead' | 'Manager';
  skills: string[];
  education: string[];
  industry: string;
  benefits: string[];
  deadline: string;
  status: 'Open' | 'Hold';
}

interface JobsProps {
  searchQuery?: string;
}

const JobDetailsModal = ({
  job: initialJob,
  onClose,
  onEdit,
  onDeleted
}: {
  job: Job;
  onClose: () => void;
  onEdit?: (job: Job) => void;
  onDeleted?: () => void;
}) => {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState<any[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [applicantStatusFilter, setApplicantStatusFilter] = useState('ALL');

  // Use real data only
  const job = initialJob;

  useEffect(() => {
    if (job?.id) {
      setLoadingCandidates(true);
      api.get(`/candidates/job/${job.id}`)
        .then(res => setCandidates(Array.isArray(res.data) ? res.data : []))
        .catch(err => {
          console.error("Failed to load candidates", err);
          setCandidates([]);
        })
        .finally(() => setLoadingCandidates(false));
    }
  }, [job]);

  const filteredCandidates = candidates.filter(c => {
    if (applicantStatusFilter !== 'ALL' && String(c.status || '').toLowerCase() !== applicantStatusFilter.toLowerCase()) {
      return false;
    }
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    const pool = [
      c.name || '',
      c.email || '',
      c.phone || '',
      c.status || '',
      c.source || '',
      c.sequenceId != null ? formatCandidateId(c.sequenceId) : '',
      ...(c.skills || []).map((s: any) => String(s || '')),
    ].join(' ').toLowerCase();
    return pool.includes(q);
  });

  // Export this job's applicants to an Excel-friendly CSV.
  const handleExportApplicants = () => {
    const headers = ['ID', 'Name', 'Email', 'Phone', 'Role', 'Status', 'Experience (yrs)', 'Fit Score', 'Skills', 'Source'];
    const rows = filteredCandidates.map((c: any) => [
      formatCandidateId(c.sequenceId), c.name || '', c.email || '', c.phone || '', c.role || '', c.status || '',
      c.experience ?? '', c.fitScore ?? '', (c.skills || []).join('; '), c.source || ''
    ]);
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const safeTitle = (job.title || 'job').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    link.href = URL.createObjectURL(blob);
    link.download = `applicants-${safeTitle}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  const stats = {
    total: candidates.length,
    shortlisted: candidates.filter(c => ['Shortlisted', 'Screening'].includes(c.status)).length,
    interview: candidates.filter(c => c.status === 'Interview').length,
    offer: candidates.filter(c => ['Offer', 'Hired'].includes(c.status)).length,
    rejected: candidates.filter(c => c.status === 'Rejected').length
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl my-4 flex flex-col max-h-[90vh] border border-slate-300">

        {/* Header Section */}
        <div className="p-5 border-b border-slate-300 relative bg-white">
          <button onClick={onClose} className="absolute top-4 right-4 p-1.5 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors">
            <X size={16} />
          </button>

          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0 text-blue-600 border border-blue-100 shadow-sm">
              <Briefcase size={22} />
            </div>
            <div className="flex-1 pr-8">
              <div className="flex items-center gap-2.5 flex-wrap mb-1">
                <h2 className="text-xl font-black text-gray-900 leading-tight">{job.title}</h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  ['Active', 'Open'].includes(job.status)
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : job.status === 'Cancelled'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : job.status === 'Closed'
                        ? 'bg-slate-100 text-slate-700 border-slate-300'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {job.status === 'Active' ? 'Open' : (job.status === 'Draft' ? 'Hold' : job.status)}
                </span>
                {job.publishedToCareers && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                    Live on Careers
                  </span>
                )}
                {job.remote && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    Remote
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold text-gray-600 uppercase tracking-widest">
                <div className="flex items-center gap-1.5">
                  <Building2 size={13} className="text-blue-500" />
                  <span>{job.company || 'RecruitAI'} • {job.department}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin size={13} className="text-blue-500" />
                  <span>{job.location}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock size={13} className="text-blue-500" />
                  <span>{job.employmentType || job.type || 'Full-time'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-300 bg-slate-50/50">
          <div className="p-3.5 flex flex-col items-center justify-center text-center bg-blue-50/40">
            <span className="text-[9px] font-black text-blue-700 uppercase tracking-widest mb-0.5">Total Applied</span>
            <span className="text-lg font-black text-slate-900 tabular-nums">{stats.total}</span>
          </div>
          <div className="p-3.5 flex flex-col items-center justify-center text-center">
            <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest mb-0.5">Screening / Shortlisted</span>
            <span className="text-lg font-black text-amber-700 tabular-nums">{stats.shortlisted}</span>
          </div>
          <div className="p-3.5 flex flex-col items-center justify-center text-center">
            <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest mb-0.5">Interviews</span>
            <span className="text-lg font-black text-blue-700 tabular-nums">{stats.interview}</span>
          </div>
          <div className="p-3.5 flex flex-col items-center justify-center text-center">
            <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-0.5">Offered / Hired</span>
            <span className="text-lg font-black text-emerald-700 tabular-nums">{stats.offer}</span>
          </div>
          <div className="p-3.5 flex flex-col items-center justify-center text-center">
            <span className="text-[9px] font-black text-rose-500 uppercase tracking-widest mb-0.5">Rejected</span>
            <span className="text-lg font-black text-rose-600 tabular-nums">{stats.rejected}</span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          {/* Left Column: Job Details (2/3 width) */}
          <div className="lg:col-span-2 space-y-6">

            {/* Quick Overview Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200">
              <div>
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-0.5">Salary</span>
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1">
                  <IndianRupee size={12} className="text-blue-600 shrink-0" />
                  {job.salary || 'Competitive'}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-0.5">Experience</span>
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1">
                  <Briefcase size={12} className="text-blue-600 shrink-0" />
                  {job.experienceLevel || 'Mid Level'}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-0.5">Industry</span>
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1">
                  <Building2 size={12} className="text-blue-600 shrink-0" />
                  {job.industry || 'Technology'}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-0.5">Deadline</span>
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1">
                  <Calendar size={12} className="text-blue-600 shrink-0" />
                  {job.deadline || 'Ongoing'}
                </span>
              </div>
            </div>

            {/* Job Description (Primary & Mandatory) */}
            {job.description ? (
              <section>
                <h3 className="flex items-center gap-2 text-xs font-black text-slate-900 uppercase tracking-wider mb-2.5">
                  <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
                  Job Description
                </h3>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line font-normal">
                    {job.description}
                  </p>
                </div>
              </section>
            ) : null}

            {/* Education Requirements (if present) */}
            {job.education && job.education.length > 0 && (
              <section>
                <h3 className="flex items-center gap-2 text-xs font-black text-slate-900 uppercase tracking-wider mb-2.5">
                  <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
                  Education Requirements
                </h3>
                <div className="flex flex-wrap gap-2">
                  {job.education.map((edu, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-800 text-xs font-semibold rounded-lg border border-blue-200/70">
                      <GraduationCap size={13} className="text-blue-600 shrink-0" />
                      {edu}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Requirements (ONLY if provided in seed/API) */}
            {job.requirements && job.requirements.length > 0 && (
              <section>
                <h3 className="flex items-center gap-2 text-xs font-black text-slate-900 uppercase tracking-wider mb-2.5">
                  <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
                  Key Requirements
                </h3>
                <ul className="space-y-2 bg-slate-50/60 p-4 rounded-xl border border-slate-200">
                  {job.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                      <div className="mt-2 w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0"></div>
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Responsibilities (ONLY if provided in seed/API) */}
            {job.responsibilities && job.responsibilities.length > 0 && (
              <section>
                <h3 className="flex items-center gap-2 text-xs font-black text-slate-900 uppercase tracking-wider mb-2.5">
                  <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
                  Responsibilities
                </h3>
                <ul className="space-y-2 bg-slate-50/60 p-4 rounded-xl border border-slate-200">
                  {job.responsibilities.map((res, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                      <div className="mt-2 w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0"></div>
                      <span>{res}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Benefits & Perks (ONLY if present) */}
            {job.benefits && job.benefits.length > 0 && (
              <section>
                <h3 className="flex items-center gap-2 text-xs font-black text-slate-900 uppercase tracking-wider mb-2.5">
                  <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
                  Benefits & Perks
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {job.benefits.map((ben, i) => (
                    <div key={i} className="flex items-center gap-2.5 p-3 bg-emerald-50/40 rounded-xl text-xs font-semibold text-slate-800 border border-emerald-100">
                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{ben}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Skills & Candidates (1/3 width) */}
          <div className="space-y-6">

            {/* Required Skills Card */}
            <div className="bg-white rounded-xl border border-slate-300 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">Required Skills</h3>
                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-[10px] font-bold">
                  {job.skills?.length || 0}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {job.skills?.length ? job.skills.map((skill, i) => {
                  const name = typeof skill === 'string' ? skill : skill.name;
                  const weight = typeof skill === 'object' && skill.weight ? skill.weight : null;
                  return (
                    <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-800 text-xs font-semibold rounded-lg border border-blue-200">
                      <span>{name}</span>
                      {weight ? <span className="text-blue-500 text-[10px] font-bold">({weight}%)</span> : null}
                    </span>
                  );
                }) : (
                  <p className="text-xs text-slate-400 italic">No specific skills listed.</p>
                )}
              </div>
            </div>
          </div>
          </div>

          {/* Full-Width Applicants List Section */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
                  <Users size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">Applicants List</h3>
                    <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 rounded-full text-[11px] font-black tabular-nums">
                      {candidates.length} {candidates.length === 1 ? 'Applied' : 'Applied'}
                    </span>
                    {(searchTerm || applicantStatusFilter !== 'ALL') && (
                      <span className="text-[11px] font-semibold text-slate-500">
                        (Showing {filteredCandidates.length} of {candidates.length})
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Complete list of candidates who applied or were assigned to {job.title}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                  <input
                    type="text"
                    placeholder="Search name, ID, email, skills..."
                    className="w-56 pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-500 outline-none"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <select
                  value={applicantStatusFilter}
                  onChange={(e) => setApplicantStatusFilter(e.target.value)}
                  className="py-1.5 px-3 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-700 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">All Statuses ({candidates.length})</option>
                  <option value="New">New</option>
                  <option value="Screening">Screening</option>
                  <option value="Shortlisted">Shortlisted</option>
                  <option value="Interview">Interview</option>
                  <option value="Offer">Offer</option>
                  <option value="Hired">Hired</option>
                  <option value="Rejected">Rejected</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportApplicants}
                  disabled={filteredCandidates.length === 0}
                  title="Export applicants to Excel (CSV)"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
            </div>

            {loadingCandidates ? (
              <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2.5"></div>
                <span className="text-xs font-semibold">Loading applicants...</span>
              </div>
            ) : filteredCandidates.length > 0 ? (
              <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200">
                    <tr className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                      <th className="py-2.5 px-3 w-12 text-center border-r border-slate-200/70">#</th>
                      <th className="py-2.5 px-3 w-24 border-r border-slate-200/70">ID</th>
                      <th className="py-2.5 px-3 border-r border-slate-200/70">Applicant</th>
                      <th className="py-2.5 px-3 w-20 text-center border-r border-slate-200/70">Exp</th>
                      <th className="py-2.5 px-3 w-48 border-r border-slate-200/70">Skills</th>
                      <th className="py-2.5 px-3 w-24 text-center border-r border-slate-200/70">Fit Score</th>
                      <th className="py-2.5 px-3 w-28 text-center border-r border-slate-200/70">Status</th>
                      <th className="py-2.5 px-3 w-28 border-r border-slate-200/70">Source</th>
                      <th className="py-2.5 px-3 w-24 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredCandidates.map((c, idx) => {
                      const cleanPhone = c.phone && c.phone !== 'NOT_FOUND' && c.phone !== 'Not Found' ? c.phone : null;
                      const skillsList: string[] = Array.isArray(c.skills) ? c.skills : [];
                      const fit = Number(c.fitScore || 0);
                      return (
                        <tr
                          key={c.id || idx}
                          onClick={() => navigate(`/candidates/${c.id}`)}
                          className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                        >
                          <td className="py-2.5 px-3 text-center font-bold text-slate-500 border-r border-slate-100 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-black text-[11px] text-slate-600 border-r border-slate-100 whitespace-nowrap">
                            {formatCandidateId(c.sequenceId)}
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-100">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-black shrink-0">
                                {c.name ? c.name.charAt(0).toUpperCase() : '?'}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate max-w-[200px]">
                                  {c.name || 'Unnamed Candidate'}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-slate-500 truncate max-w-[220px]">
                                  <span className="inline-flex items-center gap-1 truncate">
                                    <Mail size={10} className="shrink-0 text-slate-400" />
                                    {c.email || '—'}
                                  </span>
                                </div>
                                {cleanPhone && (
                                  <div className="inline-flex items-center gap-1 text-[10px] text-slate-500 mt-0.5">
                                    <Phone size={10} className="shrink-0 text-slate-400" />
                                    {cleanPhone}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-700 border-r border-slate-100 whitespace-nowrap">
                            {c.experience ?? 0}y
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-100">
                            {skillsList.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {skillsList.slice(0, 3).map((sk, si) => (
                                  <span key={si} className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-bold border border-indigo-100">
                                    {sk}
                                  </span>
                                ))}
                                {skillsList.length > 3 && (
                                  <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold">
                                    +{skillsList.length - 3}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center border-r border-slate-100 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                              fit >= 70 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : fit >= 40 ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {fit}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center border-r border-slate-100 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide border ${
                              c.status === 'Offer' || c.status === 'Hired' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              c.status === 'Interview' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                              c.status === 'Shortlisted' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                              c.status === 'Rejected' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}>
                              {c.status || 'New'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-100">
                            <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                              {c.source || 'Direct'}
                            </span>
                            {c.assignedBy && (
                              <div className="flex items-center gap-1 text-[9px] font-bold text-blue-600 uppercase mt-0.5">
                                <User size={9} /> {c.assignedBy.split(' ')[0]}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 group-hover:underline">
                              View <ExternalLink size={11} />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-slate-400 px-6 text-center">
                <Users className="w-8 h-8 mb-2 opacity-30 text-slate-400" />
                <p className="text-xs font-bold text-slate-600">
                  {candidates.length === 0 ? `No applicants for ${job.title} yet` : 'No applicants match your search or status filter'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {candidates.length === 0
                    ? 'Candidates who apply via OryFolks or get assigned to this job will appear here.'
                    : 'Try clearing the search box or switching status filter.'}
                </p>
                {(searchTerm || applicantStatusFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => { setSearchTerm(''); setApplicantStatusFilter('ALL'); }}
                    className="mt-2.5 text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-300 bg-slate-50/50 rounded-b-xl flex justify-between items-center">
          <button
            onClick={async () => {
              if (window.confirm('Delete this job requisition? This cannot be undone.')) {
                try {
                  await api.delete(`/jobs/${job.id}`);
                  alert('Job deleted.');
                  if (onDeleted) onDeleted();
                  else onClose();
                } catch (e: any) {
                  alert('Failed to delete job: ' + (e?.response?.data?.message || e?.message));
                }
              }
            }}
            className="text-[10px] font-black text-rose-500 hover:text-rose-600 uppercase tracking-widest transition">
            Delete Requisition
          </button>
          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                onClick={() => onEdit(job)}
                className="px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 shadow-sm rounded-lg text-[10px] font-black uppercase tracking-widest transition"
              >
                Edit Job
              </button>
            )}
            <button onClick={onClose} className="px-5 py-2 bg-white border border-slate-300 shadow-sm rounded-lg text-[10px] font-black text-slate-600 uppercase tracking-widest hover:bg-slate-50 transition">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const FIELD_RULES = {
  title:       { min: 3,  max: 100, label: 'Job Title' },
  company:     { min: 2,  max: 80,  label: 'Company' },
  department:  { min: 2,  max: 60,  label: 'Department' },
  industry:    { min: 2,  max: 60,  label: 'Industry' },
  description: { min: 30, max: 5000, label: 'Job Description' },
  location:    { min: 2,  max: 80,  label: 'Location' },
} as const;

const Jobs: React.FC<JobsProps> = ({ searchQuery = '' }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Global search lands here as `/jobs?highlight=JOB-xxx` with the keyword on
  // location.state; scroll the row and highlight the term.
  const highlightJobId = searchParams.get('highlight');
  const { highlightKeyword } = useSearch();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const initialJobsCache = React.useMemo<Job[]>(() => {
    try {
      const raw = localStorage.getItem('recruitai_jobs_list_cache_v1');
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }, []);
  const [jobs, setJobs] = useState<Job[]>(initialJobsCache);
  const [loading, setLoading] = useState(initialJobsCache.length === 0);
  const [selectedJobForDetails, setSelectedJobForDetails] = useState<Job | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Open' | 'Hold' | 'Closed' | 'Cancelled'>('all');
  const [currentSkill, setCurrentSkill] = useState('');
  const [currentEducation, setCurrentEducation] = useState('');
  const [currentBenefit, setCurrentBenefit] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [editJobId, setEditJobId] = useState<string | null>(null);
  const [pendingPublishJob, setPendingPublishJob] = useState<Job | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [formData, setFormData] = useState<JobFormData>({
    title: '',
    description: '',
    company: '',
    department: '',
    location: '',
    employmentType: 'Full-time',
    remote: false,
    salary: '',
    experienceLevel: 'Mid Level',
    skills: [],
    education: [],
    industry: '',
    benefits: [],
    deadline: '',
    status: 'Open',
  });

  const [errors, setErrors] = useState<Partial<Record<keyof JobFormData, string>>>({});
  const [successPopup, setSuccessPopup] = useState<{ title: string; message: string; subtext?: string } | null>(null);

  useEffect(() => {
    if (successPopup) {
      const timer = setTimeout(() => setSuccessPopup(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [successPopup]);

  // ... (rest of the component stays mostly the same, except for the view details integration)

  // Fetch jobs on mount
  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      if (jobs.length === 0) setLoading(true);
      const response = await api.get(API_URL);
      const list = response.data.content
        ? response.data.content
        : (Array.isArray(response.data) ? response.data : []);
      setJobs(list);
      try { localStorage.setItem('recruitai_jobs_list_cache_v1', JSON.stringify(list)); } catch { /* ignore */ }
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  // Scroll the matched job card into view when arriving from the global search.
  useEffect(() => {
    if (!highlightJobId || jobs.length === 0) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(`job-${highlightJobId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
    return () => window.clearTimeout(t);
  }, [highlightJobId, jobs.length]);

  // Wrap matching text on the page in <mark> for the global highlight keyword.
  useSearchHighlight(highlightKeyword, [jobs.length]);

  const handleInputChange = (field: keyof JobFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field in FIELD_RULES && typeof value === 'string') {
      const rule = (FIELD_RULES as any)[field];
      if (rule && value.trim().length > rule.max) {
        const msg = field === 'title'
          ? 'Job Title is required / at least 3 characters / at most 100 characters'
          : `${rule.label} is required / at least ${rule.min} / at most ${rule.max} characters`;
        setErrors(prev => ({ ...prev, [field]: msg }));
        return;
      }
    }
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleInputBlur = (field: keyof JobFormData) => {
    if (field in FIELD_RULES) {
      const rule = (FIELD_RULES as any)[field];
      const val = safeTrim(formData[field]);
      const specMsg = field === 'title'
        ? 'Job Title is required / at least 3 characters / at most 100 characters'
        : `${rule.label} is required / at least ${rule.min} / at most ${rule.max} characters`;
      if (!val) {
        if (field === 'location' && formData.remote) return;
        setErrors(prev => ({ ...prev, [field]: specMsg }));
      } else if (val.length < rule.min || val.length > rule.max) {
        setErrors(prev => ({ ...prev, [field]: specMsg }));
      }
    }
  };

  const [currentWeight, setCurrentWeight] = useState(50);

  const addSkill = () => {
    if (currentSkill.trim() && !formData.skills.some(s => s.split(':')[0].toLowerCase() === currentSkill.trim().toLowerCase())) {
      setFormData(prev => ({
        ...prev,
        skills: [...prev.skills, `${currentSkill.trim()}:${currentWeight}`]
      }));
      setCurrentSkill('');
      setCurrentWeight(50);
      if (errors.skills) {
        setErrors(prev => ({ ...prev, skills: undefined }));
      }
    }
  };

  const removeSkill = (skillPair: string) => {
    setFormData(prev => {
      const nextSkills = prev.skills.filter(s => s !== skillPair);
      if (nextSkills.length === 0) {
        setErrors(errs => ({ ...errs, skills: 'At least one required skill must be added' }));
      }
      return {
        ...prev,
        skills: nextSkills
      };
    });
  };

  const addEducation = () => {
    if (currentEducation.trim() && !formData.education.includes(currentEducation.trim())) {
      setFormData(prev => ({
        ...prev,
        education: [...prev.education, currentEducation.trim()]
      }));
      setCurrentEducation('');
    }
  };

  const removeEducation = (edu: string) => {
    setFormData(prev => ({
      ...prev,
      education: prev.education.filter(e => e !== edu)
    }));
  };

  const addBenefit = () => {
    if (currentBenefit.trim() && !formData.benefits.includes(currentBenefit.trim())) {
      setFormData(prev => ({
        ...prev,
        benefits: [...prev.benefits, currentBenefit.trim()]
      }));
      setCurrentBenefit('');
    }
  };

  const removeBenefit = (benefit: string) => {
    setFormData(prev => ({
      ...prev,
      benefits: prev.benefits.filter(b => b !== benefit)
    }));
  };

  // FIELD_RULES defined at module level.

  // Accepts Indian rupee formats with the currency prefix/suffix OPTIONAL, since the
  // input already shows a ₹ icon: "500000-1000000", "₹50,000 - ₹1,00,000", "Rs 5L - 10L",
  // "500000-1000000 INR", "₹5L - ₹10L", "5L to 10L". Rejects non-rupee currencies and invalid text.
  const SALARY_RUPEE_PATTERN = /^\s*(?:₹|rs\.?|inr)?\s*\d+(?:,\d+)*(?:\.\d+)?\s*(?:crores?|cr|lakhs?|lacs?|lac|lpa|l)?\s*(?:(?:[-–—]+|\bto\b)\s*(?:₹|rs\.?|inr)?\s*\d+(?:,\d+)*(?:\.\d+)?\s*(?:crores?|cr|lakhs?|lacs?|lac|lpa|l)?\s*)?(?:inr|lpa|per\s+annum|p\.a\.?)?\s*$/i;

  const safeTrim = (str: unknown): string => (typeof str === 'string' ? str.trim() : '');

  // Returns the error map; caller decides whether to show inline or as a banner.
  const computeErrors = (overrideSkills?: string[]): Partial<Record<keyof JobFormData, string>> => {
    const newErrors: Partial<Record<keyof JobFormData, string>> = {};
    // Mandatory fields per spec: Title, Company, Department, Industry, Description, Location
    // (Location is optional when Remote is checked).
    const REQUIRED: Array<keyof typeof FIELD_RULES> = ['title', 'company', 'department', 'industry', 'description', 'location'];

    (Object.keys(FIELD_RULES) as Array<keyof typeof FIELD_RULES>).forEach(key => {
      const rule = FIELD_RULES[key];
      const value = safeTrim(formData[key]);
      const specMsg = key === 'title'
        ? 'Job Title is required / at least 3 characters / at most 100 characters'
        : `${rule.label} is required / at least ${rule.min} / at most ${rule.max} characters`;
      if (!value) {
        if (REQUIRED.includes(key)) {
          if (key === 'location' && formData.remote) return;
          newErrors[key] = specMsg;
        }
        return; // optional + empty → no error
      }
      if (value.length < rule.min || value.length > rule.max) {
        newErrors[key] = specMsg;
      }
    });

    // Salary mandatory per BUG-033 / spec:
    // "Salary is required (in rupees...) / Salary must be in rupees (e.g. ₹5L - ₹10L)"
    const salaryVal = safeTrim(formData.salary);
    if (!salaryVal || !SALARY_RUPEE_PATTERN.test(salaryVal)) {
      newErrors.salary = 'Salary is required (in rupees...) / Salary must be in rupees (e.g. ₹5L - ₹10L)';
    }

    // Required Skills mandatory per BUG-034 / spec:
    // "At least one required skill must be added"
    const currentSkills = overrideSkills !== undefined ? overrideSkills : formData.skills;
    if (!currentSkills || currentSkills.length === 0) {
      newErrors.skills = 'At least one required skill must be added';
    }

    // Application Deadline mandatory per BUG-035 / spec:
    // "Application deadline is required / is invalid / must be today or in the future"
    const todayStr = new Date().toISOString().split('T')[0];
    if (!formData.deadline) {
      newErrors.deadline = 'Application deadline is required / is invalid / must be today or in the future';
    } else {
      const dlStr = formData.deadline.split('T')[0];
      if (dlStr < todayStr) {
        newErrors.deadline = 'Application deadline is required / is invalid / must be today or in the future';
      }
    }

    return newErrors;
  };

  const validateForm = (): boolean => {
    const newErrors = computeErrors();
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleEditJob = (job: Job) => {
    setEditJobId(job.id);
    let mappedStatus: 'Open' | 'Hold' = 'Hold';
    if (job.status === 'Active' || job.status === 'Open') mappedStatus = 'Open';
    else if (job.status === 'Draft' || job.status === 'Hold') mappedStatus = 'Hold';

    setFormData({
      title: job.title,
      description: job.description || '',
      company: job.company,
      department: job.department,
      location: job.location,
      employmentType: (job.employmentType as any) || 'Full-time',
      remote: job.remote || false,
      salary: job.salary || '',
      experienceLevel: (job.experienceLevel as any) || 'Mid Level',
      skills: job.skills.map(s => `${s.name}:${s.weight}`),
      education: job.education || [],
      industry: job.industry || '',
      benefits: job.benefits || [],
      deadline: job.deadline || '',
      status: mappedStatus,
    });
    setCurrentSkill('');
    setErrors({});
    setMenuOpenId(null);
    setIsModalOpen(true);
  };

  const handleDeleteJob = async (jobId: string) => {
    // ... (keep existing implementation)
    if (window.confirm('Are you sure you want to delete this job?')) {
      try {
        await api.delete(`${API_URL}/${jobId}`);
        fetchJobs();
        setMenuOpenId(null);
      } catch (error) {
        console.error('Error deleting job:', error);
        alert('Failed to delete job');
      }
    }
  };

  // Maps a recruit-ai Job to the exact public shape oryfolks.com/careers will see,
  // so the approval modal shows the user precisely what goes live.
  const buildPublicPreview = (job: Job) => ({
    _id: job.id,
    role: job.title,
    location: job.location || 'Nellore, India',
    type: job.employmentType || 'Full-time',
    department: job.department || 'General',
    salary: job.salary || 'Competitive',
    // Mirror the OryFolks proxy logic — both 'Open' and 'Active' surface as 'OPEN'
    // on the live careers page; everything else passes through uppercased.
    status: (job.status === 'Open' || job.status === 'Active') ? 'OPEN' : String(job.status || '').toUpperCase(),
    description: job.description || '',
    skills: (job.skills || []).map(s => s.name),
    experience: job.experienceLevel || '',
    deadline: job.deadline || null,
  });

  const handleConfirmPublish = async () => {
    if (!pendingPublishJob) return;
    if (pendingPublishJob.status !== 'Open' && pendingPublishJob.status !== 'Active') {
      alert(`Only jobs with status "Open" or "Active" can be published. This job is "${pendingPublishJob.status}". Change the status first.`);
      return;
    }
    setPublishing(true);
    try {
      await api.post(`${API_URL}/${pendingPublishJob.id}/publish-to-careers`);
      setPendingPublishJob(null);
      fetchJobs();
    } catch (error: any) {
      console.error('Error publishing job:', error);
      const message = error.response?.data?.message || error.message || 'Unknown error';
      alert(`Failed to publish: ${message}`);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublishJob = async (jobId: string) => {
    if (!window.confirm('Remove this job from the live careers page on oryfolks.com?')) return;
    try {
      await api.post(`${API_URL}/${jobId}/unpublish-from-careers`);
      fetchJobs();
      setMenuOpenId(null);
    } catch (error: any) {
      console.error('Error unpublishing job:', error);
      const message = error.response?.data?.message || error.message || 'Unknown error';
      alert(`Failed to unpublish: ${message}`);
    }
  };

  // Lifecycle actions — set a job's status. Closed/Cancelled also drop it off careers.
  const setJobLifecycle = async (jobId: string, action: 'close' | 'cancel' | 'reopen', confirmMsg: string) => {
    if (!window.confirm(confirmMsg)) return;
    try {
      await api.post(`${API_URL}/${jobId}/${action}`);
      fetchJobs();
      setMenuOpenId(null);
    } catch (error: any) {
      console.error(`Error on job ${action}:`, error);
      const message = error.response?.data?.message || error.message || 'Unknown error';
      alert(`Failed to ${action} job: ${message}`);
    }
  };
  const handleCloseJob = (jobId: string) => setJobLifecycle(jobId, 'close', 'Close this job? Use this when hiring is complete and all required candidates are hired.');
  const handleCancelJob = (jobId: string) => setJobLifecycle(jobId, 'cancel', 'Cancel this job requisition? It will be marked Cancelled and removed from the careers page.');
  const handleReopenJob = (jobId: string) => setJobLifecycle(jobId, 'reopen', 'Reopen this job (set back to Open)?');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // If the user typed a skill into the input but did not click "Add Skill", auto-include it
    let currentSkills = [...formData.skills];
    if (currentSkill.trim()) {
      const skillName = currentSkill.trim();
      if (!currentSkills.some(s => s.split(':')[0].toLowerCase() === skillName.toLowerCase())) {
        const newPair = `${skillName}:${currentWeight}`;
        currentSkills.push(newPair);
        setFormData(prev => ({ ...prev, skills: currentSkills }));
        setCurrentSkill('');
      }
    }

    const newErrors = computeErrors(currentSkills);
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      if (newErrors.skills) {
        const skillsEl = document.getElementById('job-skills') || document.getElementById('job-skills-error');
        skillsEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    try {
      const payload = {
        ...formData,
        skills: currentSkills.map(s => {
          const parts = s.split(':');
          const name = parts[0].trim();
          const weight = parts[1] ? (parseInt(parts[1], 10) || 50) : 50;
          return { name, weight };
        }),
        type: formData.employmentType,
        location: formData.remote && !formData.location ? 'Remote' : formData.location,
      };

      const savedTitle = formData.title || 'Job';
      const savedCompany = formData.company || '';
      const isEditing = !!editJobId;

      console.log('Sending job data:', payload);
      if (editJobId) {
        await api.put(`${API_URL}/${editJobId}`, payload);
      } else {
        const res = await api.post(API_URL, payload);
        if (res.data) {
          setJobs(prev => [res.data, ...prev.filter(j => j.id !== res.data.id)]);
        }
      }

      fetchJobs();

      setFormData({
        title: '',
        description: '',
        company: '',
        department: '',
        location: '',
        employmentType: 'Full-time',
        remote: false,
        salary: '',
        experienceLevel: 'Mid Level',
        skills: [],
        education: [],
        industry: '',
        benefits: [],
        deadline: '',
        status: 'Open',
      });
      setErrors({});
      setIsModalOpen(false);

      setSuccessPopup({
        title: isEditing ? 'Job Updated Successfully!' : 'Job Created Successfully!',
        message: isEditing
          ? `Changes to "${savedTitle}" have been saved successfully.`
          : `Job requisition for "${savedTitle}" at "${savedCompany}" has been created successfully!`,
        subtext: isEditing ? undefined : 'The job is now active and ready for sourcing candidates.'
      });
    } catch (error: any) {
      console.error('Error saving job:', error);
      let message = error.response?.data?.message || error.message || 'Unknown error';
      if (error.response?.data?.details && typeof error.response.data.details === 'object') {
        const detailLines = Object.values(error.response.data.details);
        message = detailLines.join('\n');
      }
      alert(`Failed to save job:\n${message}`);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditJobId(null);
    setErrors({});
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-300 shadow-sm transition-all duration-300">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg text-white shadow-lg shadow-blue-100/50">
            <Briefcase size={16} />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-0.5 leading-none">
              <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest leading-none">Management</span>
            </div>
            <h2 className="text-lg font-black text-gray-900 tracking-tight leading-none">Job Requisitions</h2>
          </div>
        </div>
        <button
          onClick={() => {
            setEditJobId(null);
            setErrors({});
            setCurrentSkill('');
            setFormData({
              title: '', description: '', company: '', department: '', location: '',
              employmentType: 'Full-time', remote: false, salary: '',
              experienceLevel: 'Mid Level', skills: [], education: [], industry: '',
              benefits: [], deadline: '', status: 'Open',
            });
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 bg-blue-600 px-4 py-2 rounded-lg shadow-md shadow-blue-100/50 text-[11px] font-black text-white hover:bg-blue-700 transition active:scale-95 uppercase tracking-widest leading-none"
        >
          <Plus size={14} /> Create Job
        </button>
      </div>

      {/* Filter Section with Premium Blue Border */}
      <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-gray-50 rounded-lg">
          {[
            { id: 'all', label: 'All', color: 'blue' },
            { id: 'Open', label: 'Active', color: 'emerald' },
            { id: 'Hold', label: 'Hold', color: 'amber' },
            { id: 'Closed', label: 'Closed', color: 'slate' },
            { id: 'Cancelled', label: 'Cancelled', color: 'orange' }
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setStatusFilter(btn.id as any)}
              className={`px-5 py-1.5 rounded-md text-[10px] font-black uppercase tracking-widest transition-all
                ${statusFilter === btn.id
                  ? 'bg-white text-blue-600 shadow-sm border border-blue-100'
                  : 'text-gray-600 hover:text-gray-600'
                }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
            {jobs.length} Jobs
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 tabular-nums">
            <Users size={13} />
            {jobs.reduce((sum, j) => sum + (Number(j.applicants) || 0), 0)} Total Applicants
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="w-12 h-12 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
          <p className="text-gray-600 font-bold uppercase tracking-widest text-xs">Fetching Requisitions...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs
            .filter(job => {
              let normalizedStatus = job.status;
              if (normalizedStatus === 'Active') normalizedStatus = 'Open';
              if (normalizedStatus === 'Draft') normalizedStatus = 'Hold';
              return statusFilter === 'all' || normalizedStatus === statusFilter;
            })
            .filter(job => {
              if (!searchQuery) return true;
              const query = searchQuery.toLowerCase();
              return (
                (job.title || '').toLowerCase().includes(query) ||
                (job.department || '').toLowerCase().includes(query) ||
                (job.location || '').toLowerCase().includes(query) ||
                (job.id || '').toLowerCase().includes(query)
              );
            })
            .map((job) => {
              const highlightText = (text: string) => {
                if (!searchQuery) return text;
                const parts = text.split(new RegExp(`(${searchQuery})`, 'gi'));
                return parts.map((part, i) =>
                  part.toLowerCase() === searchQuery.toLowerCase() ? (
                    <mark key={i} className="bg-yellow-200 px-1 rounded">{part}</mark>
                  ) : part
                );
              };

              const isHighlightedFromSearch = highlightJobId === job.id;
              return (
                <div key={job.id} id={`job-${job.id}`} onClick={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return;
                  setSelectedJobForDetails(job);
                }} className={`bg-white rounded-xl shadow-sm border p-3 hover:border-blue-200 transition-all group cursor-pointer relative overflow-hidden ${isHighlightedFromSearch ? 'border-blue-500 ring-2 ring-blue-500/40' : 'border-slate-300'}`}>
                  <div className="flex justify-between items-start mb-2">
                    <div className="p-1.5 bg-blue-50 rounded-lg text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <Briefcase size={14} />
                    </div>
                    <div className="relative">
                      <button
                        onClick={(e) => { e.stopPropagation(); setMenuOpenId(menuOpenId === job.id ? null : job.id); }}
                        className="text-gray-600 hover:text-gray-600 p-1 rounded-md hover:bg-gray-100 transition"
                      >
                        <MoreVertical size={14} />
                      </button>

                      {menuOpenId === job.id && (
                        <div className="absolute right-0 mt-2 w-52 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-10 transition-all">
                          <div className="py-1">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleEditJob(job); }}
                              className="flex items-center px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-gray-700 hover:bg-gray-100 w-full text-left"
                            >
                              Edit Job
                            </button>
                            {job.publishedToCareers ? (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleUnpublishJob(job.id); }}
                                className="flex items-center px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-amber-700 hover:bg-amber-50 w-full text-left"
                              >
                                Unpublish from Careers
                              </button>
                            ) : (
                              <button
                                onClick={(e) => { e.stopPropagation(); setMenuOpenId(null); setPendingPublishJob(job); }}
                                className="flex items-center px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-blue-700 hover:bg-blue-50 w-full text-left"
                              >
                                Publish to Careers
                              </button>
                            )}
                            {['Closed', 'Cancelled'].includes(String(job.status)) ? (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleReopenJob(job.id); }}
                                className="flex items-center px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-700 hover:bg-emerald-50 w-full text-left"
                              >
                                Reopen Job
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleCloseJob(job.id); }}
                                  className="flex items-center px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-gray-100 w-full text-left"
                                >
                                  Mark as Closed
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleCancelJob(job.id); }}
                                  className="flex items-center px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-orange-700 hover:bg-orange-50 w-full text-left"
                                >
                                  Mark as Cancelled
                                </button>
                              </>
                            )}
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDeleteJob(job.id); }}
                              className="flex items-center px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-red-600 hover:bg-red-50 w-full text-left"
                            >
                              Delete Job
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <h3 className="text-[11px] font-black text-gray-900 mb-0.5 leading-tight uppercase">{highlightText(job.title)}</h3>
                  <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest mb-2.5">{highlightText(job.department)}</p>

                  <div className="space-y-1 mb-3">
                    <div className="flex items-center text-[10px] font-bold text-gray-600">
                      <MapPin size={11} className="mr-1.5 text-blue-300" />
                      {job.location}
                    </div>
                    <div className="flex items-center text-[10px] font-bold text-gray-600">
                      <Clock size={11} className="mr-1.5 text-blue-300" />
                      {job.employmentType}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-300">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setSelectedJobForDetails(job); }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border transition-colors ${
                        (job.applicants || 0) > 0
                          ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                      title="View complete list of applicants"
                    >
                      <Users size={11} />
                      <span className="tabular-nums">{job.applicants ?? 0}</span>
                      <span>{(job.applicants ?? 0) === 1 ? 'Applicant' : 'Applicants'}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      {job.publishedToCareers && (
                        <span title="Live on oryfolks.com/careers" className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest bg-blue-50 text-blue-700 border border-blue-200">
                          Published
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest border ${['Active', 'Open'].includes(job.status)
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                        : job.status === 'Cancelled'
                          ? 'bg-rose-50 text-rose-600 border-rose-200'
                          : job.status === 'Closed'
                            ? 'bg-slate-200 text-slate-700 border-slate-300'
                            : 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                        {job.status === 'Active' ? 'Open' : (job.status === 'Draft' ? 'Hold' : job.status)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex gap-2 pt-3 border-t border-slate-300">
                    <button
                      onClick={(e) => { e.stopPropagation(); setSelectedJobForDetails(job); }}
                      className="flex-1 bg-white border border-slate-300 text-slate-600 py-1.5 rounded-lg text-[9px] font-black hover:bg-slate-50 transition uppercase tracking-widest"
                    >
                      Details
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); navigate(`/suggested-candidates?jobId=${encodeURIComponent(job.id)}`); }}
                      className="flex-1 bg-blue-600 text-white py-1.5 rounded-lg text-[9px] font-black hover:bg-blue-700 transition uppercase tracking-widest shadow-md shadow-blue-100"
                    >
                      Sourcing
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {selectedJobForDetails && (
        <JobDetailsModal
          job={selectedJobForDetails}
          onClose={() => setSelectedJobForDetails(null)}
          onEdit={(j) => {
            setSelectedJobForDetails(null);
            handleEditJob(j);
          }}
          onDeleted={() => {
            setSelectedJobForDetails(null);
            fetchJobs();
          }}
        />
      )}

      {/* Publish-to-Careers Approval Modal */}
      {pendingPublishJob && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-slate-300">
            <div className="sticky top-0 bg-white border-b border-slate-300 px-5 py-4 flex items-center justify-between z-20">
              <div>
                <h3 className="text-lg font-black text-gray-900 leading-none uppercase tracking-tight">Publish to Careers Page</h3>
                <p className="text-[10px] text-slate-600 font-bold mt-1">This will make the job visible on www.oryfolks.com/careers</p>
              </div>
              <button
                onClick={() => !publishing && setPendingPublishJob(null)}
                disabled={publishing}
                className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-600 transition disabled:opacity-50"
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                <p className="text-[11px] font-black text-blue-900 uppercase tracking-wider mb-1">Job to publish</p>
                <p className="text-sm font-bold text-blue-950">{pendingPublishJob.title}</p>
                <p className="text-[11px] text-blue-700 font-semibold">{pendingPublishJob.department} • {pendingPublishJob.location} • {pendingPublishJob.employmentType}</p>
              </div>

              <div>
                <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-2">Public payload preview (exactly what the careers page will show):</p>
                <pre className="bg-slate-900 text-slate-100 text-[10px] leading-relaxed p-3 rounded-lg overflow-auto max-h-72 font-mono">
{JSON.stringify(buildPublicPreview(pendingPublishJob), null, 2)}
                </pre>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-[11px] text-amber-900 font-semibold">
                Confirming will set <code className="bg-white px-1 rounded">publishedToCareers=true</code> for this job. It will be served by <code className="bg-white px-1 rounded">/api/jobs/public</code> and proxied by oryfolks.com on the next careers-page load.
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-slate-300 px-5 py-3 flex items-center justify-end gap-2">
              <button
                onClick={() => setPendingPublishJob(null)}
                disabled={publishing}
                className="px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest text-slate-600 bg-slate-100 hover:bg-slate-200 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPublish}
                disabled={publishing}
                className="px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest text-white bg-blue-600 hover:bg-blue-700 transition shadow-md shadow-blue-100 disabled:opacity-50"
              >
                {publishing ? 'Publishing…' : 'Approve & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Job Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-slate-300">
            <div className="sticky top-0 bg-white border-b border-slate-300 px-5 py-4 flex items-center justify-between z-20">
              <h3 className="text-lg font-black text-gray-900 leading-none uppercase tracking-tight">{editJobId ? 'Edit Job' : 'Create Job'}</h3>
              <button onClick={handleCloseModal} className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-600 transition">
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-5">
              {Object.keys(errors).length > 0 && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs font-semibold">
                  Please fix the highlighted fields below to create the job.
                </div>
              )}
              {/* Basic Information */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] flex items-center gap-2">
                  <Briefcase size={14} />
                  Basic Information
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Job Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="job-title"
                      maxLength={FIELD_RULES.title.max}
                      value={formData.title}
                      onChange={(e) => handleInputChange('title', e.target.value)}
                      onBlur={() => handleInputBlur('title')}
                      className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.title ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="e.g., Senior Software Engineer"
                    />
                    {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Company <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="job-company"
                      maxLength={FIELD_RULES.company.max}
                      value={formData.company}
                      onChange={(e) => handleInputChange('company', e.target.value)}
                      onBlur={() => handleInputBlur('company')}
                      className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.company ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="Company name"
                    />
                    {errors.company && <p className="text-red-500 text-xs mt-1">{errors.company}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Department <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="job-department"
                      maxLength={FIELD_RULES.department.max}
                      value={formData.department}
                      onChange={(e) => handleInputChange('department', e.target.value)}
                      onBlur={() => handleInputBlur('department')}
                      className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.department ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="e.g., Engineering, Marketing"
                    />
                    {errors.department && <p className="text-red-500 text-xs mt-1">{errors.department}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Industry <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="job-industry"
                      maxLength={FIELD_RULES.industry.max}
                      value={formData.industry}
                      onChange={(e) => handleInputChange('industry', e.target.value)}
                      onBlur={() => handleInputBlur('industry')}
                      className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.industry ? 'border-red-500' : 'border-gray-300'
                        }`}
                      placeholder="e.g., Technology, Healthcare"
                    />
                    {errors.industry && <p className="text-red-500 text-xs mt-1">{errors.industry}</p>}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Job Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="job-description"
                    name="description"
                    maxLength={FIELD_RULES.description.max}
                    value={formData.description || ''}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    onBlur={() => handleInputBlur('description')}
                    rows={4}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.description ? 'border-red-500' : 'border-gray-300'
                      }`}
                    placeholder={`Describe the role, responsibilities, and requirements (min ${FIELD_RULES.description.min} characters)...`}
                  />
                  <div className="flex justify-between items-center mt-1">
                    {errors.description
                      ? <p className="text-red-500 text-xs">{errors.description}</p>
                      : <p className="text-gray-400 text-xs">Min {FIELD_RULES.description.min} characters</p>}
                    <p
                      id="job-description-counter"
                      data-testid="job-description-counter"
                      className={`text-xs font-semibold ${(formData.description || '').length < FIELD_RULES.description.min ? 'text-gray-500' : 'text-emerald-600'}`}
                    >
                      {(formData.description || '').length} / {FIELD_RULES.description.max} characters
                    </p>
                  </div>
                </div>
              </div>

              {/* Location & Type */}
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-indigo-600" />
                  Location & Employment Type
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Location <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="job-location"
                      maxLength={FIELD_RULES.location.max}
                      value={formData.location}
                      onChange={(e) => handleInputChange('location', e.target.value)}
                      onBlur={() => handleInputBlur('location')}
                      disabled={formData.remote}
                      className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.location ? 'border-red-500' : 'border-gray-300'
                        } ${formData.remote ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                      placeholder="e.g., Bengaluru, Karnataka"
                    />
                    {errors.location && <p className="text-red-500 text-xs mt-1">{errors.location}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Employment Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.employmentType}
                      onChange={(e) => handleInputChange('employmentType', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Contract">Contract</option>
                      <option value="Internship">Internship</option>
                      <option value="Temporary">Temporary</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Experience Level
                    </label>
                    <select
                      value={formData.experienceLevel}
                      onChange={(e) => handleInputChange('experienceLevel', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value="Entry Level">Entry Level</option>
                      <option value="Mid Level">Mid Level</option>
                      <option value="Senior Level">Senior Level</option>
                      <option value="Lead">Lead</option>
                      <option value="Manager">Manager</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Salary Range <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-600 w-5 h-5" />
                      <input
                        type="text"
                        value={formData.salary}
                        onChange={(e) => handleInputChange('salary', e.target.value)}
                        className={`w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.salary ? 'border-red-500' : 'border-gray-300'
                          }`}
                        placeholder="e.g., ₹50,000 - ₹1,00,000 or ₹5L - ₹10L"
                      />
                    </div>
                    {errors.salary && <p className="text-red-500 text-xs mt-1">{errors.salary}</p>}
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="remote"
                    checked={formData.remote}
                    onChange={(e) => handleInputChange('remote', e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="remote" className="ml-2 text-sm text-gray-700">
                    This is a remote position
                  </label>
                </div>
              </div>

              {/* Requirements */}
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-indigo-600" />
                  Requirements
                </h4>

                <div>
                  <label htmlFor="job-skills" className="block text-sm font-medium text-gray-700 mb-1">
                    Required Skills <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-col gap-3 mb-2">
                    <div className="flex gap-2">
                      <input
                        id="job-skills"
                        name="skills"
                        type="text"
                        value={currentSkill}
                        onChange={(e) => {
                          setCurrentSkill(e.target.value);
                          if (errors.skills && (formData.skills.length > 0 || e.target.value.trim())) {
                            setErrors(prev => ({ ...prev, skills: undefined }));
                          }
                        }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}
                        className={`flex-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.skills ? 'border-red-500 ring-1 ring-red-300' : 'border-gray-300'}`}
                        placeholder="Skill (e.g. React)"
                      />
                      <button
                        id="btn-add-skill"
                        type="button"
                        onClick={addSkill}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition lg:whitespace-nowrap font-medium"
                      >
                        Add Skill
                      </button>
                    </div>
                    <div className="flex items-center gap-4 bg-gray-50 p-3 rounded-lg border border-slate-300">
                      <span className="text-sm font-medium text-gray-700">Weight:</span>
                      <input
                        type="range"
                        min="1"
                        max="100"
                        value={currentWeight}
                        onChange={(e) => setCurrentWeight(parseInt(e.target.value))}
                        className="flex-1 accent-indigo-600"
                      />
                      <span className="text-sm font-bold text-indigo-700 w-8">{currentWeight}%</span>
                    </div>
                  </div>
                  {errors.skills && (
                    <p id="job-skills-error" data-testid="job-skills-error" className="text-red-500 text-xs mb-2 font-semibold">
                      {errors.skills}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {formData.skills.map((skillPair) => {
                      const [name, weight] = skillPair.split(':');
                      return (
                        <span
                          key={skillPair}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-sm font-medium border border-indigo-200"
                        >
                          {name} <span className="text-indigo-500 text-xs">({weight}%)</span>
                          <button
                            type="button"
                            onClick={() => removeSkill(skillPair)}
                            className="hover:text-red-600 transition-colors ml-1"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Education Requirements
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={currentEducation}
                      onChange={(e) => setCurrentEducation(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addEducation())}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder="e.g., Bachelor's in Computer Science"
                    />
                    <button
                      type="button"
                      onClick={addEducation}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.education.map((edu) => (
                      <span
                        key={edu}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                      >
                        {edu}
                        <button
                          type="button"
                          onClick={() => removeEducation(edu)}
                          className="hover:text-blue-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Additional Information */}
              <div className="space-y-4">
                <h4 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-indigo-600" />
                  Additional Information
                </h4>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Benefits
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={currentBenefit}
                      onChange={(e) => setCurrentBenefit(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addBenefit())}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder="e.g., Health Insurance, 401k"
                    />
                    <button
                      type="button"
                      onClick={addBenefit}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.benefits.map((benefit) => (
                      <span
                        key={benefit}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm"
                      >
                        {benefit}
                        <button
                          type="button"
                          onClick={() => removeBenefit(benefit)}
                          className="hover:text-green-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Application Deadline <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-600 w-5 h-5" />
                      <input
                        type="date"
                        value={formData.deadline}
                        onChange={(e) => handleInputChange('deadline', e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className={`w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 ${errors.deadline ? 'border-red-500' : 'border-gray-300'
                          }`}
                      />
                    </div>
                    {errors.deadline && <p className="text-red-500 text-xs mt-1">{errors.deadline}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Job Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => handleInputChange('status', e.target.value as 'Open' | 'Hold')}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    >
                      <option value="Open">Open</option>
                      <option value="Hold">Hold</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-300">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-medium"
                >
                  {editJobId ? 'Save Changes' : 'Create Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Success Notification Pop-up */}
      {successPopup && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-4 ring-8 ring-emerald-50">
              <CheckCircle size={32} />
            </div>
            <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-2">
              {successPopup.title}
            </h3>
            <p className="text-sm text-gray-600 mb-2 leading-relaxed">
              {successPopup.message}
            </p>
            {successPopup.subtext && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full mb-4">
                {successPopup.subtext}
              </p>
            )}
            <button
              onClick={() => setSuccessPopup(null)}
              className="mt-3 w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-colors shadow-lg shadow-emerald-200"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Jobs;
