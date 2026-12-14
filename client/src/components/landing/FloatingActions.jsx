import React, { useState, useEffect } from 'react';
import { ArrowUp, Zap } from 'lucide-react';

export default function FloatingActions({ onLaunchPlanner }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 240);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex items-center space-x-2 font-sans animate-fade-up">
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="p-2.5 bg-white/95 backdrop-blur text-ink-secondary hover:text-primary border border-surface-border rounded-full shadow-card transition-all text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:scale-105"
        title="Back to Top"
      >
        <ArrowUp className="w-4 h-4" />
      </button>
      <button
        onClick={() => onLaunchPlanner()}
        className="px-4 py-2.5 bg-primary hover:bg-primary-700 text-white font-semibold rounded-full shadow-card-lg transition-all flex items-center gap-2 text-xs cursor-pointer hover:scale-105 active:scale-95"
      >
        <Zap className="w-4 h-4 fill-current" />
        <span>Launch Planner</span>
      </button>
    </div>
  );
}
