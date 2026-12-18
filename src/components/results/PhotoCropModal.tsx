import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import Cropper from 'react-easy-crop'
import { Minus, Plus } from 'lucide-react'
import { CropArea, getCroppedBlob } from '../../utils/cropImage'
import { useBackdropClose } from '@/hooks/useBackdropClose'
import { useDialogBehavior } from '@/hooks/useDialogBehavior'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

interface PhotoCropModalProps {
  file: File
  onCancel: () => void
  onConfirm: (blob: Blob) => void
  /** Wording and output, so the same cropper serves podium photos and avatars. Defaults are the podium's. */
  title?: string
  saveLabel?: string
  outputSize?: number
  cropShape?: 'rect' | 'round'
}

// Square (1:1) crop box: drag to reposition, slider to zoom, then export a square JPEG (1080 px by default).
export const PhotoCropModal: React.FC<PhotoCropModalProps> = ({
  file,
  onCancel,
  onConfirm,
  title = 'Crop podium photo',
  saveLabel = 'Save photo',
  outputSize = 1080,
  cropShape = 'rect',
}) => {
  const [src, setSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<CropArea | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // Escape, focus trap, scroll lock and focus return; nothing closes it while the crop is being made.
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const cancel = () => {
    if (!busy) onCancel()
  }
  useDialogBehavior(true, panelRef, cancel)
  // Dragging the photo and letting go outside the panel must not throw the crop away (RP-15).
  const backdrop = useBackdropClose(cancel)

  const onCropComplete = useCallback((_: unknown, pixels: CropArea) => setArea(pixels), [])

  const handleSave = async () => {
    if (!src || !area) return
    setBusy(true)
    setError(null)
    try {
      onConfirm(await getCroppedBlob(src, area, outputSize))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not crop the image')
      setBusy(false)
    }
  }

  const step = (delta: number) => setZoom((z) => Math.min(3, Math.max(1, Number((z + delta).toFixed(2)))))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ground/90" {...backdrop}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4 outline-none"
      >
        <h2 id={titleId} className="text-lg font-bold text-ink">{title}</h2>

        <div className="relative w-full aspect-square overflow-hidden rounded-xl bg-ground touch-none">
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              minZoom={1}
              maxZoom={3}
              aspect={1}
              cropShape={cropShape}
              showGrid
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          )}
        </div>

        <div className="flex items-center gap-3">
          <IconButton label="Zoom out" icon={Minus} tone="secondary" onClick={() => step(-0.1)} />
          <input
            type="range"
            aria-label="Zoom"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 min-w-0 accent-brand h-10 cursor-pointer"
          />
          <IconButton label="Zoom in" icon={Plus} tone="secondary" onClick={() => step(0.1)} />
        </div>
        <p className="text-sm text-muted">Drag to reposition. Use the slider or pinch to zoom.</p>

        {error && (
          <p role="alert" className="text-sm text-brand-hover wrap-break-word">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <Button className="flex-1" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" className="flex-1" onClick={handleSave} disabled={!area} busy={busy}>
            <span>{saveLabel}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
