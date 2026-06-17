'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ShieldCheck, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { api, endpoints } from '@/utils/api';

export default function AnalyzerPage() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleAnalyze = async () => {
    if (!text.trim()) return;
    setLoading(true);
    try {
      const response = await api.post(endpoints.analyze, { text });
      const { job_id } = response.data;
      router.push(`/analysis/${job_id}`);
    } catch (error) {
      console.error('Failed to start analysis:', error);
      alert('Failed to start analysis. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const sampleInput = () => {
    setText("Tesla was founded in 2003 by Elon Musk. The company's first car was the Model S, released in 2008. Tesla is currently headquartered in Palo Alto, California.");
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="border-b border-white/10 bg-white/5 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push('/')}>
            <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center">
              <ShieldCheck className="text-white w-5 h-5" />
            </div>
            <span className="font-bold text-xl tracking-tight text-white">AI Hallucination Detector</span>
          </div>
        </div>
      </header>

      <main className="flex-grow container mx-auto px-6 py-12 max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <div className="flex justify-between items-end">
            <div>
              <h1 className="text-3xl font-bold mb-2 text-white">Analyzer</h1>
              <p className="text-zinc-400">Paste the AI-generated text you want to verify.</p>
            </div>
            <button
              onClick={sampleInput}
              className="text-sm font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              <Sparkles className="w-4 h-4" /> Use Sample Input
            </button>
          </div>

          <div className="relative">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste AI response here..."
              className="w-full h-80 p-6 rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 focus:ring-2 focus:ring-cyan-500 focus:border-transparent outline-none transition-all resize-none text-lg leading-relaxed text-white placeholder:text-zinc-500"
            />
            <div className="absolute bottom-4 right-4 text-sm text-zinc-400 flex gap-4">
              <span>{text.split(/\s+/).filter(Boolean).length} words</span>
              <span>{text.length} characters</span>
            </div>
          </div>

          <button
            onClick={handleAnalyze}
            disabled={loading || !text.trim()}
            className="w-full py-4 bg-gradient-to-r from-cyan-500 to-orange-500 text-white rounded-2xl font-bold text-xl flex items-center justify-center gap-3 hover:from-cyan-400 hover:to-orange-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-cyan-500/20"
          >
            {loading ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin" /> Starting Analysis...
              </>
            ) : (
              <>
                Analyze Factual Accuracy <ArrowRight className="w-6 h-6" />
              </>
            )}
          </button>

          <div className="p-6 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10">
            <h3 className="font-bold mb-2 flex items-center gap-2 text-white">
              <ShieldCheck className="w-5 h-5 text-cyan-400" /> What happens next?
            </h3>
            <ul className="space-y-2 text-sm text-zinc-400">
              <li>• VeriFact will extract individual factual claims from your text.</li>
              <li>• It will search the live web for evidence supporting or contradicting each claim.</li>
              <li>• Gemini AI will perform a deep verification and provide a structured report.</li>
            </ul>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
