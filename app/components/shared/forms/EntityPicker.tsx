import { useCallback, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { useDismissablePanel } from "@/lib/use-dismissable-panel";
import { Z_POPOVER } from "@/lib/z-index";

const TRIGGER_SIZE_CLASSES = {
  xs: "input-xs",
  sm: "input-sm",
  md: "input-md",
} as const;

const TYPEAHEAD_RESET_MS = 600;

export interface EntityPickerProps<T> {
  items: readonly T[];
  getKey: (item: T) => string;
  onSelect: (item: T) => void;
  trigger: ReactNode;
  renderItem: (item: T) => ReactNode;
  itemClassName?: (item: T) => string;
  disabled?: boolean;
  error?: boolean;
  ariaDescribedBy?: string;
  className?: string;
  ariaLabel?: string;
  triggerSize?: "xs" | "sm" | "md";
  search?: ReactNode;
  footer?: (close: () => void) => ReactNode;
  emptyMessage?: ReactNode;
  listClassName?: string;
}

export function EntityPicker<T>({
  items,
  getKey,
  onSelect,
  trigger,
  renderItem,
  itemClassName,
  disabled,
  error,
  ariaDescribedBy,
  className = "",
  ariaLabel,
  triggerSize = "sm",
  search,
  footer,
  emptyMessage,
  listClassName = "flex-1",
}: EntityPickerProps<T>) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    portalContainer: HTMLElement;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const typeaheadQueryRef = useRef("");
  const typeaheadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const close = () => setOpen(false);

  const handleListKeyDown = useCallback((e: React.KeyboardEvent<HTMLUListElement>) => {
    const options = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>(
        ':scope > li[role="option"] > button',
      ),
    );

    if (options.length === 0) return;

    const activeIndex = options.indexOf(document.activeElement as HTMLButtonElement);

    if (
      e.key === "ArrowDown" ||
      e.key === "ArrowUp" ||
      e.key === "Home" ||
      e.key === "End"
    ) {
      e.preventDefault();

      const lastIndex = options.length - 1;
      const nextIndex =
        e.key === "ArrowDown"
          ? activeIndex < 0
            ? 0
            : Math.min(activeIndex + 1, lastIndex)
          : e.key === "ArrowUp"
            ? activeIndex <= 0
              ? 0
              : activeIndex - 1
            : e.key === "Home"
              ? 0
              : lastIndex;

      options[nextIndex].focus();
      return;
    }

    if (e.key.length !== 1 || e.ctrlKey || e.altKey || e.metaKey) return;

    if (typeaheadTimeoutRef.current) {
      clearTimeout(typeaheadTimeoutRef.current);
    }

    typeaheadQueryRef.current += e.key.toLowerCase();

    typeaheadTimeoutRef.current = setTimeout(() => {
      typeaheadQueryRef.current = "";
    }, TYPEAHEAD_RESET_MS);

    const query = typeaheadQueryRef.current;
    const isRepeatedSingleChar =
      query.length > 1 && [...query].every((c) => c === query[0]);

    const effectiveQuery = isRepeatedSingleChar ? query[0] : query;
    const searchStart = isRepeatedSingleChar ? activeIndex + 1 : 0;

    const matchIndex = options
      .map((_, i) => (i + searchStart) % options.length)
      .find((i) =>
        options[i].textContent?.trim().toLowerCase().startsWith(effectiveQuery),
      );

    if (matchIndex !== undefined) {
      e.preventDefault();
      options[matchIndex].focus();
    }
  }, []);

  const updateCoords = useCallback(() => {
    const triggerElement = triggerRef.current;
    if (!triggerElement) return;

    const rect = triggerElement.getBoundingClientRect();
    const top = rect.bottom + 4;

    setCoords({
      top,
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(160, window.innerHeight - top - 8),
      portalContainer: triggerElement.closest("dialog") ?? document.body,
    });
  }, []);

  useDismissablePanel({
    open: open && !disabled,
    onClose: close,
    panelRef,
    triggerRef,
    reposition: updateCoords,
  });

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (disabled) return;
          updateCoords();
          setOpen((v) => !v);
        }}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-invalid={!!error}
        aria-describedby={ariaDescribedBy}
        className={`input input-bordered ${TRIGGER_SIZE_CLASSES[triggerSize]} relative flex w-full items-center justify-between gap-2 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] ${error ? "input-error" : ""} ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
      >
        {trigger}
        <ChevronDown data-no-flip className="size-4 shrink-0 opacity-50" />
      </button>

      {open &&
        !disabled &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="presentation"
            data-floating-menu=""
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
              transform: "translateZ(0)",
            }}
            className={`menu bg-base-100 border-base-300 fixed ${Z_POPOVER} flex-col flex-nowrap gap-1 overflow-hidden rounded-xl border p-2 shadow-lg`}
          >
            {search}

            <ul
              role="listbox"
              onKeyDown={handleListKeyDown}
              className={`${listClassName} min-h-0 overflow-y-auto`}
            >
              {items.map((item) => (
                <li key={getKey(item)} role="option">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      close();
                    }}
                    className={`hover:bg-base-200 focus-visible:outline-primary/50 relative flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-start text-sm before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 ${itemClassName?.(item) ?? ""}`}
                  >
                    {renderItem(item)}
                  </button>
                </li>
              ))}

              {items.length === 0 && emptyMessage && (
                <li className="text-base-content/50 px-2 py-1.5 text-sm">
                  {emptyMessage}
                </li>
              )}
            </ul>

            {footer?.(close)}
          </div>,
          coords.portalContainer,
        )}
    </div>
  );
}
