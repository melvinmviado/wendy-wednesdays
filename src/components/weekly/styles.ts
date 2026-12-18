import { buttonBase, buttonVariants } from '@/components/ui/Button'

// Kept for the weekly-entry screens. New code should import Button / buttonClass from @/components/ui/Button.
export const btnBase = buttonBase
export const btnGhost = `${buttonBase} min-h-11 border border-line bg-surface text-ink-soft hover:bg-raised hover:text-ink px-3 py-2 text-sm`
export const btnPrimary = `${buttonBase} ${buttonVariants.primary} px-5 py-3 text-base`
