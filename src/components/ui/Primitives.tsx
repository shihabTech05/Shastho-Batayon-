import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Inbox, Loader2, RefreshCw, X } from 'lucide-react';

function isBnDocument(): boolean {
  return typeof document !== 'undefined' && document.documentElement.lang === 'bn';
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer';
  const sizes = {
    sm: 'min-h-[44px] px-3.5 text-sm',
    md: 'min-h-[48px] px-4.5 text-[15px]',
    lg: 'min-h-[52px] px-6 text-base',
  }[size];
  const variants = {
    primary: 'bg-[#064E7B] text-white hover:bg-[#043B5E] active:bg-[#063831]',
    secondary: 'bg-white text-[#1F1F1F] border border-[#DDD8DF] hover:bg-[#F5F7FB]',
    soft: 'bg-[#E6EFEA] text-[#043B5E] border border-[#C6DCD1] hover:bg-[#D7E8DF]',
    ghost: 'bg-transparent text-[#043B5E] hover:bg-[#EDEBF0]',
    danger: 'bg-[#B43232] text-white hover:bg-[#912424]',
  }[variant];

  return (
    <button
      type={type}
      className={`${base} ${sizes} ${variants} ${fullWidth ? 'w-full min-w-0 shrink' : 'shrink-0'} ${className}`}
      {...props}
    />
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-[#E0DDE3] bg-white shadow-[0_1px_2px_rgba(31,31,31,0.04)] ${className}`}>
      {children}
    </div>
  );
}

export function Input({
  label,
  error,
  hint,
  id,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
}) {
  const autoId = useId();
  const inputId = id || props.name || autoId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-[#1F1F1F]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full min-h-[48px] rounded-xl border bg-white px-3.5 text-[15px] text-[#1F1F1F] placeholder:text-[#666A70] transition-colors ${
          error ? 'border-[#B43232] bg-red-50/40' : 'border-[#D8D4DC] focus:border-[#064E7B]'
        } ${className}`}
        {...props}
      />
      {error && (
        <p role="alert" className="text-sm font-semibold text-[#991B1B]">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs font-medium text-[#52555A]">{hint}</p>}
    </div>
  );
}

export function Textarea({
  label,
  error,
  id,
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
}) {
  const autoId = useId();
  const inputId = id || props.name || autoId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-[#1F1F1F]">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        className={`w-full min-h-[88px] rounded-xl border bg-white p-3.5 text-[15px] text-[#1F1F1F] placeholder:text-[#666A70] ${
          error ? 'border-[#B43232]' : 'border-[#D8D4DC] focus:border-[#064E7B]'
        } ${className}`}
        {...props}
      />
      {error && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  id,
  options,
  value,
  onChange,
  disabled,
  className = '',
}: {
  label?: string;
  id?: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const autoId = useId();
  const selectId = id || autoId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-semibold text-[#1F1F1F]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full min-h-[48px] rounded-xl border border-[#D8D4DC] bg-white px-3 text-[15px] text-[#1F1F1F] disabled:bg-[#EFEEF1] disabled:text-[#52555A] ${className}`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-[48px] w-full items-center justify-between gap-4 rounded-xl px-1 text-left transition-opacity disabled:opacity-50 cursor-pointer"
    >
      <div className="min-w-0">
        <div className="text-[15px] font-semibold text-[#1F1F1F]">{label}</div>
        {description && <div className="text-xs text-[#52555A]">{description}</div>}
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#064E7B]' : 'bg-[#D2CED6]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex rounded-xl bg-[#ECEAF0] p-1 border border-[#E0DDE3]"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white text-[#1F1F1F] shadow-sm'
                : 'text-[#52555A] hover:text-[#1F1F1F]'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const SM_MAX_WIDTH: Record<string, string> = {
  'max-w-sm': 'sm:max-w-sm',
  'max-w-md': 'sm:max-w-md',
  'max-w-lg': 'sm:max-w-lg',
  'max-w-xl': 'sm:max-w-xl',
  'max-w-2xl': 'sm:max-w-2xl',
};

let scrollLockCount = 0;
let savedHtmlStyle = { overflow: '', overflowY: '', overscrollBehavior: '' };
let savedBodyStyle = { overflow: '', overflowY: '', overscrollBehavior: '', paddingRight: '' };

function acquireBodyScrollLock() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (scrollLockCount === 0) {
    const html = document.documentElement;
    const body = document.body;
    savedHtmlStyle = {
      overflow: html.style.overflow,
      overflowY: html.style.overflowY,
      overscrollBehavior: html.style.overscrollBehavior,
    };
    savedBodyStyle = {
      overflow: body.style.overflow,
      overflowY: body.style.overflowY,
      overscrollBehavior: body.style.overscrollBehavior,
      paddingRight: body.style.paddingRight,
    };
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    html.classList.add('sb-scroll-locked');
    html.style.overflow = 'hidden';
    html.style.overflowY = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overflowY = 'hidden';
    body.style.overscrollBehavior = 'none';
    if (scrollbarWidth > 0) {
      const currentPadding = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }
  }
  scrollLockCount += 1;
}

function releaseBodyScrollLock() {
  if (typeof document === 'undefined') return;
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) {
    const html = document.documentElement;
    const body = document.body;
    html.classList.remove('sb-scroll-locked');
    html.style.overflow = savedHtmlStyle.overflow;
    html.style.overflowY = savedHtmlStyle.overflowY;
    html.style.overscrollBehavior = savedHtmlStyle.overscrollBehavior;
    body.style.overflow = savedBodyStyle.overflow;
    body.style.overflowY = savedBodyStyle.overflowY;
    body.style.overscrollBehavior = savedBodyStyle.overscrollBehavior;
    body.style.paddingRight = savedBodyStyle.paddingRight;
  }
}

export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    acquireBodyScrollLock();
    return () => {
      releaseBodyScrollLock();
    };
  }, [locked]);
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  maxWidth = 'max-w-lg',
  onBack,
  headerAction,
  hideClose = false,
  bodyClassName = '',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  onBack?: () => void;
  headerAction?: React.ReactNode;
  hideClose?: boolean;
  bodyClassName?: string;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const getFocusable = (): HTMLElement[] => {
      const root = panelRef.current;
      if (!root) return [];
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);
    };

    const focusTimer = window.setTimeout(() => {
      const focusables = getFocusable();
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panelRef.current?.focus();
      }
    }, 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getFocusable();
        if (focusables.length === 0) {
          e.preventDefault();
          panelRef.current?.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || active === first || !panelRef.current?.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !panelRef.current?.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey);
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus();
      }
    };
  }, [open]);

  if (!open) return null;
  const closeLabel = isBnDocument() ? 'বন্ধ করুন' : 'Close';
  const backLabel = isBnDocument() ? 'পেছনে যান' : 'Back';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden overscroll-none bg-[#1F1F1F]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`m-0 flex max-h-[92dvh] w-full max-w-none flex-col overflow-hidden rounded-t-3xl rounded-b-none bg-white shadow-[0_-8px_36px_rgba(31,31,31,0.18)] sm:m-4 sm:max-h-[88vh] ${SM_MAX_WIDTH[maxWidth] || 'sm:max-w-lg'} sm:rounded-2xl sm:shadow-2xl animate-sheet-up outline-none`}
      >
        {/* Mobile drag handle indicator */}
        <div className="flex shrink-0 justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-[#D8D4DC]" />
        </div>

        {/* Sticky header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-[#EAE7EC] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
              </button>
            )}
            <h2 className="min-w-0 truncate text-[17px] font-bold leading-snug text-[#1F1F1F] sm:text-lg">
              {title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {headerAction}
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable body */}
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 ${bodyClassName}`}>
          {children}
        </div>

        {/* Sticky edge-to-edge bottom footer */}
        {footer && (
          <div className="w-full shrink-0 border-t border-[#EAE7EC] bg-[#F5F7FB] px-4 pt-3 pb-footer-safe sm:px-5 sm:py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
  onBack,
  headerAction,
  hideClose,
  bodyClassName,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  onBack?: () => void;
  headerAction?: React.ReactNode;
  hideClose?: boolean;
  bodyClassName?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={footer}
      onBack={onBack}
      headerAction={headerAction}
      hideClose={hideClose}
      bodyClassName={bodyClassName}
      maxWidth="max-w-xl"
    >
      {children}
    </Modal>
  );
}

/**
 * Unified full-page Editor / Add / Change shell:
 * 1. Top bar: Back button + Page header (+ optional Cross button on right, nothing else)
 * 2. Middle body: dedicated scrollable viewport
 * 3. Bottom footer: pinned primary + optional secondary button group
 */
export function EditorPageShell({
  title,
  onBack,
  onClose,
  footer,
  children,
  maxWidth = 'max-w-2xl',
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  onClose?: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const backLabel = isBnDocument() ? 'পেছনে যান' : 'Back';
  const closeLabel = isBnDocument() ? 'বন্ধ করুন' : 'Close';
  const [isMobileOverlay, setIsMobileOverlay] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileOverlay(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useBodyScrollLock(isMobileOverlay);

  return (
    <div
      data-testid="editor-page-shell"
      className={`fixed inset-0 z-40 flex flex-col overflow-hidden overscroll-none bg-[#F5F7FB] animate-page-in md:static md:z-auto md:mx-auto md:h-[calc(100dvh-7.5rem)] md:w-full ${maxWidth} md:overflow-hidden md:rounded-3xl md:border md:border-[#E0DDE3] md:bg-[#F5F7FB] md:shadow-xs`}
    >
      {/* Top Bar: Back + Header + Optional Cross only */}
      <header className="flex shrink-0 items-center justify-between gap-2.5 border-b border-[#E0DDE3] bg-white px-4 pb-3 pt-header-safe shadow-[0_1px_2px_rgba(31,31,31,0.04)] sm:px-5 md:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
          </button>
          <h1 className="min-w-0 truncate text-[17px] font-bold leading-snug text-[#1F1F1F] sm:text-xl">
            {title}
          </h1>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
          >
            <X className="h-5 w-5" strokeWidth={2.2} />
          </button>
        )}
      </header>

      {/* Scrollable Middle Content Body */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
        {children}
      </div>

      {/* Pinned Bottom Action Footer */}
      <footer className="shrink-0 border-t border-[#E0DDE3] bg-white px-4 pt-3 pb-footer-safe shadow-[0_-4px_16px_rgba(31,31,31,0.04)] sm:px-5 sm:py-3">
        {footer}
      </footer>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  onBack,
  onClose,
  action,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onClose?: () => void;
  action?: React.ReactNode;
}) {
  const backLabel = isBnDocument() ? 'পেছনে যান' : 'Back';
  const closeLabel = isBnDocument() ? 'বন্ধ করুন' : 'Close';
  if (onBack) {
    return (
      <div className="sticky top-0 z-20 -mx-3 mb-4 border-b border-[#E0DDE3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(31,31,31,0.04)] sm:-mx-6 sm:px-6 md:mx-0 md:rounded-2xl md:border md:px-5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
            </button>
            <h1 className="min-w-0 truncate text-lg font-bold text-[#1F1F1F] sm:text-xl">{title}</h1>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={2.2} />
            </button>
          ) : (
            action && <div className="shrink-0">{action}</div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="mb-5 flex items-start justify-between gap-2.5">
      <div className="min-w-0">
        <h1 className="text-xl font-bold text-[#1F1F1F] sm:text-2xl text-balance">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm font-medium text-[#52555A]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  illustration,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  illustration?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8D4DC] bg-white px-6 py-9 text-center">
      {illustration ? (
        <div className="mb-3">{illustration}</div>
      ) : (
        <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F7FB] text-[#52555A]">
          <Inbox className="h-6 w-6" />
        </span>
      )}
      <h3 className="text-base font-bold text-[#1F1F1F]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#52555A]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = 'Try again',
}: {
  title: string;
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50/70 p-5 text-center">
      <span className="mx-auto mb-2 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-700">
        <AlertCircle className="h-5.5 w-5.5" />
      </span>
      <h3 className="text-base font-bold text-red-900">{title}</h3>
      <p className="mt-1 text-sm text-red-800">{description}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3">
          <RefreshCw className="h-4 w-4" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#E0DDE3] bg-white p-8 text-sm font-medium text-[#52555A]">
      <Loader2 className="h-5 w-5 animate-spin text-[#064E7B]" />
      <span>{label}</span>
    </div>
  );
}
