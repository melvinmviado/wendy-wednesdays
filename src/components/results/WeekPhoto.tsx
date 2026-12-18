import { useRef, useState } from 'react'
import { ImageOff, ImagePlus, Trash2 } from 'lucide-react'
import { removeWeekPhoto, uploadWeekPhoto } from '@/data/weeklyResults'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useConfirm } from '@/components/ui/useConfirm'
import { LazyPhotoCropModal } from './LazyPhotoCropModal'

interface WeekPhotoProps {
  weekNumber: number
  photoUrl: string | null
  isAdmin: boolean
  onChanged: () => void
}

const MAX_BYTES = 10 * 1024 * 1024

/**
 * Podium photo for a week. Everyone sees it when there is one; with none, visitors see nothing and
 * admins see a placeholder with "Add photo". Remove asks first: the stored file can't come back.
 */
export function WeekPhoto({ weekNumber, photoUrl, isAdmin, onChanged }: WeekPhotoProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { confirm, dialog } = useConfirm()

  if (!photoUrl && !isAdmin) return null

  const run = async (kind: 'upload' | 'remove', action: () => Promise<unknown>) => {
    setBusy(kind)
    setError(null)
    try {
      await action()
      onChanged()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(null)
    }
  }

  const handleFile = (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_BYTES) return setError('Image must be 10 MB or smaller')
    if (!file.type.startsWith('image/')) return setError('Please choose an image file')
    setError(null)
    setPendingFile(file) // crop first; upload happens on confirm
  }

  const handleCropped = (blob: Blob) => {
    setPendingFile(null)
    void run('upload', () => uploadWeekPhoto(weekNumber, new File([blob], 'podium.jpg', { type: 'image/jpeg' })))
  }

  const remove = async () => {
    const ok = await confirm({
      title: `Remove the Week ${weekNumber} photo?`,
      body: "The photo is deleted from storage and can't be brought back. You can add a new one afterwards.",
      tone: 'danger',
      confirmLabel: 'Remove photo',
    })
    if (ok) void run('remove', () => removeWeekPhoto(weekNumber))
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={`Week ${weekNumber} podium`}
          width={1080}
          height={1080}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="h-auto w-full aspect-square object-cover rounded-xl border border-line bg-surface"
        />
      ) : (
        <EmptyState icon={ImageOff} title="No podium photo yet">
          Only admins see this. Visitors see nothing until a photo is added.
        </EmptyState>
      )}

      {isAdmin && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label={`Upload week ${weekNumber} podium photo`}
            onChange={(e) => {
              handleFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <Button busy={busy === 'upload'} disabled={busy !== null} onClick={() => inputRef.current?.click()}>
            {busy !== 'upload' && <ImagePlus className="w-4 h-4" aria-hidden="true" />}
            {photoUrl ? 'Replace photo' : 'Add photo'}
          </Button>
          {photoUrl && (
            <Button variant="danger" busy={busy === 'remove'} disabled={busy !== null} onClick={() => void remove()}>
              {busy !== 'remove' && <Trash2 className="w-4 h-4" aria-hidden="true" />}
              Remove photo
            </Button>
          )}
        </div>
      )}
      {pendingFile && <LazyPhotoCropModal file={pendingFile} onCancel={() => setPendingFile(null)} onConfirm={handleCropped} />}
      {error && (
        <p role="alert" className="text-sm text-brand-hover">
          {error}
        </p>
      )}
      {dialog}
    </div>
  )
}
