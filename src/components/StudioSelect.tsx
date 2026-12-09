import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface StudioSelectOption {
  value: string;
  label: string;
  group?: string;
  color?: string;
  meta?: string;
  disabled?: boolean;
}

export interface StudioSelectProps {
  id?: string;
  value: string;
  options: StudioSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  size?: 'sm' | 'md';
  activeHighlight?: boolean;
  disabled?: boolean;
  className?: string;
  emptyMessage?: string;
}

interface MenuPosition {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

interface OptionGroupSection {
  group: string | null;
  items: { option: StudioSelectOption; flatIndex: number }[];
}

export function StudioSelect({
  id,
  value,
  options,
  onChange,
  placeholder = 'Select an option...',
  ariaLabel,
  ariaLabelledBy,
  size = 'md',
  activeHighlight = false,
  disabled = false,
  className = '',
  emptyMessage = 'No options available',
}: StudioSelectProps) {
  const reactId = useId();
  const listboxId = `studio-select-listbox-${reactId}`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const typeAheadRef = useRef<{ buffer: string; timer: number | null }>({
    buffer: '',
    timer: null,
  });

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value],
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const sections = useMemo<OptionGroupSection[]>(() => {
    const result: OptionGroupSection[] = [];
    const groupMap = new Map<string | null, OptionGroupSection>();

    options.forEach((option, flatIndex) => {
      const key = option.group ?? null;
      let section = groupMap.get(key);
      if (!section) {
        section = { group: key, items: [] };
        groupMap.set(key, section);
        result.push(section);
      }
      section.items.push({ option, flatIndex });
    });

    return result;
  }, [options]);

  const findNextEnabledIndex = useCallback(
    (startIndex: number, direction: 1 | -1): number => {
      if (options.length === 0) return -1;
      for (let step = 1; step <= options.length; step++) {
        const idx = (startIndex + step * direction + options.length) % options.length;
        if (!options[idx].disabled) return idx;
      }
      return -1;
    },
    [options],
  );

  const findEdgeEnabledIndex = useCallback(
    (edge: 'first' | 'last'): number => {
      if (options.length === 0) return -1;
      if (edge === 'first') {
        return options.findIndex((o) => !o.disabled);
      }
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) return i;
      }
      return -1;
    },
    [options],
  );

  const computeMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const margin = 8;
    const minW = size === 'sm' ? 212 : rect.width;
    const width = Math.min(Math.max(rect.width, minW), viewportW - margin * 2);
    const left = Math.max(margin, Math.min(rect.left, viewportW - width - margin));

    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const estimatedHeight = Math.min(288, Math.max(88, options.length * 42 + sections.length * 24));
    const shouldFlipUp = spaceBelow < Math.min(estimatedHeight, 220) && spaceAbove > spaceBelow;

    if (shouldFlipUp) {
      setMenuPos({
        left,
        width,
        bottom: viewportH - rect.top + 6,
        maxHeight: Math.min(288, Math.max(140, spaceAbove)),
      });
    } else {
      setMenuPos({
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.min(288, Math.max(140, spaceBelow)),
      });
    }
  }, [options.length, sections.length, size]);

  const openMenu = useCallback(
    (initialIdx?: number) => {
      if (disabled) return;
      const targetIdx =
        initialIdx !== undefined
          ? initialIdx
          : selectedIndex >= 0 && !options[selectedIndex]?.disabled
            ? selectedIndex
            : findEdgeEnabledIndex('first');
      setActiveIndex(targetIdx);
      computeMenuPosition();
      setOpen(true);
    },
    [disabled, selectedIndex, options, findEdgeEnabledIndex, computeMenuPosition],
  );

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const selectIndex = useCallback(
    (idx: number) => {
      const opt = options[idx];
      if (!opt || opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [options, onChange, closeMenu],
  );

  // Keep menu positioned on resize & ancestor scroll while open
  useEffect(() => {
    if (!open) return;
    computeMenuPosition();

    const handleScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      computeMenuPosition();
    };
    const handleResize = () => computeMenuPosition();

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open, computeMenuPosition]);

  // Close on outside pointerdown
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      closeMenu(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open, closeMenu]);

  // Capture-phase Escape handler so closing a dropdown inside a modal never dismisses the modal
  useEffect(() => {
    if (!open) return;
    const handleCaptureKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        closeMenu(true);
      }
    };
    window.addEventListener('keydown', handleCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', handleCaptureKeyDown, true);
  }, [open, closeMenu]);

  // Scroll highlighted option into view
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const el = optionRefs.current[activeIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  // Clean up type-ahead timer on unmount
  useEffect(() => {
    return () => {
      if (typeAheadRef.current.timer !== null) {
        window.clearTimeout(typeAheadRef.current.timer);
      }
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setActiveIndex((prev) => findNextEnabledIndex(prev < 0 ? -1 : prev, 1));
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openMenu(selectedIndex >= 0 ? selectedIndex : findEdgeEnabledIndex('last'));
      } else {
        setActiveIndex((prev) => findNextEnabledIndex(prev < 0 ? 0 : prev, -1));
      }
      return;
    }

    if (e.key === 'Home') {
      if (open) {
        e.preventDefault();
        setActiveIndex(findEdgeEnabledIndex('first'));
      }
      return;
    }

    if (e.key === 'End') {
      if (open) {
        e.preventDefault();
        setActiveIndex(findEdgeEnabledIndex('last'));
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else if (activeIndex >= 0) {
        selectIndex(activeIndex);
      } else {
        closeMenu(true);
      }
      return;
    }

    if (e.key === 'Tab') {
      if (open) {
        closeMenu(false);
      }
      return;
    }

    // Type-ahead character jump
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const char = e.key.toLowerCase();
      if (typeAheadRef.current.timer !== null) {
        window.clearTimeout(typeAheadRef.current.timer);
      }
      typeAheadRef.current.buffer += char;
      const query = typeAheadRef.current.buffer;
      typeAheadRef.current.timer = window.setTimeout(() => {
        typeAheadRef.current.buffer = '';
        typeAheadRef.current.timer = null;
      }, 500);

      const startIdx = activeIndex >= 0 ? activeIndex : 0;
      const matchPrefix = () => {
        for (let i = 0; i < options.length; i++) {
          const idx = (startIdx + i) % options.length;
          const opt = options[idx];
          if (!opt.disabled && opt.label.toLowerCase().startsWith(query)) {
            return idx;
          }
        }
        return -1;
      };
      const found = matchPrefix();
      if (found >= 0) {
        e.preventDefault();
        if (open) {
          setActiveIndex(found);
        } else {
          onChange(options[found].value);
        }
      }
    }
  };

  const sizeClasses =
    size === 'sm'
      ? 'px-3 py-2 sm:py-1.5 text-xs min-h-[36px] sm:min-h-[32px]'
      : 'px-3.5 py-2.5 text-sm min-h-[42px]';

  const triggerToneClasses = activeHighlight
    ? 'bg-[#1F5E4B]/[0.05] dark:bg-[#34A07B]/[0.10] border-[#1F5E4B]/55 dark:border-[#34A07B]/55 text-[#191816] dark:text-[#F2EFE9]'
    : 'bg-[#F8F7F4] dark:bg-[#141311] border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] hover:border-[#CBC6BC] dark:hover:border-[#3F3C35]';

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`inline-flex items-center justify-between gap-2 w-full rounded-lg border font-medium text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 focus-visible:border-[#1F5E4B] dark:focus-visible:border-[#34A07B] disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${triggerToneClasses} ${className}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selectedOption?.color ? (
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.color }}
            />
          ) : null}
          <span
            className={`truncate ${
              selectedOption
                ? 'text-[#191816] dark:text-[#F2EFE9]'
                : 'text-[#8E897F] font-normal'
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>

        <span className="flex items-center gap-2 shrink-0">
          {selectedOption?.meta && size === 'md' ? (
            <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-[#5F5B53] dark:text-[#A39E93]">
              {selectedOption.meta}
            </span>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            className={`w-3.5 h-3.5 text-[#5F5B53] dark:text-[#A39E93] transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {open && menuPos && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel ?? 'Options'}
              style={{
                position: 'fixed',
                left: `${menuPos.left}px`,
                width: `${menuPos.width}px`,
                maxHeight: `${menuPos.maxHeight}px`,
                top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
                bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              }}
              className="z-[70] overflow-y-auto overscroll-contain rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] shadow-lg ring-1 ring-black/5 dark:ring-white/5 py-1.5"
            >
              {options.length === 0 ? (
                <div className="px-3.5 py-3 text-xs text-[#5F5B53] dark:text-[#A39E93] text-center">
                  {emptyMessage}
                </div>
              ) : (
                sections.map((section, sectionIdx) => {
                  const groupHeadingId = section.group
                    ? `${listboxId}-group-${sectionIdx}`
                    : undefined;

                  const content = section.items.map(({ option, flatIndex }) => {
                    const isSelected = option.value === value;
                    const isActive = flatIndex === activeIndex;

                    return (
                      <button
                        key={`${option.value}-${flatIndex}`}
                        ref={(el) => {
                          optionRefs.current[flatIndex] = el;
                        }}
                        id={`${listboxId}-opt-${flatIndex}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={option.disabled}
                        onMouseEnter={() => {
                          if (!option.disabled) setActiveIndex(flatIndex);
                        }}
                        onMouseDown={(e) => {
                          // Prevent trigger blur before selection registers
                          e.preventDefault();
                        }}
                        onClick={() => selectIndex(flatIndex)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors ${
                          size === 'sm' ? 'text-xs' : 'text-sm'
                        } ${
                          option.disabled
                            ? 'opacity-45 cursor-not-allowed'
                            : isActive
                              ? 'bg-[#F2F0EB] dark:bg-[#24221E]'
                              : 'hover:bg-[#F8F7F4] dark:hover:bg-[#24221E]/70'
                        } ${
                          isSelected
                            ? 'text-[#1F5E4B] dark:text-[#34A07B] font-medium'
                            : 'text-[#191816] dark:text-[#F2EFE9]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0 flex-1">
                          {option.color ? (
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: option.color }}
                            />
                          ) : null}
                          <span className="truncate">{option.label}</span>
                        </span>

                        <span className="flex items-center gap-2 shrink-0">
                          {option.meta ? (
                            <span className="text-[11px] font-mono tabular-nums text-[#5F5B53] dark:text-[#A39E93]">
                              {option.meta}
                            </span>
                          ) : null}
                          <span className="w-4 flex items-center justify-center">
                            {isSelected ? (
                              <Check
                                aria-hidden="true"
                                className="w-3.5 h-3.5 text-[#1F5E4B] dark:text-[#34A07B]"
                              />
                            ) : null}
                          </span>
                        </span>
                      </button>
                    );
                  });

                  if (!section.group) {
                    return <React.Fragment key={`ungrouped-${sectionIdx}`}>{content}</React.Fragment>;
                  }

                  return (
                    <div
                      key={section.group}
                      role="group"
                      aria-labelledby={groupHeadingId}
                      className={
                        sectionIdx > 0
                          ? 'mt-1 pt-1 border-t border-[#E6E3DC]/80 dark:border-[#2D2B26]'
                          : ''
                      }
                    >
                      <div
                        id={groupHeadingId}
                        className="px-3 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#5F5B53] dark:text-[#A39E93]"
                      >
                        {section.group}
                      </div>
                      {content}
                    </div>
                  );
                })
              )}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
