import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

/**
 * ElegantSelect — Bespoke glassmorphic dropdown replacing plain OS <select> menus.
 * Renders via portal so it never gets clipped by overflow:hidden cards/modals,
 * auto-flips upward near the bottom of the viewport, and supports dark mode & keyboard nav.
 *
 * options: Array<{ value, label, sub?, glyph?, badgeClass?, disabled? }>
 */
export function ElegantSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  label,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  size = 'md', // 'sm' | 'md'
  disabled = false,
  id
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState({});
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const selected = options.find((opt) => String(opt.value) === String(value)) || null;

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(300, options.length * 48 + 16);
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setMenuStyle({
      position: 'fixed',
      left: `${Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 200) - 8))}px`,
      width: `${Math.max(rect.width, 180)}px`,
      ...(openUp
        ? { bottom: `${window.innerHeight - rect.top + 8}px` }
        : { top: `${rect.bottom + 8}px` }),
      zIndex: 10050
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleOutside = (e) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        menuRef.current && !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleScrollResize = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleScrollResize);
    window.addEventListener('scroll', handleScrollResize, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleScrollResize);
      window.removeEventListener('scroll', handleScrollResize, true);
    };
  }, [open, options.length]);

  const sizePad = size === 'sm' ? 'px-3 py-1.5 text-xs rounded-xl' : 'px-3.5 py-2.5 text-xs sm:text-sm rounded-xl';

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label || placeholder}
        onClick={() => !disabled && setOpen((p) => !p)}
        className={`w-full flex items-center justify-between gap-2.5 text-left border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizePad} ${
          open
            ? 'bg-white dark:bg-surface-800 border-purple-500 ring-4 ring-purple-500/15 text-surface-900 dark:text-surface-100 shadow-md shadow-purple-500/10'
            : 'bg-white dark:bg-surface-800/90 border-surface-200 dark:border-surface-700 hover:border-purple-400 hover:bg-purple-50/30 dark:hover:bg-surface-800 text-surface-800 dark:text-surface-100 shadow-sm'
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2.5 min-w-0 flex-1">
          {selected?.glyph && (
            <span
              className={`w-6 h-6 rounded-lg bg-gradient-to-br ${
                selected.badgeClass || 'from-purple-600 to-indigo-600'
              } text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 shadow-sm`}
            >
              {selected.glyph}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate font-semibold">
            {selected ? selected.label : <span className="text-surface-400 font-normal">{placeholder}</span>}
          </span>
        </span>
        <span
          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
            open
              ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 rotate-180'
              : 'bg-surface-100 dark:bg-surface-700 text-purple-600 dark:text-purple-400'
          }`}
        >
          <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
        </span>
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          style={menuStyle}
          className={`rounded-2xl bg-white/95 dark:bg-surface-900/95 backdrop-blur-xl border border-purple-200/80 dark:border-purple-800/60 shadow-2xl shadow-purple-900/15 dark:shadow-black/50 p-1.5 max-h-[288px] overflow-y-auto ${menuClassName}`}
        >
          {label && (
            <div className="px-2.5 pt-1 pb-1.5 mb-1 border-b border-surface-100 dark:border-surface-800 text-[10px] font-extrabold uppercase tracking-wider text-surface-400">
              {label}
            </div>
          )}
          <div className="space-y-0.5">
            {options.map((opt) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  disabled={opt.disabled}
                  aria-selected={isSelected}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isSelected
                      ? 'bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/70 dark:to-indigo-950/50 text-purple-900 dark:text-purple-100 ring-1 ring-purple-200 dark:ring-purple-700/70 shadow-sm'
                      : 'text-surface-700 dark:text-surface-200 hover:bg-purple-50/70 dark:hover:bg-surface-800'
                  }`}
                >
                  {opt.glyph && (
                    <span
                      className={`w-7 h-7 rounded-lg bg-gradient-to-br ${
                        opt.badgeClass || 'from-purple-600 to-indigo-600'
                      } text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      {opt.glyph}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs truncate ${isSelected ? 'font-bold' : 'font-semibold'}`}>
                      {opt.label}
                    </p>
                    {opt.sub && (
                      <p className="text-[10px] text-surface-500 dark:text-surface-400 truncate">
                        {opt.sub}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <span className="w-4.5 h-4.5 p-0.5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
