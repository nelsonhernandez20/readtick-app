'use client';

import { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { RELEASE_NOTES } from '@/lib/releaseNotes';

interface ReleaseNotesCardProps {
  compact?: boolean;
  defaultOpen?: boolean;
}

export default function ReleaseNotesCard({ compact = false, defaultOpen = true }: ReleaseNotesCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const latest = RELEASE_NOTES[0];

  return (
    <div className="bg-[#14151D] border border-[#292A36] rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#191A23]/80 transition-colors"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Sparkles className="w-4 h-4 text-[#B9FF66] shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#F3F3F3]">Actualizaciones</div>
            <p className="text-[11px] text-slate-400 truncate">
              v{latest.version} · {latest.title}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className={`px-4 pb-4 space-y-4 ${compact ? 'max-h-64 overflow-y-auto' : ''}`}>
          {RELEASE_NOTES.map((release) => (
            <div key={release.version} className="border-t border-[#292A36]/80 pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-baseline gap-2 mb-1.5">
                <span className="text-xs font-black text-[#B9FF66]">v{release.version}</span>
                <span className="text-[10px] text-slate-500">{release.date}</span>
              </div>
              <p className="text-xs font-semibold text-slate-200 mb-2">{release.title}</p>
              <ul className="space-y-1.5 text-[11px] text-slate-400 leading-relaxed list-disc list-inside">
                {release.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}