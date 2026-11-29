// Small acceptance suite in headless Chrome (no dependencies; Node 24+ and Google Chrome).
// Four runs: Standalone and Stanford SSL, each at 1728x1000 desktop and 390x844 mobile. Each run
// loads the default view, then turns on When? and How sure? and checks: no console errors, no
// horizontal overflow, no overlapping chart labels, no NaN/Infinity, and the SSL shell shown only
// in the SSL theme. Screenshots go to tools/out/ for the manual review.
//
// Usage: python3 -m http.server 8770   (in the repo root, in another terminal)
//        node tools/browser-check.mjs http://127.0.0.1:8770/
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { open, sleep } from './cdp.mjs';

const base = process.argv[2] ?? 'http://127.0.0.1:8770/';
const outDir = fileURLToPath(new URL('./out/', import.meta.url));
mkdirSync(outDir, { recursive: true });
const b = await open(9380, outDir);
await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

const CHECK = `(() => {
  const boxes = [...document.querySelectorAll('#chart text')].map((t) => ({ text: t.textContent, r: t.getBoundingClientRect() }))
    .filter((t) => t.r.width > 0 && t.text.trim());
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].r, c = boxes[j].r;
    if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) overlaps.push(boxes[i].text + ' / ' + boxes[j].text);
  }
  return {
    overflow: document.documentElement.scrollWidth - innerWidth,
    overlaps,
    bad: /NaN|Infinity|undefined/.test(document.body.innerText),
    shell: document.querySelector('.inst-header').checkVisibility(),
    when: document.querySelector('#when-card .card-v').textContent,
    sure: document.querySelector('#sure-card .card-v').textContent,
  };
})()`;

let failures = 0;
const ok = (name, pass, detail) => {
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

for (const theme of ['standalone', 'ssl']) {
  for (const [w, h, size] of [[1728, 1000, 'desktop'], [390, 844, 'mobile']]) {
    const tag = `${theme} ${size}`;
    const before = b.errors.length;
    await b.load(`${base}?theme=${theme}&dev=0`, w, h);
    await sleep(1500); // web fonts (SSL) and the post-font redraw
    const start = await b.evaluate(CHECK);
    await b.shot(`${theme}-${size}-default`, size === 'mobile');
    await b.evaluate(`document.getElementById('sure-card').click(); document.getElementById('when-card').click(); true`);
    await sleep(600);
    const on = await b.evaluate(CHECK);
    await b.shot(`${theme}-${size}-when-sure`, size === 'mobile');

    ok(`${tag}: no console errors`, b.errors.length === before, b.errors.slice(before).join(' | '));
    ok(`${tag}: no horizontal overflow`, start.overflow <= 0 && on.overflow <= 0, `${start.overflow}/${on.overflow}px`);
    ok(`${tag}: no chart-label collisions`, !start.overlaps.length && !on.overlaps.length, [...start.overlaps, ...on.overlaps].join('; '));
    ok(`${tag}: no NaN/Infinity/undefined text`, !start.bad && !on.bad);
    ok(`${tag}: SSL shell ${theme === 'ssl' ? 'shown' : 'hidden'}`, on.shell === (theme === 'ssl'));
    ok(`${tag}: When + How sure results`, on.when === 'mid 2038' && on.sure === '68%', `${on.when} · ${on.sure}`);
  }
}
b.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
console.log(`Screenshots: ${outDir}`);
process.exit(failures ? 1 : 0);
