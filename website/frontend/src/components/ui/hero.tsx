"use client"
import { useEffect, useState } from "react"
import { motion } from "framer-motion"

export default function ShaderShowcase() {
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  if (!isMounted) return null

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <main className="relative z-20 w-full max-w-4xl text-center">
        <motion.div
          className="inline-flex items-center px-4 py-2 rounded-full bg-white/5 backdrop-blur-sm mb-8 relative border border-white/10"
          style={{ filter: "url(#glass-effect)" }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <div className="absolute top-0 left-1 right-1 h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent rounded-full" />
          <span className="text-white/90 text-sm font-medium relative z-10 tracking-wide">
            ✨ Enterprise-Grade Verification
          </span>
        </motion.div>

        <motion.h1
          className="text-6xl md:text-8xl font-bold text-white mb-8 leading-tight tracking-tight"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
        >
          <motion.span
            className="block font-light text-white/90 text-5xl md:text-7xl mb-4 tracking-wider"
            style={{
              background: "linear-gradient(135deg, #ffffff 0%, #06b6d4 30%, #f97316 70%, #ffffff 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              filter: "url(#text-glow)",
            }}
            animate={{
              backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
            }}
            transition={{
              duration: 8,
              repeat: Number.POSITIVE_INFINITY,
              ease: "linear",
            }}
          >
            AI Hallucination
          </motion.span>
          <span className="block font-black text-white drop-shadow-2xl">Detector</span>
        </motion.h1>

        <motion.p
          className="text-xl font-light text-white/70 mb-12 leading-relaxed max-w-2xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8 }}
        >
          The enterprise-grade platform to verify factual claims, collect evidence, and ensure AI accuracy with real-time web search and Gemini-powered analysis.
        </motion.p>

        <motion.div
          className="flex flex-col items-center justify-center gap-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1.0 }}
        >
          <motion.button
            onClick={() => window.location.href = '/analyzer'}
            className="px-12 py-5 rounded-full bg-gradient-to-r from-cyan-500 to-orange-500 text-white font-bold text-lg transition-all duration-300 hover:from-cyan-400 hover:to-orange-400 cursor-pointer shadow-2xl hover:shadow-cyan-500/20 scale-110"
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.95 }}
          >
            Start Analyzing
          </motion.button>
        </motion.div>
      </main>
    </div>
  )
}
