export const DISPLAY_NAME_MAX = 60
export const AVATAR_ACCEPT = 'image/jpeg,image/png,image/webp'
export const AVATAR_INPUT_MAX_BYTES = 5 * 1024 * 1024 // what may go into the cropper (after shrinking a big photo)
export const AVATAR_UPLOAD_MAX_BYTES = 2 * 1024 * 1024 // the avatars bucket's own cap, checked after cropping
// Largest avatar on screen is 80 px; 256 px covers 3x displays at a quarter of 512's bytes.
export const AVATAR_OUTPUT_SIZE = 256

/** Shown next to the photo buttons, before anything is picked. */
export const AVATAR_HINT = 'JPEG, PNG or WebP, up to 5 MB. Bigger phone photos are shrunk on this device first.'
export const AVATAR_TOO_LARGE = "That photo is over 5 MB and couldn't be shrunk here. Try a screenshot of it or a smaller copy."

const ALLOWED_TYPES = AVATAR_ACCEPT.split(',')

/** A message for the first problem with the name (matches the database check: 1-60 characters), or null. */
export function validateDisplayName(value: string): string | null {
  const name = value.trim()
  if (!name) return 'Enter a display name.'
  if (name.length > DISPLAY_NAME_MAX) return `Keep it to ${DISPLAY_NAME_MAX} characters or fewer.`
  return null
}

/** The picked file's type. Size is handled by preparing it (shrink if needed), then avatarFileTooLarge. */
export function validateAvatarType(file: { type: string }): string | null {
  return ALLOWED_TYPES.includes(file.type) ? null : 'Choose a JPEG, PNG or WebP image.'
}

/** Checks the file the user picked, before it is cropped. */
export function validateAvatarFile(file: { type: string; size: number }): string | null {
  return validateAvatarType(file) ?? (file.size > AVATAR_INPUT_MAX_BYTES ? AVATAR_TOO_LARGE : null)
}

/** Checks the cropped result against the bucket's limit. */
export function validateAvatarBlob(blob: { size: number }): string | null {
  return blob.size > AVATAR_UPLOAD_MAX_BYTES ? 'That photo is too large after cropping. Try a different one.' : null
}
