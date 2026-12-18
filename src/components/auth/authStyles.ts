import { buttonClass } from '@/components/ui/Button'

// Kept for older call sites. New code should use Field / inputClass and Button from @/components/ui.
/** No border colour here: each caller adds its own (they still use line; Field's inputClass uses line-strong). */
export const authField =
  'w-full min-h-11 rounded-lg bg-ground border text-ink placeholder:text-muted disabled:opacity-50'

export const authBtnBrand = buttonClass({ variant: 'primary', block: true })
export const authBtnQuiet = buttonClass({ variant: 'secondary', block: true })
export const authLink =
  'text-sm font-medium text-brand-hover underline underline-offset-2 hover:text-ink cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
