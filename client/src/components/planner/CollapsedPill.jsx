import React from 'react';
import { ChevronRight } from 'lucide-react';

export default function CollapsedPill({
  setIsCollapsed,
  isDark = false
}) {
  return (
    <div
      className="fixed top-3 left-3 font-sans"
      style={{ zIndex: 9995 }}
    >
      <button
        type="button"
        onClick={() => setIsCollapsed(false)}
        className={`p-1.5 pr-3 rounded-full shadow-card-md flex items-center space-x-2 border backdrop-blur-md cursor-pointer transition-all hover:scale-[1.02] ${
          isDark
            ? 'bg-[#0b0f19]/95 border-[rgba(34,211,238,0.2)] text-[#e2e8f0]'
            : 'bg-white/95 border-surface-border text-ink'
        }`}
        title="Open Route Planner"
      >
        <img
          src="/chargenova-logo.svg"
          alt="Charge Nova"
          className="w-7 h-7 rounded-lg shadow-card shrink-0"
        />
        <span className="text-xs font-bold">Planner</span>
        <ChevronRight className="w-3.5 h-3.5 text-primary" />
      </button>
    </div>
  );
}
