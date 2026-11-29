// Record the real desktop plugin in a disposable Obsidian vault, never a personal vault.
// Prerequisites: npm run build; Obsidian on macOS; ffmpeg on PATH.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir, homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '..');
const output = join(root, 'docs/assets');
const base = mkdtempSync(join(tmpdir(), 'paper-reader-demo-'));
const vault = join(base, 'Paper Reader demo');
const profile = join(base, 'profile');
const install = join(vault, '.obsidian/plugins/paper-reader');
for (const dir of [output, profile, install]) mkdirSync(dir, { recursive: true });
const asarDir = join(homedir(), 'Library/Application Support/obsidian');
// Match the SDK used by this checkout; do not copy any personal vault or account data.
const asar = join(asarDir, 'obsidian-1.13.7.asar');
if (!existsSync(asar)) throw Error('Obsidian 1.13.7 desktop app package is required for this capture script.');
copyFileSync(asar, join(profile, 'obsidian-1.13.7.asar'));
writeFileSync(join(profile, 'obsidian.json'), JSON.stringify({ vaults: { a10a050000000002: { path: vault, ts: Date.now(), open: true } } }));
writeFileSync(join(vault, '.obsidian/community-plugins.json'), JSON.stringify(['paper-reader']));
writeFileSync(join(vault, '.obsidian/appearance.json'), JSON.stringify({ theme: 'moonstone' }));
for (const file of ['main.js', 'manifest.json', 'styles.css']) copyFileSync(join(root, file), join(install, file));

// Original, clearly labelled demo PDF. No copyrighted or private paper is used.
function demoPdf() {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  const pages = [];
  const escape = text => text.replace(/[()\\]/g, '\\$&');
  const text = (value, x, y, size = 11, font = 'F1') => `BT /${font} ${size} Tf ${x} ${y} Td (${escape(value)}) Tj ET`;
  for (let page = 1; page <= 3; page++) {
    const id = objects.length + 1; pages.push(`${id} 0 R`);
    const lines = [text('PAPER READER DEMO  /  ORIGINAL SYNTHETIC DOCUMENT', 52, 754, 9, 'F2')];
    let y = 704;
    const heading = (value, size = 14) => { lines.push(text(value, 52, y, size, 'F2')); y -= size + 17; };
    const paragraph = value => {
      const words = value.split(' '); let line = '';
      for (const word of words) {
        if ((line + word).length > 87) { lines.push(text(line.trim(), 52, y)); y -= 16; line = ''; }
        line += word + ' ';
      }
      if (line) { lines.push(text(line.trim(), 52, y)); y -= 16; }
      y -= 15;
    };
    if (page === 1) {
      heading('From PDF passages to linked research notes', 20);
      paragraph('An example workflow for reading, annotation, and source verification');
      heading('Abstract');
      paragraph('Literature reviews require readers to connect claims with evidence. This synthetic document demonstrates a simple workflow: read a PDF, mark a useful passage, add a short note, and return to the source when writing. It contains no experimental findings.');
      heading('1. Read with a question');
      paragraph('Start with a specific question. Read the abstract and conclusion before reviewing the methods. Record the claim, the supporting evidence, and any limits on the result. Short notes are easier to review when each note addresses one question.');
      heading('2. Preserve the source');
      paragraph('A useful annotation preserves both the selected passage and its source. Linked notes let readers return to the original page and check the surrounding context. This supports careful comparison across papers and reduces time spent searching for a quotation.');
      heading('3. Explain unfamiliar terms');
      paragraph('An optional AI explanation can help clarify a term or a difficult sentence. Treat the explanation as a reading aid. Check the original passage before using it in a research claim. The example response in this demo is supplied by a local mock service.');
    } else {
      heading(page === 2 ? 'Review notes in context' : 'A small checklist for the next paper', 20);
      heading(page === 2 ? '4. Export and verify' : '6. Keep the workflow simple');
      paragraph('Export annotations to a Markdown note beside the PDF. Each entry contains the quoted passage and a link to its source page. Open the link to verify the original wording, inspect a figure, or compare the methods with another paper.');
      heading('5. Separate evidence from interpretation');
      paragraph('Use one color for key claims and another for open questions. A comment records your interpretation. The PDF passage records the evidence. Revisit both when you prepare a literature review or discuss a result with your research group.');
      paragraph('This is an original demonstration document. It does not describe a real experiment, researcher, or institution. All annotations and AI output shown in the recording are examples.');
    }
    lines.push(text(`Paper Reader demo | ${page} / 3`, 52, 40, 9));
    const stream = lines.join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id + 1} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
  }
  objects[1] = `<< /Type /Pages /Count 3 /Kids [${pages.join(' ')}] >>`;
  let pdf = '%PDF-1.4\n'; const offsets = [];
  objects.forEach((object, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  return Buffer.from(pdf + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}
writeFileSync(join(vault, 'Reading workflow.pdf'), demoPdf());

let aiRequests = 0;
const server = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/chat/completions') { res.writeHead(404); res.end(); return; }
  aiRequests++;
  for await (const _ of req) { /* consume the synthetic request */ }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const answer = '这句话的意思是：标注应保留原文，并记录来源。\n\n回跳链接能帮助你核对上下文。只有摘录文字，会增加后续核对的工作量。';
  for (let i = 0; i < answer.length && !res.destroyed; i += 5) {
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: answer.slice(i, i + 5) } }] })}\n\n`);
    await delay(100);
  }
  res.end('data: [DONE]\n\n');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const portProbe = createServer();
await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve));
const port = Number(process.env.PR_CAPTURE_PORT || portProbe.address().port);
await new Promise(resolve => portProbe.close(resolve));
const host = spawn('/Applications/Obsidian.app/Contents/MacOS/Obsidian', [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`], { stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); break; } catch { await delay(150); }
  }
  if (!browser) throw Error('Could not connect to the disposable Obsidian instance.');
  let page;
  for (let i = 0; i < 100; i++) {
    page = browser.contexts()[0].pages().find(p => p.url().startsWith('app://'));
    if (page) break;
    await delay(150);
  }
  if (!page) throw Error('The disposable Obsidian window did not open.');
  page.setDefaultTimeout(15000);
  await page.waitForFunction(() => window.app?.vault);
  await page.waitForFunction(() => window.app?.plugins?.plugins?.['paper-reader'] || [...document.querySelectorAll('button')].some(b => /信任仓库作者并启用插件|Trust author and enable plugins/.test(b.textContent)));
  const trust = page.getByRole('button', { name: /信任仓库作者并启用插件|Trust author and enable plugins/ });
  if (await trust.count()) await trust.click();
  await page.waitForFunction(() => window.app?.plugins?.plugins?.['paper-reader']);
  assert.equal(await page.evaluate(() => app.vault.adapter.basePath), vault);
  await page.waitForSelector('.notice button');
  await page.locator('.notice button').click();
  await page.waitForFunction(() => app.setting.activeTab?.id === 'paper-reader');
  await page.evaluate(() => app.setting.close());
  await page.evaluate(async () => { await app.plugins.disablePlugin('paper-reader'); await app.plugins.enablePlugin('paper-reader'); });
  assert.equal(await page.locator('.notice').count(), 0, 'Welcome repeats after reload');
  await page.evaluate(() => localStorage.setItem('language', 'en'));
  await page.reload();
  await page.waitForFunction(() => window.app?.plugins?.plugins?.['paper-reader']);
  await page.evaluate(() => new Promise(resolve => app.workspace.onLayoutReady(resolve)));
  await page.evaluate(() => { const win = require('@electron/remote').getCurrentWindow(); win.setSize(1280, 860); win.focus(); });
  await page.waitForFunction(() => innerWidth >= 1270);
  await page.evaluate(async () => {
    app.workspace.leftSplit.collapse(); app.workspace.rightSplit.collapse();
    await app.plugins.plugins['paper-reader'].openPdf(app.vault.getAbstractFileByPath('Reading workflow.pdf'));
  });
  await page.waitForSelector('.pr-page canvas');
  const view = () => page.evaluate(() => {
    const v = app.workspace.getLeavesOfType('paper-reader-view').at(-1).view;
    window.__demoView = v;
  });
  await view();
  await page.evaluate(async () => { await __demoView.setZoomMode('fit-height'); await __demoView.scrollToPage(1); });
  await page.waitForFunction(() => __demoView.mountedPages.has(1));
  const select = async () => {
    const box = await page.evaluate(() => {
      const layer = __demoView.pages.find(p => p.pageNumber === 1).wrapper.querySelector('.textLayer');
      const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
      const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
      const joined = nodes.map(node => node.textContent).join('');
      const passage = 'A useful annotation preserves both the selected passage and its source.';
      const start = joined.indexOf(passage);
      if (start < 0) throw Error('Demo passage not found');
      const point = offset => {
        for (const node of nodes) { if (offset < node.length) return [node, offset]; offset -= node.length; }
        throw Error('Demo selection offset out of range');
      };
      const range = document.createRange(); range.setStart(...point(start)); range.setEnd(...point(start + passage.length));
      const r = range.getBoundingClientRect(); return { x: r.left + 1, y: r.top + r.height / 2, right: r.right - 1,
        hit: document.elementFromPoint(r.left + 1, r.top + r.height / 2)?.className };
    });
    console.log('Select passage:', box);
    await page.mouse.move(box.x, box.y); await page.mouse.down();
    await page.mouse.move(box.right, box.y, { steps: 18 }); await page.mouse.up();
    await page.waitForSelector('.pr-popup');
    assert.match(await page.evaluate(() => __demoView.popup.payloadSnapshot.text), /A useful annotation/);
  };
  // Verify missing configuration in the real host before any mock request.
  await select();
  await page.locator('.pr-popup-explain-btn').click();
  await page.waitForFunction(() => app.setting.activeTab?.id === 'paper-reader');
  assert.equal(aiRequests, 0);
  assert.equal(await page.evaluate(() => __demoView.panel.isOpen), false);
  await page.evaluate(() => app.setting.close());
  await page.locator('.pr-popup-translate-btn').first().click();
  await page.waitForFunction(() => app.setting.activeTab?.id === 'paper-reader');
  assert.equal(aiRequests, 0);
  assert.equal(await page.evaluate(() => __demoView.popup.translating), false);
  await page.evaluate(() => { app.setting.close(); __demoView.clearSelection(); });
  await page.waitForFunction(() => !document.querySelector('.notice'));

  let frames = [], sequence = 0;
  const frame = async (duration = 1) => {
    const file = join(base, `frame-${sequence++}.png`);
    await page.screenshot({ path: file, scale: 'css' }); frames.push({ file, duration });
  };
  const gif = name => {
    const list = join(base, `${name}.txt`);
    writeFileSync(list, frames.map(({ file, duration }) => `file '${file}'\nduration ${duration}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
      '-filter_complex', 'fps=8,scale=1120:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5',
      '-loop', '0', join(output, `${name}.gif`)]);
    frames = [];
  };
  await frame(1.2); await select(); await frame(1.8);
  await page.locator('.pr-popup .pr-color-dot').first().click();
  await page.waitForFunction(() => __demoView.data.annotations.length === 1 && !__demoView.popup.isVisible);
  await page.waitForFunction(() => !document.querySelector('.notice'));
  await frame(2.3); gif('highlight');
  await page.evaluate(() => __demoView.setSidebarMode('annotations'));
  await page.evaluate(({ url }) => Object.assign(__demoView.plugin.settings, { llmBaseUrl: url, llmApiKey: 'demo-not-a-real-key', llmModel: 'local-demo' }), { url: `http://127.0.0.1:${server.address().port}/v1` });
  await frame(1); await select(); await frame(1);
  await page.locator('.pr-popup-explain-btn').click();
  for (let i = 0; i < 15; i++) { await frame(0.2); await delay(100); }
  await page.waitForFunction(() => !__demoView.panel.streaming && !!document.querySelector('.pr-msg-assistant'));
  await frame(1.5);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !__demoView.popup.isVisible);
  await frame(2); gif('ai-explanation');
  await page.screenshot({ path: join(output, 'reader-overview.png'), scale: 'css' });
  await page.evaluate(() => { __demoView.panel.close(); __demoView.clearSelection(); });
  await frame(1.2);
  await page.getByRole('button', { name: 'Export all to annotation notes', exact: true }).click();
  await page.waitForFunction(() => app.vault.getAbstractFileByPath('Reading workflow.notes.md'));
  await page.waitForFunction(() => !document.querySelector('.notice'));
  await frame(1);
  await page.evaluate(async () => {
    const leaf = app.workspace.getLeaf('tab');
    await leaf.openFile(app.vault.getAbstractFileByPath('Reading workflow.notes.md'), { state: { mode: 'preview' } });
  });
  await page.waitForSelector('a[href^="obsidian://paper-reader"]');
  await frame(2.5);
  // Keep URI dispatch in this disposable host rather than the user's default vault.
  // The real Obsidian dispatcher invokes the plugin's registered protocol handler.
  await page.evaluate(() => document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href^="obsidian://paper-reader"]');
    if (!link) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const url = new URL(link.href);
    app.workspace.protocolHandler.dispatch({ action: url.hostname, ...Object.fromEntries(url.searchParams) });
  }, true));
  await page.locator('a[href^="obsidian://paper-reader"]').click();
  await page.waitForFunction(() => app.workspace.activeLeaf.view.getViewType() === 'paper-reader-view');
  await view();
  await page.waitForFunction(() => __demoView.mountedPages.has(1));
  await delay(200); await frame(0.8); await delay(900); await frame(1.5);
  gif('notes-backlink');
  // Restore blank AI configuration before the host saves reading positions on exit.
  await page.evaluate(async () => {
    const plugin = app.plugins.plugins['paper-reader'];
    Object.assign(plugin.settings, { llmBaseUrl: '', llmApiKey: '', llmModel: '' }); await plugin.saveSettings();
  });
  writeFileSync(join(output, 'capture.json'), JSON.stringify({ obsidian: '1.13.7', plugin: JSON.parse(await page.evaluate(() => JSON.stringify(app.plugins.plugins['paper-reader'].manifest))).version,
    source: 'Unreleased working tree', baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    buildSha256: createHash('sha256').update(readFileSync(join(root, 'main.js'))).digest('hex'),
    fixture: 'Original synthetic PDF generated by scripts/capture-readme.mjs', ai: 'Local mock SSE response; no real account or API key', aiRequests,
    checks: ['Welcome opens settings', 'Welcome does not repeat after reload', 'Unconfigured translation and explanation open settings without requests', 'Highlight saved', 'Markdown export and backlink return via real Obsidian dispatcher in isolated host'],
    assets: ['reader-overview.png', 'highlight.gif', 'ai-explanation.gif', 'notes-backlink.gif'] }, null, 2) + '\n');
  console.log(`Captured ${output}; real-host checks passed; mock AI requests: ${aiRequests}`);
} catch (error) {
  const failedPage = browser?.contexts()[0]?.pages().find(p => p.url().startsWith('app://'));
  if (failedPage) {
    await failedPage.screenshot({ path: join(base, 'failure.png'), scale: 'css' });
    console.error('Capture state:', await failedPage.evaluate(() => ({ viewport: [innerWidth, innerHeight],
      selection: getSelection()?.toString(), tool: window.__demoView?.textTool, payload: window.__demoView?.currentPayload?.text,
      popup: window.__demoView?.popup.isVisible })));
  }
  console.error(`Capture evidence: ${base}`);
  throw error;
} finally {
  await browser?.close(); host.kill(); server.close();
  for (let i = 0; i < 30 && host.exitCode === null && host.signalCode === null; i++) await delay(100);
  if (host.exitCode === null && host.signalCode === null) host.kill('SIGKILL');
}
