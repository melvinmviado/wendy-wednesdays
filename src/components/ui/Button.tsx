import type { ButtonHTMLAttributes, Ref } from 'react'
import { Loader2 } from 'lucide-react'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

/** Shape, type and states shared by every button. No colour: pair it with a variant. */
export const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

/** sm (32 px) is only for dense secondary UI; md is the 44 px default target; lg is for the one main action. */
export const buttonSizes: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-3 text-sm',
  md: 'min-h-11 px-4 text-sm',
  lg: 'min-h-12 px-5 text-base',
}

/**
 * primary: solid brand red, hover brand-strong (brand-ink on it 6.09:1).
 * danger: outlined soft red with ink text, so it never reads as "Save"; only for destructive actions.
 */
export const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-brand-ink hover:bg-brand-strong',
  secondary: 'border border-line bg-surface text-ink hover:bg-raised',
  quiet: 'text-ink-soft hover:bg-raised hover:text-ink',
  danger: 'border border-brand-hover bg-brand-soft text-ink hover:border-brand-strong hover:bg-brand-strong hover:text-brand-ink',
}

export interface ButtonClassOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Full width. */
  block?: boolean
  className?: string
}

// Utility groups a caller may override. Tailwind orders its CSS by property, not by class order, so
// two classes of one group on an element (e.g. `px-4` and `px-3`) don't let the later one win.
// buttonClass therefore drops the base class of a group the caller sets, per variant prefix.
const OVERRIDE_GROUPS: Array<[group: string, test: RegExp]> = [
  ['display', /^(hidden|block|inline-block|inline|flex|inline-flex|grid|inline-grid|contents|table)$/],
  ['bg', /^bg-/],
  ['px', /^px?-/],
  ['rounded', /^rounded(-(none|xs|sm|md|lg|xl|2xl|3xl|4xl|full))?$/],
  ['font-weight', /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/],
  ['min-h', /^min-h-/],
  ['text-size', /^text-(xs|sm|base|lg|xl|[2-9]xl)$/],
]

/** "sm:hover:" + "bg" for "sm:hover:bg-raised"; null when the class is in no override group. */
function groupKey(cls: string): string | null {
  const cut = cls.lastIndexOf(':')
  const prefix = cut < 0 ? '' : cls.slice(0, cut + 1)
  const utility = cls.slice(cut + 1).replace(/^!|!$/g, '')
  const hit = OVERRIDE_GROUPS.find(([, test]) => test.test(utility))
  // `p-2` also replaces the base `px-*`
  return hit ? prefix + hit[0] : null
}

/** Joins the base classes and the caller's, the caller's winning within each override group. */
export function mergeButtonClasses(base: string, extra: string): string {
  const own = extra.split(/\s+/).filter(Boolean)
  const taken = new Set(own.map(groupKey).filter((k): k is string => k !== null))
  const kept = base.split(/\s+/).filter((c) => c && !taken.has(groupKey(c) ?? ''))
  return [...kept, ...own].join(' ')
}

/**
 * The class string of a button, for links and other elements that should look like one.
 * `className` overrides display, background, horizontal padding, radius, font weight, min-height
 * and text size; other same-property overrides (e.g. a text or border colour) still need a variant.
 */
export function buttonClass({ variant = 'secondary', size = 'md', block = false, className }: ButtonClassOptions = {}): string {
  const base = [buttonBase, buttonSizes[size], buttonVariants[variant], block ? 'w-full' : ''].filter(Boolean).join(' ')
  return className ? mergeButtonClasses(base, className) : base
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Omit<ButtonClassOptions, 'className'> {
  /** Shows a spinner, sets aria-busy and disables the button while true. */
  busy?: boolean
  ref?: Ref<HTMLButtonElement>
}

/** A button with the shared variants. Defaults to type="button" and the secondary look. */
export function Button({ variant, size, block, busy = false, className, type = 'button', disabled, children, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={buttonClass({ variant, size, block, className })}
      {...rest}
    >
      {busy && <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}
