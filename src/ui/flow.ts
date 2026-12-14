// One step at a time: the step, where to tap, and what the words mean.
import { STAGE_META, type Stage } from '../data/guides';
import { termsIn, menuPathOf, menuMockHtml, STAGE_WHY } from '../data/explain';
import { esc } from './util';

const sid = (s: Stage, i: number) => `${s.id}-${i}`;

export function flowHtml(s: Stage, ticked: Set<string>, focusAt: number | undefined, serviceName: string, next?: Stage): string {
  const doneAll = s.steps.every((_, i) => ticked.has(sid(s, i)));
  let j = focusAt ?? s.steps.findIndex((_, i) => !ticked.has(sid(s, i)));
  const dots = `<div class="flow-dots" role="tablist" aria-label="Steps in this level">${s.steps.map((_, i) =>
    `<button class="fdot ${ticked.has(sid(s, i)) ? 'on' : ''} ${i === j ? 'cur' : ''}" data-flow="${s.id}:${i}:go" aria-label="Step ${i + 1}${ticked.has(sid(s, i)) ? ', done' : ''}">${ticked.has(sid(s, i)) ? '✓' : i + 1}</button>`).join('')}</div>`;

  if (j < 0 || (doneAll && focusAt === undefined)) {
    return `<div class="gflow flow-done">
      ${dots}
      <p><b>Nice, that's ${esc(STAGE_META[s.id].title.toLowerCase())} done.</b> ${next ? `Next up: ${esc(STAGE_META[next.id].title)}. ${esc(STAGE_META[next.id].goal)}` : 'That was the last level.'}</p>
      <ol class="flow-recap">${s.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      ${next ? `<button class="btn primary" data-nextlevel="${next.id}">Go to ${esc(STAGE_META[next.id].title)} ›</button>` : ''}
    </div>`;
  }
  j = Math.min(Math.max(j, 0), s.steps.length - 1);
  const text = s.steps[j];
  const on = ticked.has(sid(s, j));
  const path = menuPathOf(text, serviceName);
  const terms = termsIn(text);
  const first = j === 0;
  return `<div class="gflow">
    ${dots}
    <div class="flow-step">
      <div class="flow-n">Step ${j + 1} of ${s.steps.length}</div>
      <p class="flow-text">${esc(text)}</p>
      ${first ? `<p class="flow-why">${esc(STAGE_WHY[s.id])}</p>` : ''}
      ${path ? menuMockHtml(path) : ''}
      ${terms.map((t, k) => `<details class="explain" ${k === 0 ? 'open' : ''}><summary>${esc(t.q)}</summary><p>${esc(t.a)}</p></details>`).join('')}
      ${!first && !terms.length ? `<p class="flow-why">${esc(STAGE_WHY[s.id])}</p>` : ''}
      <div class="flow-act">
        ${on ? `<button class="btn" data-flow="${s.id}:${j}:undo">Not done yet</button>` : `<button class="btn primary" data-flow="${s.id}:${j}:done">Done${j < s.steps.length - 1 ? ', next step ›' : ' ✓'}</button>`}
        ${s.steps.length > 1 ? `<button class="linkbtn" data-flow="${s.id}:${j}:skip">Skip for now</button>` : ''}
      </div>
    </div>
  </div>`;
}

/** A prompt for the person's own AI assistant: no personal details in it. */
export function guidePrompt(serviceName: string, steps: string[], helpUrl?: string): string {
  return `I want to move my ${serviceName} account off my current email address, so that losing that inbox can't lock me out.

Please guide me one step at a time, using ${serviceName}'s official help pages${helpUrl ? ` (start at ${helpUrl})` : ''}. Wait for me to say "done" before the next step, and if a menu looks different on my screen, help me find it.

The plan I'm following:
${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Before I change the email, make sure I have a second way in (a phone number, recovery codes or a passkey). Never ask me for my password or codes. If you're not sure about something, say so and point me to the official page.`;
}

export function askAiHtml(serviceName: string, steps: string[], helpUrl?: string): string {
  return `<details class="card askai"><summary><b>Stuck? Ask your AI assistant</b><span class="small muted">Copy a ready-made prompt that walks you through this guide.</span></summary>
    <pre class="lo-body lo-ai" id="askai-text">${esc(guidePrompt(serviceName, steps, helpUrl))}</pre>
    <button class="btn primary" data-askai>Copy prompt</button>
    <p class="small muted">There's nothing personal in it. Don't paste passwords or codes into any AI chat.</p>
  </details>`;
}
