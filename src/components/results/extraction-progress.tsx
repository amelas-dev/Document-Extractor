'use client';

import { useState, useEffect, useRef } from 'react';

interface ProgressStep {
  label: string;
  durationMs: number;
}

interface ExtractionProgressProps {
  fileName: string;
  startedAt: number;
  completedSteps: ProgressStep[];
  activeStepLabel?: string;
}

function formatDuration(ms: number): string {
  if (ms < 60000) return `${Math.round(ms / 1000)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

function formatElapsed(ms: number): string {
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

export default function ExtractionProgress({
  fileName,
  startedAt,
  completedSteps,
  activeStepLabel,
}: ExtractionProgressProps) {
  const [elapsed, setElapsed] = useState(Date.now() - startedAt);
  const [activeElapsed, setActiveElapsed] = useState(0);
  const activeStartRef = useRef(Date.now());
  const prevStepCountRef = useRef(completedSteps.length);

  // Reset active step timer when a new step completes
  useEffect(() => {
    if (completedSteps.length !== prevStepCountRef.current) {
      activeStartRef.current = Date.now();
      prevStepCountRef.current = completedSteps.length;
    }
  }, [completedSteps.length]);

  // Tick both timers
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(Date.now() - startedAt);
      setActiveElapsed(Date.now() - activeStartRef.current);
    }, 100);
    return () => clearInterval(interval);
  }, [startedAt]);

  return (
    <div className="flex flex-col items-center justify-center h-full px-6">
      {/* File name */}
      <p className="text-sm text-gray-500 mb-5">
        <span className="font-medium text-brand-gray">{fileName}</span>
      </p>

      {/* Step list */}
      <div className="w-full max-w-xs space-y-2">
        {/* Completed steps */}
        {completedSteps.map((step, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-3 animate-[step-enter_0.25s_ease-out]"
          >
            <div className="flex items-center gap-2 min-w-0">
              <svg className="w-3.5 h-3.5 text-brand shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              <span className="text-xs text-gray-400 truncate">{step.label}</span>
            </div>
            <span className="text-[10px] text-gray-300 tabular-nums shrink-0 font-mono">
              {formatDuration(step.durationMs)}
            </span>
          </div>
        ))}

        {/* Active step */}
        {activeStepLabel && (
          <div className="flex items-center justify-between gap-3 animate-[step-enter_0.25s_ease-out]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-2.5 w-2.5 rounded-full bg-brand/40" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-brand" />
              </span>
              <span className="text-xs text-brand-gray font-medium truncate">{activeStepLabel}</span>
            </div>
            <span className="text-[10px] text-brand/70 tabular-nums shrink-0 font-mono">
              {formatDuration(activeElapsed)}
            </span>
          </div>
        )}
      </div>

      {/* Elapsed timer */}
      <div className="mt-6 text-[11px] text-gray-300 tabular-nums font-mono">
        {formatElapsed(elapsed)} elapsed
      </div>
    </div>
  );
}
