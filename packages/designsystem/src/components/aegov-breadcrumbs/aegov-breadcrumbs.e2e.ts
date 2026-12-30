import { newE2EPage } from '@stencil/core/testing';
import { themeColours } from '../../utils/e2e-theme';

describe('aegov-breadcrumbs e2e', () => {
  it('makes the list a flex container (regression test for issue #17 — CSS selector targeted nav.aegov-breadcrumb, singular, but the rendered class is plural)', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-breadcrumbs>
        <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item>Current</aegov-breadcrumbs-item>
      </aegov-breadcrumbs>
    `);
    const display = await page.evaluate(() => {
      const list = document.querySelector('aegov-breadcrumbs .breadcrumb__list');
      return getComputedStyle(list).display;
    });
    expect(display).toBe('flex');
  });

  it('renders the host with nav landmark', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-breadcrumbs>
        <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item>Current</aegov-breadcrumbs-item>
      </aegov-breadcrumbs>
    `);
    const nav = await page.find('aegov-breadcrumbs nav');
    expect(nav).not.toBeNull();
    expect(nav.getAttribute('aria-label')).toBe('Breadcrumb');
  });

  it('renders breadcrumb items as <li> elements', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-breadcrumbs>
        <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item href="/p">Page</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item>Last</aegov-breadcrumbs-item>
      </aegov-breadcrumbs>
    `);
    const items = await page.findAll('aegov-breadcrumbs [role="listitem"]');
    expect(items.length).toBe(3);
  });

  it('renders separator slashes by default', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-breadcrumbs>
        <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item>Last</aegov-breadcrumbs-item>
      </aegov-breadcrumbs>
    `);
    const sep = await page.find('aegov-breadcrumbs span.breadcrumb__separator');
    expect(sep).not.toBeNull();
    expect(sep.textContent).toBe('/');
  });

  it('uses aeblack-300 for the separator in light mode and aeblack-400 in dark mode', async () => {
    for (const separator of ['slash', 'chevron']) {
      const page = await newE2EPage();
      await page.setContent(`
        <aegov-breadcrumbs separator="${separator}">
          <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
          <aegov-breadcrumbs-item>Last</aegov-breadcrumbs-item>
        </aegov-breadcrumbs>
      `);
      await page.addStyleTag({ content: themeColours() });
      await page.waitForChanges();
      const read = () => page.evaluate(() => {
        const probe = (colour: string) => { const p = document.createElement('div'); p.style.color = colour; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c; };
        return {
          separator: getComputedStyle(document.querySelector('.breadcrumb__separator')).color,
          aeblack300: probe('var(--color-aeblack-300)'),
          aeblack400: probe('var(--color-aeblack-400)'),
        };
      });
      const light = await read();
      expect(light.separator).toBe(light.aeblack300);
      await page.evaluate(() => document.documentElement.classList.add('dark'));
      await page.waitForChanges();
      const dark = await read();
      // aeblack-500 measured 3.1:1 on the dark page surface; aeblack-400 reaches 4.5:1.
      expect(dark.separator).toBe(dark.aeblack400);
    }
  });

  it('renders chevron separator when separator="chevron"', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-breadcrumbs separator="chevron">
        <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item>Last</aegov-breadcrumbs-item>
      </aegov-breadcrumbs>
    `);
    const svg = await page.find('aegov-breadcrumbs svg.breadcrumb__separator');
    expect(svg).not.toBeNull();
  });

  it('marks the last item with aria-current="page"', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-breadcrumbs>
        <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item>Current</aegov-breadcrumbs-item>
      </aegov-breadcrumbs>
    `);
    const current = await page.find('aegov-breadcrumbs span.breadcrumb-current');
    expect(current.getAttribute('aria-current')).toBe('page');
  });

  it('updates children when separator changes at runtime', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-breadcrumbs>
        <aegov-breadcrumbs-item href="/">Home</aegov-breadcrumbs-item>
        <aegov-breadcrumbs-item>Last</aegov-breadcrumbs-item>
      </aegov-breadcrumbs>
    `);
    const host = await page.find('aegov-breadcrumbs');
    host.setProperty('separator', 'chevron');
    await page.waitForChanges();
    const svg = await page.find('aegov-breadcrumbs svg.breadcrumb__separator');
    expect(svg).not.toBeNull();
  });
});
