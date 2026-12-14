import { runAudit } from './audit';

const cancel = { cancelled: false };
self.onmessage = async (e: MessageEvent) => {
  if (e.data?.type === 'cancel') { cancel.cancelled = true; return; }
  if (e.data?.type !== 'start') return;
  cancel.cancelled = false;
  try {
    const result = await runAudit(e.data.files, e.data.opts, (p) => self.postMessage({ type: 'progress', ...p }), cancel);
    self.postMessage({ type: 'done', result });
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err as Error)?.message ?? err) });
  }
};
