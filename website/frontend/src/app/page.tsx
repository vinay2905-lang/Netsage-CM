'use client';

import ShaderShowcase from "@/components/ui/hero";
import { Search, FileText, Zap } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <ShaderShowcase />

      <main className="flex-grow">
        {/* Features Section */}
        <section id="features" className="py-32">
          <div className="container mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">Powerful Detection Pipeline</h2>
              <p className="text-zinc-400">Everything you need to trust your AI output.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                { icon: <Search />, title: "Live Web Search", desc: "Real-time evidence collection from the entire web." },
                { icon: <FileText />, title: "Atomic Claims", desc: "Deconstructs complex text into verifiable factual statements." },
                { icon: <Zap />, title: "Gemini Analysis", desc: "Advanced reasoning to cross-reference evidence and claims." }
              ].map((f, i) => (
                <div key={i} className="p-8 rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 hover:border-cyan-500/50 transition-colors">
                  <div className="w-12 h-12 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-400 mb-6">
                    {f.icon}
                  </div>
                  <h3 className="text-xl font-bold mb-3 text-white">{f.title}</h3>
                  <p className="text-zinc-400">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-12 border-t border-white/10">
        <div className="container mx-auto px-6 text-center text-zinc-500 text-sm">
          <p>© 2026 VeriFact. Built for the era of AI reliability.</p>
        </div>
      </footer>
    </div>
  );
}
