import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ModalShell, modalBtnPrimary, modalBtnQuiet } from '@/components/admin/ModalShell'
import { PAIR_REGISTRATION_TITLE } from '@/content/pairRegistration'
import { PairRegistrationInfo } from './PairRegistrationInfo'

interface PairRegistrationButtonProps {
  className: string
  /** Opens the Fixed Pairing tab ("See the teams"). Without it the dialog only has Close. */
  onOpenPairs?: () => void
}

/**
 * "Register a team": explains the group-chat sign-up in a dialog, since teams don't register on the site.
 * The dialog is portalled to <body>: the RSVP dock's backdrop-blur makes it the containing block for
 * fixed children, which would squeeze a full-screen overlay into the 4rem bar.
 */
export function PairRegistrationButton({ className, onOpenPairs }: PairRegistrationButtonProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        Register a team
      </button>
      {open && createPortal(
        <ModalShell title={PAIR_REGISTRATION_TITLE} onClose={() => setOpen(false)}>
          <div className="mt-3">
            <PairRegistrationInfo />
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={modalBtnQuiet}>
              Got it
            </button>
            {onOpenPairs && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenPairs()
                }}
                className={modalBtnPrimary}
              >
                See the teams
              </button>
            )}
          </div>
        </ModalShell>,
        document.body,
      )}
    </>
  )
}
