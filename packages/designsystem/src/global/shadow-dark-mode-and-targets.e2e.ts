import { newE2EPage } from '@stencil/core/testing';
import { themeColours } from '../utils/e2e-theme';

/**
 * Regression tests for four fixes:
 *  1. Dark mode reaches into shadow DOM through the --aegov-* colour-token custom
 *     properties set on .dark in global.css (dark: variants and
 *     :host-context(.dark) don't work there in every browser). Button, the
 *     form fields and blockquote use light and dark pairs of the same kind.
 *  2. Checkbox and radio rows are at least 24 px tall (WCAG 2.2 SC 2.5.8).
 *  3. An unpinned drawer never grows wider than the screen.
 *  4. The callout's dismiss icon is the Phosphor "x" on a 256 grid.
 */

/** Buttons and fields animate colour changes (200 ms); the theme arrives after the components, so measure the end state. */
const NO_TRANSITIONS = `(() => { for (const host of document.querySelectorAll('*')) { if (!host.shadowRoot) continue; const style = document.createElement('style'); style.textContent = '* { transition: none !important; }'; host.shadowRoot.appendChild(style); } const style = document.createElement('style'); style.textContent = '* { transition: none !important; }'; document.head.appendChild(style); })()`;

/** Resolves a CSS colour to the browser's computed form, for comparison. */
const COMPUTE = `(colour) => { const p = document.createElement('div'); p.style.color = colour; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c; }`;

describe('dark mode inside shadow DOM', () => {
  async function colours(isDark: boolean) {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-checkbox label="Checkbox" hint="Hint"></aegov-checkbox>
      <aegov-radio label="Radio" hint="Hint"></aegov-radio>
      <aegov-toggle label="Toggle" hint="Hint"></aegov-toggle>
      <aegov-modal is-open="true"><p>Modal</p></aegov-modal>
    `);
    await page.addStyleTag({ content: themeColours() });
    if (isDark) await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    return page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const pick = (host, sel, prop) => getComputedStyle(document.querySelector(host).shadowRoot.querySelector(sel))[prop];
      return {
        checkboxLabel: pick('aegov-checkbox', '.checkbox__label-text', 'color'),
        checkboxHint: pick('aegov-checkbox', '.checkbox__hint', 'color'),
        radioLabel: pick('aegov-radio', '.radio__label-text', 'color'),
        toggleLabel: pick('aegov-toggle', '.toggle__label-text', 'color'),
        modalSurface: pick('aegov-modal', '.aegov-modal-content', 'backgroundColor'),
        lightText: compute('oklch(0.2936 0.0112 271.01)'),  // aeblack-800
        darkText: compute('oklch(0.991 0 0)'),               // whitely-100
        darkMuted: compute('oklch(0.7081 0.008 260.73)'),    // aeblack-300
        lightSurface: compute('oklch(1 0 0)'),               // whitely-50
        darkSurface: compute('oklch(0.226 0.0083 264.39)'),  // aeblack-900
      };
    })()`) as Promise<Record<string, string>>;
  }

  it('uses the light colours without .dark', async () => {
    const c = await colours(false);
    expect(c.checkboxLabel).toBe(c.lightText);
    expect(c.radioLabel).toBe(c.lightText);
    expect(c.toggleLabel).toBe(c.lightText);
    expect(c.modalSurface).toBe(c.lightSurface);
  });

  it('switches label, hint and panel colours with .dark on an ancestor', async () => {
    const c = await colours(true);
    expect(c.checkboxLabel).toBe(c.darkText);
    expect(c.checkboxHint).toBe(c.darkMuted);
    expect(c.radioLabel).toBe(c.darkText);
    expect(c.toggleLabel).toBe(c.darkText);
    expect(c.modalSurface).toBe(c.darkSurface);
  });

  it('gives the range tooltip body and arrow the same colour in dark mode', async () => {
    const page = await newE2EPage();
    await page.setContent(`<aegov-range value="40" display="tooltip"></aegov-range>`);
    await page.addStyleTag({ content: themeColours() });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    const { body, arrow } = await page.evaluate(() => {
      const tip = document.querySelector('aegov-range')!.shadowRoot!.querySelector('.range__tooltip') as HTMLElement;
      return { body: getComputedStyle(tip).backgroundColor, arrow: getComputedStyle(tip, '::after').borderTopColor };
    });
    expect(arrow).toBe(body);
  });

  it('switches with .dark on any ancestor, not only <html>', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <section class="dark"><aegov-checkbox id="inside" label="Inside"></aegov-checkbox></section>
      <aegov-checkbox id="outside" label="Outside"></aegov-checkbox>
    `);
    await page.addStyleTag({ content: themeColours() });
    await page.waitForChanges();
    const c = await page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const label = id => getComputedStyle(document.getElementById(id).shadowRoot.querySelector('.checkbox__label-text')).color;
      return { inside: label('inside'), outside: label('outside'),
               darkText: compute('oklch(0.991 0 0)'), lightText: compute('oklch(0.2936 0.0112 271.01)') };
    })()`) as Record<string, string>;
    expect(c.inside).toBe(c.darkText);
    expect(c.outside).toBe(c.lightText);
  });

  it('lets a project override a token', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>.dark { --aegov-surface: rgb(0, 0, 0); }</style>
      <aegov-modal is-open="true"><p>Modal</p></aegov-modal>
    `);
    await page.addStyleTag({ content: themeColours() });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    const surface = await page.evaluate(() =>
      getComputedStyle(document.querySelector('aegov-modal')!.shadowRoot!.querySelector('.aegov-modal-content') as HTMLElement).backgroundColor);
    expect(surface).toBe('rgb(0, 0, 0)');
  });
});

/**
 * Button and the form components: every colour that had a "dark:" partner is
 * now one light and dark pair, var(--aegov-<light>-dark-<dark>, <light colour>)
 * (see component-mode-pairs.css). Light mode is the fallback inside the
 * component; .dark in global.css sets the dark value.
 */
describe('dark mode in button, form fields and blockquote', () => {
  const MARKUP = `
    <aegov-button id="solid">Solid</aegov-button>
    <aegov-button id="outline" appearance="outline">Outline</aegov-button>
    <aegov-button id="soft" appearance="soft">Soft</aegov-button>
    <aegov-button id="danger" variant="danger">Danger</aegov-button>
    <aegov-button id="neutral" variant="neutral-min">Neutral</aegov-button>
    <aegov-link id="link" href="#" variant="primary" appearance="outline">Link</aegov-link>
    <aegov-input id="input" label="Input" hint="Hint" placeholder="Placeholder"></aegov-input>
    <aegov-textarea id="textarea" hint="Hint"></aegov-textarea>
    <aegov-select id="select" hint="Hint"><aegov-select-option value="a">A</aegov-select-option></aegov-select>
    <aegov-datepicker id="datepicker"></aegov-datepicker>
    <aegov-otp id="otp" length="4"></aegov-otp>
    <aegov-fileupload id="fileupload" label="Upload"></aegov-fileupload>
    <aegov-range id="range" label="Range" value="40"></aegov-range>
    <aegov-radio-group id="group" label="Group"><aegov-radio label="One" value="1"></aegov-radio></aegov-radio-group>
    <aegov-blockquote id="quote"><p>Quote</p></aegov-blockquote>
    <aegov-blockquote id="quote-coloured" appearance="colored"><p>Quote</p></aegov-blockquote>
    <aegov-checkbox id="checkbox" label="Checkbox" is-required="true"></aegov-checkbox>
    <aegov-toggle id="toggle" label="Toggle"></aegov-toggle>
  `;

  /** [host id, selector inside it, CSS property, light theme colour, dark theme colour] */
  const CHECKS: [string, string, string, string, string][] = [
    ['solid', 'button', 'backgroundColor', 'primary-600', 'primary-600'],
    ['solid', 'button', 'color', 'primary-50', 'primary-50'],
    ['outline', 'button', 'color', 'primary-600', 'primary-400'],
    ['outline', 'button', 'borderTopColor', 'primary-600', 'primary-400'],
    ['soft', 'button', 'color', 'primary-700', 'primary-200'],
    ['danger', 'button', 'backgroundColor', 'aered-600', 'aered-600'],
    ['neutral', 'button', 'backgroundColor', 'whitely-50', 'aeblack-800'],
    ['neutral', 'button', 'color', 'aeblack-600', 'aeblack-200'],
    ['link', 'a', 'color', 'primary-600', 'primary-400'],
    ['input', '.aegov-input', 'backgroundColor', 'whitely-50', 'aeblack-800'],
    ['input', '.aegov-input', 'color', 'primary-900', 'whitely-100'],
    ['input', '.aegov-input', 'borderTopColor', 'primary-600', 'primary-400'],
    ['input', '.aegov-input__hint', 'color', 'aeblack-600', 'aeblack-300'],
    ['textarea', '.aegov-textarea', 'backgroundColor', 'whitely-50', 'aeblack-800'],
    ['textarea', '.aegov-textarea__hint', 'color', 'aeblack-600', 'aeblack-300'],
    ['select', '.aegov-select', 'backgroundColor', 'whitely-50', 'aeblack-800'],
    ['select', '.aegov-select', 'color', 'primary-900', 'whitely-100'],
    ['datepicker', '.datepicker__input-wrapper', 'backgroundColor', 'whitely-50', 'aeblack-800'],
    ['otp', '.otp__cell', 'backgroundColor', 'white', 'aeblack-800'],
    ['otp', '.otp__cell', 'color', 'primary-900', 'whitely-100'],
    ['fileupload', '.fileupload__input-wrapper', 'backgroundColor', 'whitely-50', 'aeblack-800'],
    ['fileupload', '.fileupload__label', 'color', 'aeblack-800', 'whitely-100'],
    ['range', '.range__label-text', 'color', 'aeblack-800', 'whitely-100'],
    ['group', '.radio-group__legend', 'color', 'aeblack-600', 'aeblack-200'],
    ['quote', 'blockquote', 'color', 'aeblack-800', 'whitely-100'],
    ['quote-coloured', 'blockquote', 'color', 'primary-700', 'primary-300'],
    ['checkbox', '.checkbox__required', 'color', 'aered-600', 'aered-400'],
    ['toggle', '.toggle__track', 'backgroundColor', 'aeblack-100', 'aeblack-700'],
  ];

  /** Opens the page and returns, for every check, the colour found and the light and dark theme colours. */
  async function measure(setup: { dark?: boolean; extraCss?: string; wrap?: (markup: string) => string } = {}) {
    const page = await newE2EPage();
    await page.setContent(setup.wrap ? setup.wrap(MARKUP) : MARKUP);
    await page.evaluate(NO_TRANSITIONS);
    await page.addStyleTag({ content: themeColours() + ' :root { --color-white: #fff; } ' + (setup.extraCss ?? '') });
    if (setup.dark) await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    return page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const theme = name => compute('var(--color-' + name + ')');
      return ${JSON.stringify(CHECKS)}.map(([id, selector, property, light, dark]) => {
        const host = document.getElementById(id);
        const el = (host.shadowRoot || host).querySelector(selector);
        return { what: id + ' ' + selector + ' ' + property, found: el ? getComputedStyle(el)[property] : 'element not found', light: theme(light), dark: theme(dark) };
      });
    })()`) as Promise<{ what: string; found: string; light: string; dark: string }[]>;
  }

  it('keeps every light colour without .dark', async () => {
    for (const c of await measure()) expect(`${c.what}: ${c.found}`).toBe(`${c.what}: ${c.light}`);
  });

  it('switches to the dark colours with .dark on <html>', async () => {
    for (const c of await measure({ dark: true })) expect(`${c.what}: ${c.found}`).toBe(`${c.what}: ${c.dark}`);
  });

  it('switches with .dark on any ancestor, not only <html>', async () => {
    for (const c of await measure({ wrap: (markup) => `<section class="dark">${markup}</section>` })) {
      expect(`${c.what}: ${c.found}`).toBe(`${c.what}: ${c.dark}`);
    }
  });

  it('keeps a project\'s own primary scale in both modes', async () => {
    const own = ':root { --color-primary-400: rgb(1, 2, 3); --color-primary-600: rgb(4, 5, 6); }';
    const pick = (rows: { what: string; found: string }[], what: string) => rows.find((r) => r.what === what)!.found;
    const lightRows = await measure({ extraCss: own });
    expect(pick(lightRows, 'solid button backgroundColor')).toBe('rgb(4, 5, 6)');
    expect(pick(lightRows, 'outline button color')).toBe('rgb(4, 5, 6)');
    expect(pick(lightRows, 'input .aegov-input borderTopColor')).toBe('rgb(4, 5, 6)');
    const darkRows = await measure({ dark: true, extraCss: own });
    expect(pick(darkRows, 'solid button backgroundColor')).toBe('rgb(4, 5, 6)');
    expect(pick(darkRows, 'outline button color')).toBe('rgb(1, 2, 3)');
    expect(pick(darkRows, 'input .aegov-input borderTopColor')).toBe('rgb(1, 2, 3)');
  });

  // The dark values are var()s declared in global.css. Declared on .dark alone they
  // would be worked out up there and miss a brand colour that is set lower down.
  it('keeps brand colours set on a section, or on one component, in dark mode', async () => {
    const pick = (rows: { what: string; found: string }[], what: string) => rows.find((r) => r.what === what)!.found;
    const section = await measure({
      dark: true,
      wrap: (markup) => `<section class="brand">${markup}</section>`,
      extraCss: '.brand { --color-primary-400: rgb(1, 2, 3); --color-primary-600: rgb(4, 5, 6); }',
    });
    expect(pick(section, 'solid button backgroundColor')).toBe('rgb(4, 5, 6)');
    expect(pick(section, 'outline button color')).toBe('rgb(1, 2, 3)');
    expect(pick(section, 'link a color')).toBe('rgb(1, 2, 3)');
    expect(pick(section, 'input .aegov-input borderTopColor')).toBe('rgb(1, 2, 3)');
    const one = await measure({ dark: true, extraCss: '#outline, #input { --color-primary-400: rgb(7, 8, 9); }' });
    expect(pick(one, 'outline button color')).toBe('rgb(7, 8, 9)');
    expect(pick(one, 'input .aegov-input borderTopColor')).toBe('rgb(7, 8, 9)');
    expect(pick(one, 'link a color')).toBe(one.find((r) => r.what === 'link a color')!.dark);
  });

  it('gives solid primary and danger buttons at least 4.5:1 in dark mode', async () => {
    const page = await newE2EPage();
    await page.setContent(`<aegov-button id="solid">Solid</aegov-button><aegov-button id="danger" variant="danger">Danger</aegov-button>`);
    await page.evaluate(NO_TRANSITIONS);
    await page.addStyleTag({ content: themeColours() });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    const ratios = await page.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const luminance = (colour: string) => {
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1, 1); ctx.fillStyle = colour; ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return ['solid', 'danger'].map((id) => {
        const s = getComputedStyle(document.getElementById(id)!.shadowRoot!.querySelector('button')!);
        const [a, b] = [luminance(s.color), luminance(s.backgroundColor)];
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
    });
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  /** The three small dark mode fixes: group divider, drop area button, button-style link on keyboard focus. */
  async function details(isDark: boolean) {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-link id="link" href="#x" variant="primary" appearance="solid">Link</aegov-link>
      <aegov-button-group><aegov-button appearance="soft">One</aegov-button><aegov-button id="second" appearance="soft">Two</aegov-button></aegov-button-group>
      <aegov-fileupload id="drop" appearance="dropzone"></aegov-fileupload>`);
    await page.evaluate(NO_TRANSITIONS);
    await page.addStyleTag({ content: themeColours() + ' :root { --color-white: #fff; } a { transition: none !important; }' });
    if (isDark) await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    await page.keyboard.press('Tab');
    await page.waitForChanges();
    return page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const theme = name => compute('var(--color-' + name + ')');
      const link = document.querySelector('#link a');
      const drop = document.querySelector('#drop').shadowRoot.querySelector('aegov-button').shadowRoot.querySelector('button');
      return {
        linkHasFocus: link.matches(':focus-visible'),
        linkText: getComputedStyle(link).color,
        linkFill: getComputedStyle(link).backgroundColor,
        divider: getComputedStyle(document.querySelector('#second').shadowRoot.querySelector('button')).borderInlineStartColor,
        dropText: getComputedStyle(drop).color,
        dropBorder: getComputedStyle(drop).borderTopColor,
        t: Object.fromEntries(['primary-support-950', 'primary-support-400', 'primary-100', 'primary-800', 'primary-600', 'primary-300'].map(n => [n, theme(n)])),
      };
    })()`) as Promise<Record<string, any>>;
  }

  it('keeps the group divider, drop area button and focused button link as they are in light mode', async () => {
    const c = await details(false);
    expect(c.linkHasFocus).toBe(true);
    expect(c.linkText).toBe(c.t['primary-support-950']);
    expect(c.divider).toBe(c.t['primary-100']);
    expect(c.dropText).toBe(c.t['primary-600']);
    expect(c.dropBorder).toBe(c.t['primary-600']);
  });

  it('gives the group divider, drop area button and focused button link their dark colours', async () => {
    const c = await details(true);
    expect(c.linkHasFocus).toBe(true);
    expect(c.linkFill).toBe(c.t['primary-support-400']);
    expect(c.linkText).toBe(c.t['primary-support-950']);
    expect(c.divider).toBe(c.t['primary-800']);
    expect(c.dropText).toBe(c.t['primary-300']);
    expect(c.dropBorder).toBe(c.t['primary-300']);
  });

  // The calendar is moved to <body>, so its dark rules are plain ".dark ..." rules.
  // They must be at least as specific as the light ones or the light rule wins.
  it('gives calendar days their dark colours, also on hover', async () => {
    const page = await newE2EPage();
    await page.setContent(`<aegov-datepicker value="2026-12-21"></aegov-datepicker>`);
    await page.addStyleTag({ content: themeColours() + ' :root { --color-white: #fff; } .datepicker__day { transition: none !important; }' });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    await page.evaluate(() => (document.querySelector('aegov-datepicker') as any).open());
    await page.waitForSelector('.aegov-datepicker-portal .datepicker__day');
    const plain = '.aegov-datepicker-portal .datepicker__day:not(.datepicker__day--outside):not(.datepicker__day--selected):not(.datepicker__day--today):not(.datepicker__day--disabled)';
    // Let the calendar settle (it moves focus when it opens), then mark one day and hover it.
    await page.waitForChanges();
    await page.evaluate((sel) => document.querySelector(sel)!.setAttribute('data-probe', ''), plain);
    await page.hover('[data-probe]');
    await page.waitForFunction(() => document.querySelector('[data-probe]')?.matches(':hover'));
    const c = await page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const style = sel => getComputedStyle(document.querySelector(sel));
      return {
        hoverFill: style('[data-probe]').backgroundColor,
        hoverText: style('[data-probe]').color,
        selectedFill: style('.aegov-datepicker-portal .datepicker__day--selected').backgroundColor,
        outsideText: style('.aegov-datepicker-portal .datepicker__day--outside').color,
        t: Object.fromEntries(['primary-900', 'whitely-100', 'primary-600', 'aeblack-300'].map(n => [n, compute('var(--color-' + n + ')')])),
      };
    })()`) as Record<string, any>;
    expect(c.hoverFill).toBe(c.t['primary-900']);
    expect(c.hoverText).toBe(c.t['whitely-100']);
    expect(c.selectedFill).toBe(c.t['primary-600']);
    expect(c.outsideText).toBe(c.t['aeblack-300']);
  });

  // Today has coloured text. On hover it must stay readable on the hover fill.
  async function todayOnHover(isDark: boolean) {
    const page = await newE2EPage();
    await page.setContent(`<aegov-datepicker></aegov-datepicker>`);
    await page.addStyleTag({ content: themeColours() + ' :root { --color-white: #fff; } .datepicker__day { transition: none !important; }' });
    if (isDark) await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    await page.evaluate(() => (document.querySelector('aegov-datepicker') as any).open());
    await page.waitForSelector('.aegov-datepicker-portal .datepicker__day--today');
    await page.waitForChanges();
    await page.hover('.aegov-datepicker-portal .datepicker__day--today');
    await page.waitForFunction(() => document.querySelector('.aegov-datepicker-portal .datepicker__day--today')?.matches(':hover'));
    return page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const today = getComputedStyle(document.querySelector('.aegov-datepicker-portal .datepicker__day--today'));
      return { text: today.color, fill: today.backgroundColor, t: Object.fromEntries(['primary-700', 'primary-100', 'primary-300', 'primary-900'].map(n => [n, compute('var(--color-' + n + ')')])) };
    })()`) as Promise<Record<string, any>>;
  }

  it('keeps today readable on hover in the calendar', async () => {
    const light = await todayOnHover(false);
    expect(light.fill).toBe(light.t['primary-100']);
    expect(light.text).toBe(light.t['primary-700']);
    const dark = await todayOnHover(true);
    expect(dark.fill).toBe(dark.t['primary-900']);
    expect(dark.text).toBe(dark.t['primary-300']);
  });

  // Text that had a dark: rule it could never use inside the shadow root, and
  // a link inside a solid toast (a solid toast swaps light and dark).
  async function groupTextAndToastLink(isDark: boolean) {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-checkbox-group id="group" label="Legend" hint="Hint"><aegov-checkbox value="a">A</aegov-checkbox></aegov-checkbox-group>
      <aegov-checkbox id="box" is-invalid="true" error-message="Error">B</aegov-checkbox>
      <aegov-radio id="radio" is-invalid="true" error-message="Error">C</aegov-radio>
      <aegov-toggle id="toggle" is-invalid="true" error-message="Error">D</aegov-toggle>`);
    await page.evaluate(NO_TRANSITIONS);
    await page.addStyleTag({ content: themeColours() + ' :root { --color-white: #fff; } a { transition: none !important; }' });
    if (isDark) await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.evaluate(() => (window as any).aegovToast.show({ message: 'Saved. <a id="toast-link" href="#x">Open</a>', appearance: 'solid', duration: 0 }));
    await page.waitForSelector('.toast--solid #toast-link');
    await page.waitForChanges();
    return page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const inside = (id, sel) => getComputedStyle(document.querySelector(id).shadowRoot.querySelector(sel)).color;
      return {
        legend: inside('#group', '.checkbox-group__legend'),
        hint: inside('#group', '.aegov-checkbox-group__hint'),
        boxError: inside('#box', '.aegov-checkbox__error'),
        radioError: inside('#radio', '.aegov-radio__error'),
        toggleError: inside('#toggle', '.aegov-toggle__error'),
        toastLink: getComputedStyle(document.querySelector('#toast-link')).color,
        t: Object.fromEntries(['aeblack-600', 'aeblack-200', 'aeblack-300', 'aered-600', 'aered-400', 'primary-400', 'primary-700'].map(n => [n, compute('var(--color-' + n + ')')])),
      };
    })()`) as Promise<Record<string, any>>;
  }

  it('keeps group legend, hint and error text as they are in light mode', async () => {
    const c = await groupTextAndToastLink(false);
    expect(c.legend).toBe(c.t['aeblack-600']);
    expect(c.hint).toBe(c.t['aeblack-600']);
    for (const error of [c.boxError, c.radioError, c.toggleError]) expect(error).toBe(c.t['aered-600']);
    expect(c.toastLink).toBe(c.t['primary-400']);
  });

  it('gives group legend, hint and error text their dark colours', async () => {
    const c = await groupTextAndToastLink(true);
    expect(c.legend).toBe(c.t['aeblack-200']);
    expect(c.hint).toBe(c.t['aeblack-300']);
    for (const error of [c.boxError, c.radioError, c.toggleError]) expect(error).toBe(c.t['aered-400']);
    expect(c.toastLink).toBe(c.t['primary-700']);
  });

  // Cards, pills and the neutral-max box had dark: rules they could never use:
  // a card stayed white under light text, and the neutral-max box was 1.39:1.
  async function cardsPillsAndNeutral(isDark: boolean) {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-checkbox-group appearance="cards"><aegov-checkbox id="card" value="a" label="Card"></aegov-checkbox></aegov-checkbox-group>
      <aegov-radio-group appearance="pills" name="p"><aegov-radio id="pill" value="a" label="Pill"></aegov-radio></aegov-radio-group>
      <aegov-checkbox id="neutral" variant="neutral-max" is-checked="true" label="Neutral"></aegov-checkbox>
      <aegov-toggle id="toggle" variant="neutral-max" is-checked="true" label="Toggle"></aegov-toggle>
      <p><a id="plain" href="#x">Plain link</a></p>`);
    await page.evaluate(NO_TRANSITIONS);
    await page.addStyleTag({ content: themeColours() + ' :root { --color-white: #fff; } a { transition: none !important; }' });
    if (isDark) await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    await page.hover('#plain');
    await page.waitForFunction(() => document.querySelector('#plain')?.matches(':hover'));
    return page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const inside = (id, sel) => getComputedStyle(document.querySelector(id).shadowRoot.querySelector(sel));
      return {
        cardFill: inside('#card', '.checkbox__wrapper').backgroundColor,
        pillFill: inside('#pill', '.radio__wrapper').backgroundColor,
        pillText: inside('#pill', '.radio__label-text').color,
        boxBorder: inside('#neutral', 'input').borderTopColor,
        boxFill: inside('#neutral', 'input').backgroundColor,
        track: inside('#toggle', '.toggle__track').backgroundColor,
        linkHover: getComputedStyle(document.querySelector('#plain')).color,
        t: Object.fromEntries(['white', 'whitely-50', 'aeblack-900', 'aeblack-800', 'aeblack-500', 'primary-600', 'primary-300', 'primary-700'].map(n => [n, compute('var(--color-' + n + ')')])),
      };
    })()`) as Promise<Record<string, any>>;
  }

  it('keeps cards, pills and the neutral-max box as they are in light mode', async () => {
    const c = await cardsPillsAndNeutral(false);
    expect(c.cardFill).toBe(c.t['white']);
    expect(c.pillFill).toBe(c.t['whitely-50']);
    expect(c.pillText).toBe(c.t['primary-600']);
    for (const colour of [c.boxBorder, c.boxFill, c.track]) expect(colour).toBe(c.t['aeblack-800']);
    // A hovered plain link: primary-500 was 3.48:1 on white.
    expect(c.linkHover).toBe(c.t['primary-700']);
  });

  it('gives cards, pills and the neutral-max box their dark colours', async () => {
    const c = await cardsPillsAndNeutral(true);
    expect(c.cardFill).toBe(c.t['aeblack-900']);
    expect(c.pillFill).toBe(c.t['aeblack-800']);
    expect(c.pillText).toBe(c.t['primary-300']);
    for (const colour of [c.boxBorder, c.boxFill, c.track]) expect(colour).toBe(c.t['aeblack-500']);
    expect(c.linkHover).toBe(c.t['primary-300']);
  });

  it('turns the listbox panel and its options dark', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <aegov-select appearance="listbox" value="b">
        <aegov-select-option value="a">Abu Dhabi</aegov-select-option>
        <aegov-select-option value="b">Dubai</aegov-select-option>
      </aegov-select>`);
    await page.addStyleTag({ content: themeColours() + ' :root { --color-white: #fff; }' });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForChanges();
    await page.evaluate(() => (document.querySelector('aegov-select')!.shadowRoot!.querySelector('[role="combobox"]') as HTMLElement).click());
    await page.waitForChanges();
    const c = await page.evaluate(`(() => {
      const compute = ${COMPUTE};
      const root = document.querySelector('aegov-select').shadowRoot;
      const style = sel => { const el = root.querySelector(sel); return el ? getComputedStyle(el) : null; };
      return {
        panel: style('.select__listbox')?.backgroundColor,
        option: style('.select__option:not(.select__option--selected)')?.color,
        selected: style('.select__option--selected')?.color,
        darkPanel: compute('var(--color-aeblack-900)'),
        darkText: compute('var(--color-whitely-100)'),
        darkSelected: compute('var(--color-primary-100)'),
      };
    })()`) as Record<string, string>;
    expect(c.panel).toBe(c.darkPanel);
    expect(c.option).toBe(c.darkText);
    expect(c.selected).toBe(c.darkSelected);
  });
});

describe('checkbox and radio touch target', () => {
  for (const tag of ['aegov-checkbox', 'aegov-radio']) {
    for (const size of ['xs', 'sm', 'base']) {
      it(`${tag} size="${size}" row is at least 24px tall`, async () => {
        const page = await newE2EPage();
        await page.setContent(`<${tag} size="${size}" label="Option"></${tag}>`);
        await page.addStyleTag({ content: themeColours() });
        const height = await page.evaluate((t: string) => {
          const wrapper = document.querySelector(t)!.shadowRoot!.querySelector('label') as HTMLElement;
          return wrapper.getBoundingClientRect().height;
        }, tag);
        expect(height).toBeGreaterThanOrEqual(24);
      });
    }
  }
});

describe('unpinned drawer width', () => {
  it('an unpinned xl drawer fits a 393px wide screen', async () => {
    const page = await newE2EPage();
    await page.setViewport({ width: 393, height: 800 });
    await page.setContent(`<aegov-drawer is-open="true" size="xl" is-pinned="false" animation="none"><p>Drawer</p></aegov-drawer>`);
    await page.addStyleTag({ content: themeColours() });
    await page.waitForChanges();
    const { left, right } = await page.evaluate(() => {
      const panel = document.querySelector('aegov-drawer')!.shadowRoot!.querySelector('.aegov-drawer-container') as HTMLElement;
      const r = panel.getBoundingClientRect();
      return { left: r.left, right: r.right };
    });
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(393);
  });
});

describe('callout dismiss icon', () => {
  it('uses the Phosphor "x" on a 256 grid', async () => {
    const page = await newE2EPage();
    await page.setContent(`<aegov-callout is-dismissible="true">Message</aegov-callout>`);
    await page.addStyleTag({ content: themeColours() });
    const viewBox = await page.evaluate(() => {
      const host = document.querySelector('aegov-callout')!;
      const svg = (host.shadowRoot ?? host).querySelector('.callout__dismiss svg');
      return svg?.getAttribute('viewBox');
    });
    expect(viewBox).toBe('0 0 256 256');
  });
});
