// Plan B: marks "Continue with ..." sign-in buttons on the page you're viewing.
// Runs only in this tab. No network requests, no storage, no data collected.
(() => {
  const PROVIDERS = 'Google|Apple|Microsoft|Facebook|GitHub|X|Twitter|LinkedIn|Amazon|Discord|Slack';
  const RX = new RegExp(`^\\s*(continue|sign in|log in|login|sign up|register)\\s+(with|using|via)\\s+(${PROVIDERS})\\b`, 'i');
  const MARK = 'data-planb-checked';

  const note = (provider) => {
    const n = document.createElement('span');
    n.className = 'planb-note';
    n.setAttribute('role', 'note');
    n.textContent = `Plan B: this ties the new account to your ${provider} account. If you lose that one, you can lose this too. A password plus a passkey keeps them separate.`;
    return n;
  };

  const scan = (root) => {
    root.querySelectorAll?.(`a:not([${MARK}]), button:not([${MARK}]), [role="button"]:not([${MARK}])`).forEach((el) => {
      el.setAttribute(MARK, '1');
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 80);
      const m = label.match(RX);
      if (!m) return;
      el.classList.add('planb-flag');
      el.insertAdjacentElement('afterend', note(m[3]));
    });
  };

  scan(document);
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; scan(document); }, 400);
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
