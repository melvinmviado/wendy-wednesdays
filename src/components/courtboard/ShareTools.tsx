import { useState } from 'react'
import { ClipboardList, Printer, QrCode as QrIcon, Tv } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import { CopyLinkButton } from '../CopyLinkButton'
import { QrCode } from '../QrCode'

const quiet = buttonClass({ variant: 'secondary', className: 'shrink-0' })

/** Copy link, copy as text (for the group chat), then the gym tools: a QR code, TV mode and print. */
export function ShareTools({ url, text, tvHref }: { url: string; text: string; tvHref: string }) {
  const [qr, setQr] = useState(false)
  return (
    <section aria-labelledby="share-heading" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 print:hidden">
      <h2 id="share-heading" className="text-base font-bold text-ink">Share the courts</h2>
      <div className="flex flex-wrap gap-2">
        <CopyLinkButton url={url} label="Copy link" />
        <CopyLinkButton url={text} label="Copy as text" copiedLabel="Courts copied" icon={ClipboardList} />
      </div>
      <h3 className="text-sm font-semibold text-ink-soft">For the gym</h3>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setQr((v) => !v)} aria-expanded={qr} className={quiet}>
          <QrIcon className="h-4 w-4" aria-hidden="true" /> {qr ? 'Hide QR code' : 'QR code'}
        </button>
        <a href={tvHref} target="_blank" rel="noopener" className={quiet}>
          <Tv className="h-4 w-4" aria-hidden="true" /> TV mode<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <button type="button" onClick={() => window.print()} className={quiet}>
          <Printer className="h-4 w-4" aria-hidden="true" /> Print
        </button>
      </div>
      {qr && (
        <figure className="flex flex-col items-center gap-2 self-start">
          <QrCode text={url} label="QR code: scan to open the courts on your phone" />
          <figcaption className="max-w-48 text-center text-xs text-ink-soft [overflow-wrap:anywhere]">{url}</figcaption>
        </figure>
      )}
    </section>
  )
}
