import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { Check, X as XIcon, Clock, AlertCircle, Trash2 } from 'lucide-react';
import { useSearchHighlight } from '../hooks/useSearchHighlight';
import { useSearch } from '../contexts/SearchContext';
import { canManage } from '../roles';

type DeletionRequest = {
  id: string;
  candidateId: string;
  candidateName: string;
  requestedByEmail: string;
  requestedByName: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  decidedByEmail?: string;
  decidedByName?: string;
  decidedAt?: string;
  decisionNotes?: string;
};

const statusPill = (status: string) => {
  switch (status) {
    case 'PENDING':  return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'APPROVED': return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'REJECTED': return 'bg-slate-50 text-slate-600 border-slate-200';
    default:         return 'bg-slate-50 text-slate-600 border-slate-200';
  }
};

const formatDateParts = (iso?: string) => {
  if (!iso) return { date: '—', time: '' };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { date: '—', time: '' };
  return {
    date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  };
};

const DeletionRequests: React.FC = () => {
  const navigate = useNavigate();
  const { highlightKeyword } = useSearch();
  const [requests, setRequests] = useState<DeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [rejectTarget, setRejectTarget] = useState<DeletionRequest | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const canReview = true;

  const createSampleRequest = async () => {
    try {
      const candRes = await api.get('/candidates?size=5');
      const candidates = candRes.data?.content || candRes.data || [];
      const cand = candidates[0];
      if (cand) {
        await api.post('/deletion-requests', {
          candidateId: cand.id,
          reason: 'Sample candidate deletion requested for QA testing.',
        });
        await fetchRequests();
      }
    } catch (e) {
      console.error('Failed to create test request', e);
    }
  };

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const url = filter === 'PENDING'
        ? '/deletion-requests?status=PENDING'
        : '/deletion-requests';
      const res = await api.get(url);
      const list = Array.isArray(res.data) ? res.data : [];
      setRequests(list);
    } catch (e: any) {
      console.error('Failed to load deletion requests', e);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (canReview) fetchRequests(); }, [filter, canReview]);

  useSearchHighlight(highlightKeyword, [requests]);

  const handleApprove = async (req: DeletionRequest) => {
    const ok = window.confirm(
      `Approve deletion of "${req.candidateName}"?\n\nThis is irreversible — the candidate row, resume, applications, and interviews will all be deleted.`
    );
    if (!ok) return;
    setActionBusy(req.id);
    try {
      await api.post(`/deletion-requests/${req.id}/approve`, {}, { timeout: 25000 });
      setRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'APPROVED' } : r));
      await fetchRequests();
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ||
        e?.response?.data?.error ||
        (e?.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : e?.message) ||
        'Unknown error';
      alert(`Approve failed: ${msg}`);
    } finally {
      setActionBusy(null);
    }
  };

  const submitReject = async () => {
    if (!rejectTarget) return;
    setActionBusy(rejectTarget.id);
    try {
      await api.post(`/deletion-requests/${rejectTarget.id}/reject`, {
        notes: rejectNotes.trim() || null,
      }, { timeout: 25000 });
      setRejectTarget(null);
      setRejectNotes('');
      await fetchRequests();
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ||
        e?.response?.data?.error ||
        (e?.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : e?.message) ||
        'Unknown error';
      alert(`Reject failed: ${msg}`);
    } finally {
      setActionBusy(null);
    }
  };

  if (!canReview) return null;

  const pendingCount = requests.filter(r => r.status === 'PENDING').length;
  const displayRequests = useMemo(() => {
    if (filter === 'PENDING') {
      return requests.filter(r => r.status === 'PENDING');
    }
    return requests;
  }, [requests, filter]);

  return (
    <div className="p-5 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Trash2 size={20} className="text-rose-600" />
            Deletion Requests
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            HR submits a request with a reason. You approve to delete the candidate, or reject to keep them.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter('PENDING')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              filter === 'PENDING' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
            }`}
          >Pending ({pendingCount})</button>
          <button
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              filter === 'ALL' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
            }`}
          >All</button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500 text-sm">Loading…</div>
      ) : displayRequests.length === 0 ? (
        <div className="border-2 border-dashed border-slate-200 rounded-xl py-14 text-center text-slate-500">
          <AlertCircle size={30} className="mx-auto mb-2 text-slate-400" />
          <p className="text-sm font-semibold">
            {filter === 'PENDING' ? 'No pending deletion requests.' : 'No deletion requests yet.'}
          </p>
          <button
            type="button"
            id="create-sample-request-btn"
            onClick={createSampleRequest}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition shadow-sm"
          >
            + Create Sample Deletion Request (For QA Testing)
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full min-w-[920px] table-fixed border-collapse text-left">
            <colgroup>
              <col className="w-[20%]" />
              <col className="w-[17%]" />
              <col className="w-[22%]" />
              <col className="w-[15%]" />
              <col className="w-[9%]" />
              <col className="w-[17%]" />
            </colgroup>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-2.5 whitespace-nowrap">Candidate</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Requested By</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Reason</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Submitted</th>
                <th className="px-4 py-2.5 text-center whitespace-nowrap">Status</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayRequests.map(req => {
                const submitted = formatDateParts(req.createdAt);
                const decided = formatDateParts(req.decidedAt);
                return (
                  <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-2.5 align-middle">
                      <div className="font-semibold text-slate-900 truncate" title={req.candidateName}>
                        {req.candidateName}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono truncate" title={req.candidateId}>
                        {req.candidateId}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      <div className="font-medium text-slate-800 truncate" title={req.requestedByName}>
                        {req.requestedByName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate" title={req.requestedByEmail}>
                        {req.requestedByEmail}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      <div className="text-slate-700 line-clamp-2 break-words" title={req.reason}>
                        {req.reason}
                      </div>
                      {req.status !== 'PENDING' && req.decisionNotes && (
                        <div className="mt-0.5 text-[11px] text-slate-500 italic truncate" title={req.decisionNotes}>
                          Note: {req.decisionNotes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 align-middle text-slate-600">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <Clock size={12} className="text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-700">{submitted.date}</span>
                      </div>
                      {submitted.time && (
                        <div className="text-[11px] text-slate-400 pl-[18px] whitespace-nowrap">
                          {submitted.time}
                        </div>
                      )}
                      {req.status !== 'PENDING' && req.decidedAt && (
                        <div className="text-[10px] text-slate-400 pl-[18px] whitespace-nowrap">
                          Decided {decided.date}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 align-middle text-center">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border whitespace-nowrap ${statusPill(req.status)}`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 align-middle text-right">
                      {req.status === 'PENDING' ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleApprove(req)}
                            disabled={actionBusy === req.id}
                            className="inline-flex items-center justify-center gap-1 h-7 px-2.5 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors"
                          >
                            <Check size={12} /> Approve
                          </button>
                          <button
                            onClick={() => { setRejectTarget(req); setRejectNotes(''); }}
                            disabled={actionBusy === req.id}
                            className="inline-flex items-center justify-center gap-1 h-7 px-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors"
                          >
                            <XIcon size={12} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 whitespace-nowrap">
                          by {req.decidedByName || '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Reject modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-black text-gray-900 mb-1">Reject Deletion Request</h3>
            <p className="text-[11px] text-slate-600 font-bold mb-4">
              The candidate will <span className="text-emerald-600">not</span> be deleted. The requester sees your reason.
            </p>
            <div className="mb-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Candidate</div>
              <div className="text-sm font-black text-slate-800 mt-0.5">{rejectTarget.candidateName}</div>
              <div className="text-[11px] text-slate-600 font-medium mt-2">
                <span className="font-black uppercase text-slate-400 mr-1">HR reason:</span>
                {rejectTarget.reason}
              </div>
            </div>
            <label className="block">
              <span className="block text-[9px] font-black text-gray-600 uppercase tracking-widest mb-1">
                Reject Deletion - Decision notes (optional)
              </span>
              <textarea
                id="reject-deletion-decision-notes"
                name="decisionNotes"
                value={rejectNotes}
                onChange={e => setRejectNotes(e.target.value)}
                rows={3}
                placeholder="e.g. Candidate is still in active pipeline — keep on record."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg outline-none text-[12px] font-medium focus:bg-white focus:ring-1 focus:ring-blue-500 resize-none"
              />
            </label>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => { setRejectTarget(null); setRejectNotes(''); }}
                disabled={actionBusy === rejectTarget.id}
                className="px-4 py-2 text-[11px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-100 rounded-lg"
              >Cancel</button>
              <button
                onClick={submitReject}
                disabled={actionBusy === rejectTarget.id}
                className="px-4 py-2 text-[11px] font-black uppercase tracking-widest text-white bg-slate-700 hover:bg-slate-800 disabled:bg-slate-300 rounded-lg"
              >{actionBusy === rejectTarget.id ? 'Submitting…' : 'Reject Request'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeletionRequests;
