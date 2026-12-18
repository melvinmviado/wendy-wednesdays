import { ExternalLink, Link as LinkIcon, Tv } from 'lucide-react'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { Button, buttonClass } from '@/components/ui/Button'
import { publicBoardHref, tvBoardHref } from './courtLinks'

/**
 * What players and the venue screen see: the public board, its TV view, and a copy-link. Only a
 * published board has anything to show, so a draft gets the same controls disabled, with why.
 */
export function BoardShareLinks({ sessionDate, published }: { sessionDate: string; published: boolean }) {
  const link = buttonClass({ variant: 'secondary' })
  if (!published) {
    return (
      <div role="group" aria-label="Share the board" className="flex flex-wrap items-center gap-2">
        <Button disabled aria-describedby="share-needs-publish">
          <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open public board
        </Button>
        <Button disabled aria-describedby="share-needs-publish">
          <Tv className="h-4 w-4" aria-hidden="true" /> TV view
        </Button>
        <Button disabled aria-describedby="share-needs-publish">
          <LinkIcon className="h-4 w-4" aria-hidden="true" /> Copy link
        </Button>
        <span id="share-needs-publish" className="text-xs text-muted">Publish to share.</span>
      </div>
    )
  }
  return (
    <div role="group" aria-label="Share the board" className="flex flex-wrap items-center gap-2">
      <a href={publicBoardHref(sessionDate)} target="_blank" rel="noopener noreferrer" className={link}>
        <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open public board
      </a>
      <a href={tvBoardHref(sessionDate)} target="_blank" rel="noopener noreferrer" className={link}>
        <Tv className="h-4 w-4" aria-hidden="true" /> TV view
      </a>
      <CopyLinkButton url={`${window.location.origin}${publicBoardHref(sessionDate)}`} label="Copy link" />
    </div>
  )
}
