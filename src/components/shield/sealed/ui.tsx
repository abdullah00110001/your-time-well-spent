/**
 * SEALED HOURS — shared UI atoms.
 * Everything stays inside the Lantern design language: semantic tokens only
 * (no hardcoded colors), mono digits for every quantity, small uppercase
 * labels. Screens are full-height fixed panels above the Shield page.
 */
import React from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AppItem } from './types';

/** Full-screen portal page with a fixed header, scrollable body and optional footer. */
export function Screen({
  title,
  subtitle,
  onBack,
  children,
  footer,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: React.ReactNode;
  /** Fixed action row pinned above the bottom nav area. */
  footer?: React.ReactNode;
  /** Renders an ✕ instead of the back arrow (for sheets opened from a session). */
  onClose?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-background/95 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-xl">
        {(onBack || onClose) && (
          <button
            type="button"
            onClick={onBack ?? onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted/60"
            aria-label="Back"
          >
            {onClose ? <X className="h-4 w-4 text-muted-foreground" /> : <ArrowLeft className="h-4 w-4 text-muted-foreground" />}
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-foreground">{title}</h1>
          {subtitle && <p className="lantern-label !mb-0 truncate">{subtitle}</p>}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto max-w-lg space-y-3 pb-4">{children}</div>
      </div>
      {footer && (
        <div className="border-t border-border bg-background/95 px-4 pb-[max(env(safe-area-inset-bottom),0.9rem)] pt-3 backdrop-blur-xl">
          <div className="mx-auto max-w-lg">{footer}</div>
        </div>
      )}
    </div>
  );
}

/** Bottom sheet with a dimmed backdrop. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80]">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-lg animate-in slide-in-from-bottom-4 rounded-t-2xl border border-border bg-card p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-lg">
        {title && <h3 className="mb-3 text-sm font-bold text-foreground">{title}</h3>}
        {children}
      </div>
    </div>
  );
}

/** The small rounded-square app icon. Monochrome mode greys it out. */
export function AppDot({ app, mono = false, className }: { app: AppItem; mono?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-bold text-primary-foreground',
        className,
      )}
      style={{ background: app.color, filter: mono ? 'grayscale(1) brightness(1.15)' : undefined }}
      aria-hidden
    >
      {app.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Small uppercase etched label (same family as lantern-label). */
export function MicroLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn('lantern-label !mb-0', className)}>{children}</p>;
}

/** Selectable strength/option card used across Setup. */
export function ChoiceCard({
  selected,
  title,
  body,
  meta,
  onClick,
  disabled,
}: {
  selected: boolean;
  title: string;
  body: string;
  meta?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'lantern-panel shield-tap w-full p-4 text-left disabled:opacity-50',
        selected && 'border-primary/50 bg-primary/10',
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        {meta && <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{meta}</span>}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{body}</p>
    </button>
  );
}

/** Primary action button (lantern amber). */
export function PrimaryButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-50',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Quiet secondary button. */
export function GhostButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full rounded-xl border border-border bg-background py-3 text-sm font-semibold text-foreground transition-transform active:scale-[0.98] disabled:opacity-50',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** A settings-style toggle row. */
export function ToggleRow({
  title,
  note,
  checked,
  onChange,
}: {
  title: string;
  note?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-2.5">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{title}</span>
        {note && <span className="block text-[11px] leading-relaxed text-muted-foreground">{note}</span>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full border border-border bg-muted transition-colors before:block before:h-4 before:w-4 before:translate-x-0.5 before:rounded-full before:bg-muted-foreground before:transition-transform checked:bg-primary checked:before:translate-x-[1.15rem] checked:before:bg-primary-foreground"
      />
    </label>
  );
}
