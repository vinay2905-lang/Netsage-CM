'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ShieldCheck, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  HelpCircle, 
  ExternalLink, 
  ChevronDown, 
  ChevronUp,
  BarChart3,
  Search,
  FileText,
  Database
} from 'lucide-react';
import { api, endpoints } from '@/utils/api';
import { AnalysisJob, Claim, JobStatus, ProgressMessage } from '@/types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function AnalysisResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [job, setJob] = useState<AnalysisJob | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [status, setStatus] = useState<JobStatus>('pending');
  const [progressData, setProgressData] = useState<any>({});
  const [expandedClaim, setExpandedClaim] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchJob();
    const eventSource = new EventSource(endpoints.stream(id));
    eventSource.onmessage = (event) => {
      const message: ProgressMessage = JSON.parse(event.data);
      setStatus(message.status);
      setProgressData(message.data);
      if (message.status === 'completed') {
        fetchJob();
        fetchResults();
        eventSource.close();
      } else if (message.status === 'failed') {
        eventSource.close();
      }
    };
    eventSource.onerror = (err) => {
      console.error('SSE Error:', err);
      eventSource.close();
    };
    return () => eventSource.close();
  }, [id]);

  const fetchJob = async () => {
    try {
      const res = await api.get(endpoints.analysis(id));
      setJob(res.data);
      setStatus(res.data.status);
      if (res.data.status === 'completed') fetchResults();
    } catch (err) {
      console.error('Failed to fetch job:', err);
    }
  };

  const fetchResults = async () => {
    try {
      const res = await api.get(endpoints.results(id));
      setClaims(res.data);
    } catch (err) {
      console.error('Failed to fetch results:', err);
    }
  };

  const steps = [
    { id: 'extracting', label: 'Extracting Claims', icon: <FileText className="w-5 h-5" /> },
    { id: 'searching', label: 'Searching Web', icon: <Search className="w-5 h-5" /> },
    { id: 'scraping', label: 'Scraping Evidence', icon: <Database className="w-5 h-5" /> },
    { id: 'verifying', label: 'Verifying with Gemini', icon: <ShieldCheck className="w-5 h-5" /> }
  ];

  const getStepStatus = (stepId: string) => {
    const statusOrder = ['pending', 'extracting', 'searching', 'scraping', 'verifying', 'completed', 'failed'];
    const currentIdx = statusOrder.indexOf(status);
    const stepIdx = statusOrder.indexOf(stepId);
    if (status === 'failed') return 'failed';
    if (currentIdx > stepIdx || status === 'completed') return 'completed';
    if (currentIdx === stepIdx) return 'active';
    return 'pending';
  };

  if (status !== 'completed' && status !== 'failed') {
    return (
      <div className="flex flex-col min-h-screen">
        <header className="border-b border-white/10 p-4 bg-white/5 backdrop-blur-md">
          <div className="container mx-auto flex items-center gap-2">
             <div className="w-6 h-6 bg-cyan-500 rounded flex items-center justify-center">
                <ShieldCheck className="text-white w-4 h-4" />
             </div>
             <span className="font-bold text-white">AI Hallucination Detector</span>
          </div>
        </header>
        
        <main className="flex-grow flex flex-col items-center justify-center p-6">
          <div className="max-w-xl w-full space-y-12 p-12 rounded-3xl bg-white/5 backdrop-blur-2xl border border-white/10 shadow-2xl">
            <div className="text-center space-y-4">
              <h1 className="text-3xl font-bold text-white">Analyzing Content...</h1>
              <p className="text-zinc-400">Our pipeline is currently verifying the factual accuracy of your text.</p>
            </div>

            <div className="space-y-6">
              {steps.map((step) => {
                const stepStatus = getStepStatus(step.id);
                return (
                  <div key={step.id} className="flex items-center gap-4 group">
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500",
                      stepStatus === 'completed' ? "bg-green-500/20 text-green-500" :
                      stepStatus === 'active' ? "bg-cyan-500 text-white animate-pulse" :
                      "bg-white/5 text-zinc-500"
                    )}>
                      {stepStatus === 'completed' ? <CheckCircle2 className="w-6 h-6" /> : step.icon}
                    </div>
                    <div className="flex-grow">
                      <div className="flex justify-between items-center">
                        <span className={cn(
                          "font-semibold",
                          stepStatus === 'pending' ? "text-zinc-500" : "text-white"
                        )}>
                          {step.label}
                        </span>
                        {stepStatus === 'active' && (
                          <span className="text-xs text-cyan-400 font-mono uppercase tracking-widest">Processing</span>
                        )}
                      </div>
                      {stepStatus === 'active' && progressData.current_claim && (
                        <p className="text-xs text-zinc-500 mt-1">
                          Claim {progressData.current_claim} {progressData.total_claims ? `of ${progressData.total_claims}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-center text-sm text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> 
              This may take up to a minute depending on the length of the text.
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen pb-20">
      <header className="border-b border-white/10 bg-white/5 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push('/')}>
            <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center">
              <ShieldCheck className="text-white w-5 h-5" />
            </div>
            <span className="font-bold text-xl tracking-tight text-white">AI Hallucination Detector</span>
          </div>
          <button 
            onClick={() => router.push('/analyzer')}
            className="text-sm font-medium px-4 py-2 bg-gradient-to-r from-cyan-500 to-orange-500 text-white rounded-full hover:opacity-90"
          >
            New Analysis
          </button>
        </div>
      </header>

      <main className="container mx-auto px-6 py-12 max-w-6xl">
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          <div className="p-8 rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 flex flex-col items-center justify-center text-center shadow-2xl">
             <span className="text-sm font-medium text-zinc-400 mb-2">Trust Score</span>
             <div className="text-6xl font-black text-white mb-2">{job?.overall_score?.toFixed(0)}<span className="text-2xl text-zinc-500">/100</span></div>
             <div className={cn(
               "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
               (job?.overall_score || 0) > 80 ? "bg-green-500/10 text-green-500" : 
               (job?.overall_score || 0) > 50 ? "bg-yellow-500/10 text-yellow-500" : "bg-red-500/10 text-red-500"
             )}>
               {(job?.overall_score || 0) > 80 ? "Highly Reliable" : (job?.overall_score || 0) > 50 ? "Needs Review" : "Unreliable"}
             </div>
          </div>
          <div className="p-8 rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 flex flex-col items-center justify-center text-center shadow-2xl">
             <span className="text-sm font-medium text-zinc-400 mb-2">Claims Verified</span>
             <div className="text-6xl font-black text-white mb-2">{job?.claims_checked}</div>
             <CheckCircle2 className="w-6 h-6 text-green-500 opacity-30" />
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold mb-6 text-white">Claim Verification Report</h2>
          {claims.map((claim) => (
            <div 
              key={claim.id} 
              className={cn(
                "rounded-2xl border transition-all overflow-hidden",
                expandedClaim === claim.id ? "bg-white/10 border-cyan-500/30 shadow-2xl" : "bg-white/5 border-white/10 hover:border-cyan-500/20"
              )}
            >
              <div 
                className="p-6 flex items-start justify-between cursor-pointer gap-4"
                onClick={() => setExpandedClaim(expandedClaim === claim.id ? null : claim.id)}
              >
                <div className="flex-grow space-y-1">
                  <div className="flex items-center gap-3 mb-2">
                    <VerdictBadge verdict={claim.verdict} />
                    <ConfidenceBadge confidence={claim.confidence} />
                  </div>
                  <p className="text-lg font-medium leading-tight text-white">{claim.text}</p>
                </div>
                {expandedClaim === claim.id ? <ChevronUp className="w-5 h-5 text-zinc-500" /> : <ChevronDown className="w-5 h-5 text-zinc-500" />}
              </div>

              <AnimatePresence>
                {expandedClaim === claim.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t border-white/10"
                  >
                    <div className="p-8 space-y-8 bg-black/20">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">AI Reasoning</h4>
                        <p className="text-zinc-300 leading-relaxed">{claim.reason}</p>
                      </div>

                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-4">Supporting Evidence ({claim.evidence.length})</h4>
                        <div className="grid md:grid-cols-2 gap-4">
                          {claim.evidence.map((ev, i) => (
                            <div key={i} className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                              <div className="flex justify-between items-start">
                                <h5 className="font-bold text-sm text-white line-clamp-1">{ev.title || 'Untitled Source'}</h5>
                                <a href={ev.url} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:text-cyan-300">
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              </div>
                              <p className="text-xs text-zinc-400 italic line-clamp-3">"{ev.relevant_text || ev.snippet}"</p>
                              <div className="text-[10px] text-zinc-600 truncate">{ev.url}</div>
                            </div>
                          ))}
                        </div>
                        {claim.evidence.length === 0 && (
                          <div className="p-8 text-center text-sm text-zinc-500 bg-white/5 rounded-xl border border-dashed border-white/10">
                             No direct evidence found for this claim.
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

function VerdictBadge({ verdict }: { verdict: string }) {
  const styles: Record<string, string> = {
    accurate: "bg-green-500/10 text-green-500",
    hallucinated: "bg-red-500/10 text-red-500",
    unverifiable: "bg-yellow-500/10 text-yellow-500"
  };
  const icons: Record<string, any> = {
    accurate: <CheckCircle2 className="w-3 h-3" />,
    hallucinated: <AlertCircle className="w-3 h-3" />,
    unverifiable: <HelpCircle className="w-3 h-3" />
  };
  return (
    <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1", styles[verdict] || styles.unverifiable)}>
      {icons[verdict]} {verdict}
    </span>
  );
}

function ConfidenceBadge({ confidence }: { confidence: string }) {
  const styles: Record<string, string> = {
    high: "text-green-500/70",
    medium: "text-yellow-500/70",
    low: "text-red-500/70"
  };
  return (
    <span className={cn("text-[10px] font-medium uppercase tracking-widest", styles[confidence] || styles.low)}>
      {confidence} confidence
    </span>
  );
}
