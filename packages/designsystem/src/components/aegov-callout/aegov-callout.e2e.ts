import { newE2EPage } from '@stencil/core/testing';

describe('aegov-callout (e2e)', () => {
  it('renders with default classes and role', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout><span>Hello</span></aegov-callout>');
    const root = await page.find('aegov-callout [data-aegov-callout]');
    expect(root).not.toBeNull();
    expect(root).toHaveClass('aegov-callout');
    // Politeness derives from variant: default is polite (status).
    expect(root.getAttribute('role')).toBe('status');
  });

  it('applies variant class', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout variant="success"></aegov-callout>');
    const root = await page.find('aegov-callout [data-aegov-callout]');
    expect(root).toHaveClass('callout-success');
  });

  it('renders content slot', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout><p>Body</p></aegov-callout>');
    const el = await page.find('aegov-callout');
    expect(el.textContent).toContain('Body');
  });

  it('does not show dismiss button by default', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout></aegov-callout>');
    const btn = await page.find('aegov-callout button[aria-label="Close callout"]');
    expect(btn).toBeNull();
  });

  it('emits aegovCalloutDismiss when dismiss is clicked', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout is-dismissible="true"></aegov-callout>');
    const el = await page.find('aegov-callout');
    const spy = await el.spyOnEvent('aegovCalloutDismiss');
    const btn = await page.find('aegov-callout button[aria-label="Close callout"]');
    await btn.click();
    await page.waitForChanges();
    expect(spy).toHaveReceivedEventTimes(1);
  });

  // The dismiss button had no focus style, only the browser default ring.
  // Its ring uses the callout's text colour, which meets contrast on every
  // variant and appearance (WCAG 2.4.7, 1.4.11).
  it('dismiss button shows a 2px ring in the callout text colour on keyboard focus, light and dark', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout variant="error" is-dismissible="true">Hi</aegov-callout><aegov-callout variant="info" appearance="solid" is-dismissible="true">Hi</aegov-callout>');
    for (const dark of [false, true]) {
      await page.evaluate((d: boolean) => document.documentElement.classList.toggle('dark', d), dark);
      for (const index of [0, 1]) {
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.$eval('body', (b: HTMLElement) => { b.tabIndex = -1; b.focus(); });
        for (let i = 0; i <= index; i++) await page.keyboard.press('Tab');
        const ring = await page.evaluate((i: number) => {
          const btn = document.querySelectorAll('aegov-callout')[i].querySelector('.callout__dismiss') as HTMLElement;
          btn.getAnimations().forEach(a => a.finish());
          const s = getComputedStyle(btn);
          return { focused: btn.matches(':focus-visible'), ring: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`, same: s.outlineColor === s.color };
        }, index);
        expect(ring).toEqual({ focused: true, ring: 'solid 2px 1px', same: true });
      }
    }
  });

  it('hides callout body after dismiss', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout is-dismissible="true"></aegov-callout>');
    const btn = await page.find('aegov-callout button[aria-label="Close callout"]');
    await btn.click();
    await page.waitForChanges();
    const root = await page.find('aegov-callout [data-aegov-callout]');
    expect(root).toBeNull();
  });

  it('renders actions slot wrapper when actions slotted', async () => {
    const page = await newE2EPage();
    await page.setContent('<aegov-callout><span>Hi</span><button slot="actions">A</button></aegov-callout>');
    const wrap = await page.find('aegov-callout .callout__actions');
    expect(wrap).not.toBeNull();
  });
});
