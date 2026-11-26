// Spike C: does navigator.clipboard.writeText work in an extension page,
// from a user click, WITHOUT the clipboardWrite permission?
// Only included in builds made with WXT_SPIKE=1 (see wxt.config.ts hook).
const SAMPLE = 'Hello WizShare ✨ — “quotes”, 日本語, العربية, emoji 👩🏽‍💻\nline 2 & <tag> #hash %20';
const result = document.getElementById('result')!;
document.getElementById('copy')!.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(SAMPLE);
    result.textContent = 'OK';
  } catch (error) {
    result.textContent = `FAIL: ${(error as Error).name}: ${(error as Error).message}`;
  }
});
(window as unknown as { SPIKE_SAMPLE: string }).SPIKE_SAMPLE = SAMPLE;
