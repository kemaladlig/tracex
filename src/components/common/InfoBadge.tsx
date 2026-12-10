import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';

interface InfoBadgeProps {
  title?: string;
  content: string;
  className?: string;
}

interface Coords {
  top?: number;
  bottom?: number;
  right: number;
  maxWidth: number;
}

export const InfoBadge: React.FC<InfoBadgeProps> = ({ title, content, className = '' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const updatePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const right = Math.max(12, window.innerWidth - rect.right);
    const maxWidth = Math.min(310, window.innerWidth - 24);
    const showAbove = rect.bottom + 190 > window.innerHeight && rect.top > 170;

    setCoords({
      top: showAbove ? undefined : rect.bottom + 6,
      bottom: showAbove ? window.innerHeight - rect.top + 6 : undefined,
      right,
      maxWidth,
    });
  };

  useEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative inline-flex items-center ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        title={title || 'Bilgi'}
        aria-label={title || 'Bilgi'}
        className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer inline-flex items-center justify-center"
      >
        <Info className="w-3.5 h-3.5 stroke-[1.75]" />
      </button>

      {isOpen && coords &&
        createPortal(
          <>
            {/* Backdrop: Outside click closes cleanly */}
            <div
              className="fixed inset-0 z-9998 bg-slate-900/15 dark:bg-slate-950/40 transition-opacity"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
            />

            {/* Portal Popover */}
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                top: coords.top !== undefined ? `${coords.top}px` : undefined,
                bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
                right: `${coords.right}px`,
                width: `${coords.maxWidth}px`,
              }}
              className="forced-border-fallback fixed z-9999 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg text-left animate-popIn"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 mb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Info className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[1.75]" />
                  <span className="truncate">{title || 'Bilgi'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Kapat"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 ml-1 transition-colors"
                >
                  <X className="w-3.5 h-3.5 stroke-[1.75]" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {content}
              </p>
            </div>
          </>,
          document.body
        )}
    </div>
  );
};
