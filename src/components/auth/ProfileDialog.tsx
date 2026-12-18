import React, { useState } from 'react'
import { AlertCircle, CheckCircle2, LogOut, User as UserIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '../../context/AuthContext'
import { useProfileEditor, type EditorResult } from '../../hooks/useProfileEditor'
import { downscaleImage } from '../../utils/imageDownscale'
import { AVATAR_INPUT_MAX_BYTES, AVATAR_OUTPUT_SIZE, AVATAR_TOO_LARGE, DISPLAY_NAME_MAX, validateAvatarType, validateDisplayName } from '../../utils/profileValidation'
import { ModalShell } from '../admin/ModalShell'
import { LazyPhotoCropModal } from '../results/LazyPhotoCropModal'
import { AuthField } from './AuthField'
import { AvatarEditor } from './AvatarEditor'
import { ProfileDetails } from './ProfileDetails'

interface ProfileDialogProps {
  onClose: () => void
  onSignOut: () => void
}

type Notice = { ok: boolean; text: string } | null

const NoticeLine: React.FC<{ notice: Notice }> = ({ notice }) =>
  notice && (
    <p role={notice.ok ? 'status' : 'alert'} className="pl-4 border-l-2 border-brand text-sm text-ink flex items-center gap-2">
      {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 text-ok" aria-hidden="true" /> : <AlertCircle className="w-4 h-4 shrink-0 text-brand-hover" aria-hidden="true" />}
      <span className="min-w-0 wrap-break-word">{notice.text}</span>
    </p>
  )

/** Edit your display name and photo; see your email, account and leaderboard link; sign out. */
export const ProfileDialog: React.FC<ProfileDialogProps> = ({ onClose, onSignOut }) => {
  const { user, profile } = useAuth()
  const editor = useProfileEditor()
  const saved = profile?.displayName ?? ''
  // Never pre-filled from the email: a name that looks saved but isn't would mislead. It's the placeholder instead.
  const [name, setName] = useState(saved)
  const [nameError, setNameError] = useState<string | null>(null)
  const [nameNotice, setNameNotice] = useState<Notice>(null)
  const [photoNotice, setPhotoNotice] = useState<Notice>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [preparing, setPreparing] = useState(false)

  const toNotice = (r: EditorResult, success: string): Notice => (r.ok ? { ok: true, text: success } : { ok: false, text: r.error })

  const handlePick = async (file: File) => {
    const badType = validateAvatarType(file)
    if (badType) return setPhotoNotice({ ok: false, text: badType })
    setPhotoNotice(null)
    let usable: File | null = file
    if (file.size > AVATAR_INPUT_MAX_BYTES) {
      setPreparing(true) // a big phone photo: shrink it here first
      usable = await downscaleImage(file)
      setPreparing(false)
      if (!usable || usable.size > AVATAR_INPUT_MAX_BYTES) return setPhotoNotice({ ok: false, text: AVATAR_TOO_LARGE })
    }
    setCropFile(usable) // crop first; the upload happens when the crop is confirmed
  }

  const handleCropped = async (blob: Blob) => {
    setCropFile(null)
    setPhotoNotice(toNotice(await editor.saveAvatar(blob), 'Photo updated.'))
  }

  // AvatarEditor asks first, in place.
  const handleRemove = async () => setPhotoNotice(toNotice(await editor.clearAvatar(), 'Photo removed.'))

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault()
    const problem = validateDisplayName(name)
    setNameError(problem)
    if (problem) return
    const result = await editor.saveName(name)
    setNameNotice(toNotice(result, 'Name saved.'))
    if (result.ok) setName(name.trim())
  }

  // The cropper is a full-screen dialog of its own, so show it instead of (not on top of) this one.
  // The draft name lives here, so nothing is lost when this dialog comes back.
  if (cropFile) {
    return (
      <LazyPhotoCropModal file={cropFile} title="Crop your photo" saveLabel="Use photo" outputSize={AVATAR_OUTPUT_SIZE} cropShape="round" onCancel={() => setCropFile(null)} onConfirm={handleCropped} />
    )
  }

  const emailName = user?.email?.split('@')[0] ?? ''
  const displayName = saved || user?.email || 'Player'
  const nameBusy = editor.busy === 'name'
  const unchanged = name.trim() === saved

  return (
    <ModalShell title="Your profile" onClose={onClose}>
      <div className="mt-5 space-y-5">
        <div className="space-y-3">
          <AvatarEditor name={displayName} avatarUrl={profile?.avatarUrl} busy={editor.busy === 'avatar' || preparing} onPick={(f) => void handlePick(f)} onRemove={() => void handleRemove()} />
          <NoticeLine notice={photoNotice} />
        </div>

        <form onSubmit={handleSaveName} noValidate className="space-y-3">
          <AuthField
            label="Display name"
            icon={UserIcon}
            value={name}
            placeholder={emailName || 'Your name'}
            maxLength={DISPLAY_NAME_MAX}
            autoComplete="nickname"
            onChange={(e) => {
              setName(e.target.value)
              if (nameError) setNameError(null)
            }}
            error={nameError}
            hint={`${name.trim().length}/${DISPLAY_NAME_MAX}${saved ? '' : ' · Not saved yet'}`}
            readOnly={nameBusy}
          />
          <div className="flex justify-end">
            <Button type="submit" variant="primary" busy={nameBusy} disabled={unchanged}>
              {nameBusy ? 'Saving…' : 'Save name'}
            </Button>
          </div>
          <NoticeLine notice={nameNotice} />
        </form>

        <ProfileDetails />

        <Button block onClick={() => { onSignOut(); onClose() }}>
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Sign out</span>
        </Button>
      </div>
    </ModalShell>
  )
}
