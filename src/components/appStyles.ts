import { buttonBase, buttonClass } from '@/components/ui/Button'

// Kept for older call sites. New code should import Button / buttonClass from @/components/ui/Button.
/** Shape only (44 px), no colour. */
export const btn = `${buttonBase} min-h-11 px-4 text-sm shrink-0`
export const btnQuiet = buttonClass({ variant: 'secondary', className: 'shrink-0' })
export const btnBrand = buttonClass({ variant: 'primary', className: 'shrink-0' })
