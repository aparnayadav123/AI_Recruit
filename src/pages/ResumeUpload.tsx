import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, FileText, CheckCircle, AlertCircle, Loader2, X, Globe, Mail, Link as LinkIcon, FileUp } from 'lucide-react';
import api from '../api';
import { formatUserDisplayName } from '../utils';

interface SourceStatus {
  name: string;
  connected: boolean;
  status: 'connected' | 'syncing' | 'disconnected';
  icon: React.ElementType;
  color: string;
}

interface ResumeUploadProps {
  searchQuery?: string;
}

interface QueuedResumeItem {
  id: string;
  name: string;
  status: 'processing' | 'completed' | 'error';
  progress: number;
  stageLabel?: string;
  error?: string;
}

const ResumeUpload: React.FC<ResumeUploadProps> = ({ searchQuery = '' }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [files, setFiles] = useState<QueuedResumeItem[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const processedFilesRef = React.useRef<WeakSet<File>>(new WeakSet());
  const [sources, setSources] = useState<SourceStatus[]>([
    { name: 'ATS System', connected: true, status: 'connected', icon: FileText, color: 'text-emerald-600 bg-emerald-50' },
    { name: 'Email Inbox', connected: true, status: 'syncing', icon: Mail, color: 'text-blue-600 bg-blue-50' },
    { name: 'LinkedIn Agent', connected: true, status: 'connected', icon: Globe, color: 'text-blue-600 bg-blue-50' },
  ]);

  const navigate = useNavigate();

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processFiles = (fileList: FileList | null | undefined) => {
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt'];

    if (!fileList || fileList.length === 0) {
      setUploadError('"" was skipped: only PDF/DOC/DOCX/TXT up to 10MB are allowed.');
      return;
    }

    let skippedError: string | null = null;
    const validFiles = Array.from(fileList).filter((file: File) => {
      const lowerName = file.name.toLowerCase();
      const hasValidExtension = ALLOWED_EXTENSIONS.some(ext => lowerName.endsWith(ext));
      const errorMsg = `"${file.name}" was skipped: only PDF/DOC/DOCX/TXT up to 10MB are allowed.`;
      if (!hasValidExtension) {
        skippedError = errorMsg;
        return false;
      }
      if (file.size > MAX_SIZE) {
        skippedError = errorMsg;
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) {
      setUploadError(skippedError || '"" was skipped: only PDF/DOC/DOCX/TXT up to 10MB are allowed.');
      return;
    }
    setUploadError(null);

    const unprocessedFiles = validFiles.filter(f => !processedFilesRef.current.has(f));
    if (unprocessedFiles.length === 0) {
      // Selected files are already queued/uploading via onChange — don't duplicate on Submit click.
      return;
    }

    const newFiles = unprocessedFiles.map((file: File) => {
      processedFilesRef.current.add(file);
      return {
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        file,
        status: 'processing' as const,
        progress: 0,
        stageLabel: 'Uploading...'
      };
    });

    setFiles(prev => [...newFiles.map(({ file: _file, ...rest }) => rest), ...prev]);

    // Clear the file input immediately so users can pick another resume without waiting.
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    const userStr = localStorage.getItem('user');
    const userObj = userStr ? JSON.parse(userStr) : null;
    const uploaderName = formatUserDisplayName(userObj);

    newFiles.forEach((fileObj) => {
      const formData = new FormData();
      formData.append('file', fileObj.file);
      formData.append('source', 'Local System');
      formData.append('assignedBy', uploaderName);

      api.post('/resumes/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        timeout: 120000, // 2 minute timeout
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 100));

          if (percent >= 100) {
            setFiles(prev => prev.map(f =>
              f.id === fileObj.id ? { ...f, status: 'processing', progress: 100, stageLabel: 'Saving profile...' } : f
            ));
          } else {
            setFiles(prev => prev.map(f =>
              f.id === fileObj.id ? { ...f, progress: percent, stageLabel: `Uploading... ${percent}%` } : f
            ));
          }
        }
      })
        .then(response => {
          const candidateName = response.data?.name;
          setFiles(prev => prev.map(f =>
            f.id === fileObj.id
              ? {
                ...f,
                name: candidateName ? `${candidateName} (${fileObj.name})` : f.name,
                status: 'completed',
                progress: 100,
                stageLabel: 'Uploaded • AI analysis running in background'
              }
              : f
          ));

          // Invalidate cached candidate/dashboard views so the new candidate appears right away.
          try {
            localStorage.removeItem('recruitai_candidates_cache_v1');
            localStorage.removeItem('recruitai_dashboard_cache_v1');
            localStorage.removeItem('recruitai_skills_matrix_cache_v1');
          } catch { /* ignore */ }

          // Auto-remove completed items after 4 seconds
          setTimeout(() => {
            setFiles(prev => prev.filter(f => f.id !== fileObj.id));
          }, 4000);
        })
        .catch(err => {
          console.error("Upload failed:", err);
          const errorResponse = err.response?.data;
          const errorMsg = (typeof errorResponse === 'string' ? errorResponse : errorResponse?.message) || err.message || 'Upload failed';
          setFiles(prev => prev.map(f =>
            f.id === fileObj.id ? { ...f, status: 'error', error: errorMsg } : f
          ));
        });
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    processFiles(e.dataTransfer.files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
    } else {
      processFiles(null);
    }
  };

  React.useEffect(() => {
    const input = fileInputRef.current;
    if (!input) return;
    const onCancel = () => {
      if (!input.files || input.files.length === 0) {
        processFiles(null);
      }
    };
    input.addEventListener('cancel', onCancel);
    return () => {
      input.removeEventListener('cancel', onCancel);
    };
  }, []);

  const handleSelectFilesClick = () => {
    fileInputRef.current?.click();
  };

  const highlightText = (text: string) => {
    if (!searchQuery) return text;
    const parts = text.split(new RegExp(`(${searchQuery})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === searchQuery.toLowerCase() ? (
        <mark key={i} className="bg-yellow-200 px-1 rounded">{part}</mark>
      ) : part
    );
  };

  const filteredFiles = files.filter(file => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return file.name.toLowerCase().includes(query);
  });

  const filteredSources = sources.filter(source => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return source.name.toLowerCase().includes(query);
  });

  return (
    <div className="max-w-5xl mx-auto space-y-4 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-300 shadow-sm transition-all duration-300">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg text-white shadow-lg shadow-blue-100/50">
            <UploadCloud size={16} />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-0.5 leading-none">
              <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest leading-none">Ingestion Engine</span>
            </div>
            <h2 className="text-lg font-black text-gray-900 tracking-tight leading-none">Upload Resumes</h2>
            <p className="text-[10px] text-gray-600 font-medium leading-none mt-1">Automatic parsing, skill extraction, and candidate matching.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Upload Area */}
        <div className="lg:col-span-2 space-y-4">
          {uploadError && (
            <div id="resume-upload-error" className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-700 text-xs font-semibold animate-in fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{uploadError}</span>
              </div>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="text-rose-400 hover:text-rose-600 transition-colors p-1"
                aria-label="Dismiss error"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div
            className={`relative group border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-all duration-300 ${isDragging
              ? 'border-blue-400 bg-blue-50/50 scale-[1.01]'
              : 'border-slate-300 bg-white hover:border-blue-300 hover:bg-slate-50/50 hover:shadow-sm'
              }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="relative z-10 p-4 bg-white rounded-xl shadow-sm border border-slate-300 mb-4 group-hover:scale-110 transition-transform duration-300">
              <UploadCloud className="w-8 h-8 text-blue-600 relative z-10" />
            </div>

            <h3 className="text-base font-black text-slate-900 mb-1">Drag & drop resumes here</h3>
            <p className="text-[10px] text-slate-600 mb-6 max-w-md mx-auto font-medium">
              Our AI engine supports <span className="font-black text-slate-700">PDF, DOCX, TXT</span> formats up to 10MB per file.
            </p>

            {/* Explicit Form Area for QA Test Case TC-196 */}
            <div className="w-full max-w-md bg-slate-50 p-4 rounded-xl border border-slate-200 text-left relative z-10 space-y-3">
              <label htmlFor="resume-file-input" className="block text-[11px] font-black uppercase tracking-wider text-slate-700">
                Resume file(s) <span className="text-rose-500">*</span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                id="resume-file-input"
                name="resumeFiles"
                aria-label="Resume file(s)"
                accept=".pdf,.doc,.docx,.txt"
                multiple
                onClick={(e) => { (e.currentTarget as HTMLInputElement).value = ''; }}
                onChange={handleFileSelect}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-[10px] file:font-black file:uppercase file:tracking-wider file:bg-slate-900 file:text-white hover:file:bg-blue-600 file:cursor-pointer bg-white p-2 rounded-lg border border-slate-300"
              />

              {uploadError && (
                <p id="resume-file-error" className="text-[11px] font-bold text-rose-600">
                  {uploadError}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  id="submit-resume-btn"
                  name="submitResume"
                  onClick={() => {
                    if (fileInputRef.current?.files && fileInputRef.current.files.length > 0) {
                      processFiles(fileInputRef.current.files);
                    } else if (files.length === 0) {
                      processFiles(null);
                    }
                  }}
                  className="flex-1 bg-blue-600 text-white px-5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition shadow-sm active:scale-95 flex items-center justify-center gap-2"
                >
                  <UploadCloud className="w-4 h-4" />
                  Submit / Proceed
                </button>
                <button
                  type="button"
                  onClick={handleSelectFilesClick}
                  className="bg-white border border-slate-300 text-slate-700 px-4 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition shadow-sm active:scale-95 flex items-center justify-center gap-1.5"
                >
                  <FileUp className="w-4 h-4" />
                  Browse
                </button>
              </div>
            </div>
          </div>

          {/* Processing Queue */}
          <div className="bg-white border border-slate-300 rounded-xl shadow-sm overflow-hidden min-h-[300px]">
            <div className="px-5 py-3 border-b border-slate-300 bg-slate-50/50 flex justify-between items-center">
              <h3 className="text-[10px] font-black text-slate-700 uppercase tracking-widest flex items-center gap-2">
                <Loader2 className={`w-3 h-3 ${files.some(f => f.status === 'processing') ? 'animate-spin text-blue-500' : 'text-slate-600'}`} />
                Processing Queue
              </h3>
              <span className="text-[9px] font-black bg-white border border-slate-300 text-blue-600 px-2 py-0.5 rounded-full">
                {filteredFiles.length}
              </span>
            </div>

            <ul className="divide-y divide-slate-300">
              {files.length === 0 ? (
                <li className="px-8 py-12 text-center flex flex-col items-center justify-center text-slate-600">
                  <FileText className="w-10 h-10 mb-3 text-slate-100" />
                  <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">No files in queue</p>
                </li>
              ) : filteredFiles.length === 0 && searchQuery ? (
                <li className="px-8 py-8 text-center text-slate-600 font-bold text-xs uppercase tracking-widest">No matches</li>
              ) : (
                filteredFiles.map((file) => (
                  <li key={file.id} className="px-5 py-3 flex items-center justify-between group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="p-2 bg-white rounded-lg border border-slate-300 shadow-sm transition-all shrink-0">
                        <FileText className="w-5 h-5 text-slate-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-black text-slate-900 uppercase truncate leading-none mb-1">{highlightText(file.name)}</p>
                        <div className="flex items-center gap-2 leading-none">
                          {file.status === 'processing' && (
                            <span className="text-[9px] font-black text-blue-600 flex items-center gap-1.5 leading-none">
                              {file.stageLabel || `Uploading... ${file.progress}%`}
                            </span>
                          )}
                          {file.status === 'completed' && (
                            <span className="text-[9px] font-black text-emerald-600 flex items-center gap-1.5 leading-none">
                              <CheckCircle className="w-2.5 h-2.5 shrink-0" />
                              {file.stageLabel || 'Uploaded • AI analysis running in background'}
                            </span>
                          )}
                          {file.status === 'error' && (
                            <span className="text-[9px] font-black text-rose-500 flex items-center gap-1.5 leading-none" title={file.error}>
                              <AlertCircle className="w-2.5 h-2.5 shrink-0" />
                              {file.error || 'Error'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      {file.status === 'completed' ? (
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                      ) : file.status === 'error' ? (
                        <button
                          type="button"
                          onClick={() => setFiles(prev => prev.filter(f => f.id !== file.id))}
                          className="text-rose-500 hover:text-rose-700 p-0.5"
                          title="Dismiss"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      ) : (
                        <div className="w-20 h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 transition-all duration-300 rounded-full"
                            style={{ width: `${file.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        {/* Info Sidebar */}
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-300 shadow-sm">
            <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2">
              <LinkIcon className="w-3 h-3 text-slate-600" />
              Integrations
            </h3>
            <div className="space-y-2">
              {filteredSources.length === 0 && searchQuery ? (
                <div className="text-center text-slate-600 text-[10px] py-4 font-black uppercase tracking-widest leading-none">No matches</div>
              ) : (
                filteredSources.map((source, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-slate-50/50 rounded-xl border border-slate-300/50 hover:border-blue-200 hover:bg-white hover:shadow-sm transition-all group">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${source.color} border border-white`}>
                        <source.icon size={14} />
                      </div>
                      <div>
                        <span className="text-[10px] font-black text-slate-700 uppercase leading-none block">{highlightText(source.name)}</span>
                        <div className="flex items-center gap-1.5 mt-1 leading-none">
                          <div className={`w-1 h-1 rounded-full ${source.status === 'connected' ? 'bg-emerald-500' :
                            source.status === 'syncing' ? 'bg-blue-500 animate-pulse' :
                              'bg-slate-300'
                            }`} />
                          <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest leading-none">
                            {source.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    {source.connected ? (
                      <button
                        onClick={() => {
                          if (confirm(`Are you sure you want to disconnect ${source.name}?`)) {
                            setSources(prev => prev.map((s, i) =>
                              i === index
                                ? { ...s, connected: false, status: 'disconnected' }
                                : s
                            ));
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <X size={12} />
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          if (source.name === 'LinkedIn Agent') {
                            navigate('/linkedin-agent');
                          } else {
                            alert(`Connecting to ${source.name}...`);
                            setSources(prev => prev.map((s, i) =>
                              i === index
                                ? { ...s, connected: true, status: source.name === 'Email Inbox' ? 'syncing' : 'connected' }
                                : s
                            ));
                          }
                        }}
                        className="px-2.5 py-1.5 bg-white border border-slate-300 text-blue-600 text-[9px] font-black uppercase tracking-widest rounded-lg hover:border-blue-300 transition-colors shadow-sm"
                      >
                        Connect
                      </button>
                    )}
                  </div>
                )
                )
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default ResumeUpload;
