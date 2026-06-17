export type JobStatus = 'pending' | 'extracting' | 'searching' | 'scraping' | 'verifying' | 'completed' | 'failed';
export type Verdict = 'accurate' | 'hallucinated' | 'unverifiable';
export type Confidence = 'high' | 'medium' | 'low';

export interface AnalysisJob {
  id: string;
  status: JobStatus;
  overall_score: number | null;
  claims_checked: number;
  created_at: string;
}

export interface Evidence {
  url: string;
  title: string;
  snippet: string;
  relevant_text: string;
}

export interface Claim {
  id: string;
  text: string;
  verdict: Verdict;
  confidence: Confidence;
  reason: string;
  evidence: Evidence[];
}

export interface ProgressMessage {
  job_id: string;
  status: JobStatus;
  timestamp: string;
  data: any;
}
