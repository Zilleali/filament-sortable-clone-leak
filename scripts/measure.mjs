// Counts live Sortable instances and DOM nodes before and after N table
// re-renders, as shipped and with x-sortable wrapped in Alpine.skipDuringClone.
//   BASE=http://127.0.0.1:8000 N=10 node scripts/measure.mjs
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:8000';
const N = Number(process.env.N || 10);

const FIX = `document.addEventListener('alpine:init', () => {
    const A = window.Alpine;
    const directive = A.directive.bind(A);
    A.directive = (name, callback) => directive(name, name === 'sortable' ? A.skipDuringClone(callback) : callback);
});`;

const browser = await chromium.launch();

async function run(withFix) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    if (withFix) {
        await context.addInitScript(FIX);
    }
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await page.goto(BASE + '/demo-login', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    const measure = async () => {
        for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
        const proto = await cdp.send('Runtime.evaluate', { expression: 'window.Sortable.prototype', objectGroup: 'm' });
        const found = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.result.objectId, objectGroup: 'm' });
        const length = await cdp.send('Runtime.callFunctionOn', { objectId: found.objects.objectId, functionDeclaration: 'function () { return this.length; }', returnByValue: true });
        await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'm' });
        for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
        const dom = await cdp.send('Memory.getDOMCounters');
        return { sortables: length.result.value, nodes: dom.nodes };
    };

    const before = await measure();
    const header = page.locator('thead button').filter({ hasText: 'Name' }).first();
    for (let i = 0; i < N; i++) {
        const response = page.waitForResponse((r) => r.url().includes('livewire') && r.request().method() === 'POST');
        await header.click();
        await response;
        await page.waitForTimeout(500);
    }
    const after = await measure();
    await context.close();

    console.log(`${withFix ? 'with skipDuringClone' : 'as shipped          '}  Sortable instances ${before.sortables} -> ${after.sortables}, DOM nodes ${before.nodes} -> ${after.nodes} (${after.nodes - before.nodes >= 0 ? '+' : ''}${after.nodes - before.nodes})`);
}

await run(false);
await run(true);
await browser.close();
