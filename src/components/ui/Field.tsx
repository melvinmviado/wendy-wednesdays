import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'

const control =
  'w-full min-h-11 rounded-lg border border-line-strong bg-ground px-3 text-base text-ink placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-brand-hover'

/** Text inputs. The line-strong border is 3:1 or better on ground, surface and raised; errors turn it red. */
export const inputClass = control
/** Native selects: the same box as inputs. */
export const selectClass = `${control} cursor-pointer`
/** Multi-line text. */
export const textareaClass = `${control} py-2`

interface ControlProps {
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean | 'true' | 'false'
}

export interface FieldProps {
  label: ReactNode
  /** Help shown under the control, linked with aria-describedby. */
  hint?: ReactNode
  /** Shown under the control in red; also sets aria-invalid on it. */
  error?: ReactNode
  /** Exactly one control (input, select, textarea). Field gives it an id unless it has one. */
  children: ReactElement<ControlProps>
  className?: string
}

/** Label, control, hint and error, wired together (id, aria-describedby, aria-invalid). */
export function Field({ label, hint, error, children, className }: FieldProps) {
  const autoId = useId()
  const child = Children.only(children)
  if (!isValidElement<ControlProps>(child)) throw new Error('Field needs a single control element')
  const id = child.props.id ?? autoId
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [child.props['aria-describedby'], hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`flex flex-col gap-1.5${className ? ` ${className}` : ''}`}>
      <label htmlFor={id} className="text-sm font-semibold text-ink-soft">
        {label}
      </label>
      {cloneElement(child, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : child.props['aria-invalid'],
      })}
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-medium text-brand-hover">
          {error}
        </p>
      )}
    </div>
  )
}
