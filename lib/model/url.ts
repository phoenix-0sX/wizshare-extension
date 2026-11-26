/** Only http(s) URLs can be shared as links or used as attribution. */
export function isShareableUrl(value: string | undefined | null): value is string {
  if (!value) return false;
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}
