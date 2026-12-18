import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Button, buttonClass, buttonVariants } from './Button'
import { IconButton } from './IconButton'
import { Field } from './Field'
import { modalBtnDanger, modalBtnPrimary } from '../admin/ModalShell'
import { X } from 'lucide-react'

describe('Button', () => {
  it('danger looks different from primary, and only primary is a solid brand fill', () => {
    expect(buttonVariants.danger).not.toBe(buttonVariants.primary)
    expect(buttonClass({ variant: 'danger' })).not.toBe(buttonClass({ variant: 'primary' }))
    expect(buttonVariants.primary).toContain('bg-brand ')
    expect(buttonVariants.danger).not.toMatch(/(^| )bg-brand( |$)/)
    expect(modalBtnDanger).not.toBe(modalBtnPrimary)
  })

  it('primary hover uses brand-strong, not brand-hover (3.27:1 with brand-ink)', () => {
    expect(buttonVariants.primary).toContain('hover:bg-brand-strong')
    expect(buttonVariants.primary).not.toContain('hover:bg-brand-hover')
  })

  it('md (the default) is a 44 px target', () => {
    expect(buttonClass()).toContain('min-h-11')
    expect(buttonClass({ size: 'sm' })).toContain('min-h-8')
  })

  it('busy shows a spinner, sets aria-busy and disables', () => {
    render(<Button busy>Save</Button>)
    const b = screen.getByRole('button', { name: 'Save' })
    expect(b).toHaveAttribute('aria-busy', 'true')
    expect(b).toBeDisabled()
    expect(b.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(b).toHaveAttribute('type', 'button')
  })
})

describe('IconButton', () => {
  it('is named by its label and is 44 px', () => {
    render(<IconButton label="Close" icon={X} />)
    expect(screen.getByRole('button', { name: 'Close' }).className).toContain('h-11 w-11')
  })
})

describe('Field', () => {
  it('labels the control and links hint and error', () => {
    render(
      <Field label="Name" hint="As shown on the board" error="Enter a name.">
        <input />
      </Field>,
    )
    const input = screen.getByLabelText('Name')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('As shown on the board Enter a name.')
  })
})
