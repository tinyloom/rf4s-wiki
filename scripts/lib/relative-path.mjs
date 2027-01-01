// Validates safe POSIX-style relative paths that are safe to commit publicly.
export function normalizeRelativePath(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('\\') || trimmed.includes('\0')) {
    return null;
  }
  const segments = trimmed.split('/');
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    return null;
  }
  return segments.join('/');
}

export function isLocalPathLike(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^(?:\/|~\/|[a-zA-Z]:[\\/]|\\\\|file:)/i.test(trimmed)) return true;
  if (
    /(^|[\s"'`(=,:])(?:~\/|\/(?:home|Users|private|root|tmp|var|mnt|media|Volumes)\/)/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  if (/(^|[\s"'`(=,:])[a-zA-Z]:[\\/]/.test(trimmed)) return true;
  if (/(^|\s)file:/i.test(trimmed)) return true;
  if (trimmed.includes('\\')) return true;
  return /(^|\/)\.\.(\/|$)/.test(trimmed);
}
