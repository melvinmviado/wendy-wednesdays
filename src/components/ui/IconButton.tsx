import type { ButtonHTMLAttributes, Ref } from 'react'
import type { LucideIcon } from 'lucide-react'

export type IconButtonTone = 'quiet' | 'secondary' | 'danger'

const tones: Record<IconButtonTone, string> = {
  quiet: 'text-ink-soft hover:bg-raised hover:text-ink',
  secondary: 'border border-line bg-raised text-ink-soft hover:text-ink',
  danger: 'text-brand-hover hover:bg-brand-soft hover:text-ink',
}

/** 44 x 44 px icon-only button classes, for elements that can't use IconButton. */
export const iconButtonClass = (tone: IconButtonTone = 'quiet', className?: string) =>
  `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]}${className ? ` ${className}` : ''}`

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> {
  /** The accessible name (aria-label). Required: the button has no visible text. */
  label: string
  icon: LucideIcon
  tone?: IconButtonTone
  ref?: Ref<HTMLButtonElement>
}

/** An icon-only button with a 44 px target and a required name. */
export function IconButton({ label, icon: Icon, tone = 'quiet', className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button type={type} aria-label={label} className={iconButtonClass(tone, className)} {...rest}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}
