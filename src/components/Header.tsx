import { BarChart3, Database, FileSpreadsheet } from 'lucide-react';

export default function Header() {
  return (
    <header id="app-header" className="relative z-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5 shadow-2xl relative overflow-hidden">
          {/* Decorative subtle glass shine reflection inside the header */}
          <div className="absolute -inset-y-12 -left-1/4 w-1/2 bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-12 pointer-events-none" />
          
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-11 h-11 bg-indigo-600 rounded-xl flex items-center justify-center font-bold text-xl text-white shadow-[0_0_20px_rgba(79,70,229,0.3)] shrink-0">
              R
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                Retail Performance Analytics
              </h1>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                End-to-End SQL & Power BI Portfolio Project Builder
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2.5 relative z-10">
            <div className="px-3.5 py-1.5 bg-indigo-505 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-bold text-indigo-300 uppercase tracking-widest flex items-center gap-1.5 font-mono">
              <Database className="h-3 w-3" /> SQL Engine
            </div>
            <div className="px-3.5 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-full text-[10px] font-bold text-amber-300 uppercase tracking-widest flex items-center gap-1.5 font-mono">
              <BarChart3 className="h-3 w-3" /> Power BI Visuals
            </div>
            <div className="px-3.5 py-1.5 bg-emerald-500/10 border border-emerald-500/25 rounded-full text-[10px] font-bold text-emerald-300 uppercase tracking-widest flex items-center gap-1.5 font-mono">
              <FileSpreadsheet className="h-3 w-3" /> Excel ETL
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
