import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

/**
 * Light and dark colour pairs (see component-mode-pairs.css in the package root).
 *
 * A pair such as `text-primary-600-dark-400` gets its light colour from
 * component-mode-pairs.css and its dark colour from the `.dark` block in
 * global.css. These tests keep the two files and the components in step, and
 * check that every name says what the pair really holds.
 */

const root = join(__dirname, '../..');
const pairsFile = readFileSync(join(root, 'component-mode-pairs.css'), 'utf8');
const globalCss = readFileSync(join(root, 'src/global/global.css'), 'utf8');

/** name -> light value, from `--color-<name>: var(--aegov-<name>, <light>);` */
const light = new Map<string, string>();
for (const m of pairsFile.matchAll(/^\s*--color-([a-z0-9-]+):\s*var\(--aegov-([a-z0-9-]+),\s*(.+)\);\s*$/gm)) {
  if (m[1] !== m[2]) throw new Error(`component-mode-pairs.css: --color-${m[1]} reads --aegov-${m[2]}`);
  light.set(m[1], m[3]);
}

/** name -> dark value, from the marked block in global.css */
const dark = new Map<string, string>();
const block = globalCss.slice(globalCss.indexOf('aegov:mode-pairs:start'), globalCss.indexOf('aegov:mode-pairs:end'));
for (const m of block.matchAll(/^\s*--aegov-([a-z0-9-]+):\s*(.+);\s*$/gm)) dark.set(m[1], m[2]);

/** What a name says: "primary-50-dark-900-30" -> light primary-50, dark primary-900 at 30%. */
const FAMILY = '(?:primary-support|secondary-support|[a-z]+)';
function colour(family: string, shade?: string, opacity?: string): string {
  const base = `var(--color-${family}${shade ? `-${shade}` : ''})`;
  return opacity ? `color-mix(in oklab, ${base} ${opacity}%, transparent)` : base;
}
function fromName(name: string): { light: string; dark: string } {
  const [l, d] = name.split('-dark-');
  const lm = l.match(new RegExp(`^(${FAMILY})(?:-(\\d{2,3}))?(?:-(\\d{1,2}))?$`))!;
  const dm = d.match(new RegExp(`^(?:(${FAMILY})-)?(\\d{2,3})(?:-(\\d{1,2}))?$`))!;
  return { light: colour(lm[1], lm[2], lm[3]), dark: colour(dm[1] ?? lm[1], dm[2], dm[3]) };
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(css|tsx)$/.test(entry) && !/\.(spec|e2e)\./.test(entry) ? [path] : [];
  });
}
const PAIR = new RegExp(`(?<![a-z0-9])((?:${FAMILY}-\\d{2,3}|white|black)(?:-\\d{1,2})?-dark-(?:${FAMILY}-)?\\d{2,3}(?:-\\d{1,2})?)(?![a-z0-9-])`, 'g');
const used = new Map<string, string>();
for (const file of sourceFiles(join(root, 'src/components'))) {
  const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of text.matchAll(PAIR)) used.set(m[1], file.slice(root.length + 1));
}

describe('light and dark colour pairs', () => {
  it('finds the pairs', () => {
    expect(light.size).toBeGreaterThan(50);
    expect(used.size).toBeGreaterThan(50);
  });

  it('has a dark value in global.css for every pair, and no leftovers', () => {
    expect([...dark.keys()].sort()).toEqual([...light.keys()].sort());
  });

  it('declares every pair a component uses, and no pair that nothing uses', () => {
    expect([...used.keys()].sort()).toEqual([...light.keys()].sort());
  });

  it('gives every pair the light and dark colour its name says', () => {
    for (const [name, value] of light) {
      const expected = fromName(name);
      expect(`${name}: ${value}`).toBe(`${name}: ${expected.light}`);
      expect(`${name}: ${dark.get(name)}`).toBe(`${name}: ${expected.dark}`);
    }
  });

  // A dark value is a var(), and a var() is worked out on the element that
  // declares it. So the block is also declared on every component that reads a
  // pair: brand colours set on a section, or on the component, then reach it.
  it('sets the dark values on every component that reads a pair', () => {
    const readers = new Set<string>();
    for (const dir of readdirSync(join(root, 'src/components'))) {
      if (!statSync(join(root, 'src/components', dir)).isDirectory()) continue;
      const text = sourceFiles(join(root, 'src/components', dir)).map((f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
      if (text.match(PAIR) || /@import\s+['"][^'"]*aegov-button-shared\.css['"]/.test(text)) readers.add(dir);
    }
    const selector = block.match(/^\s*\.dark,\s*\n\s*\.dark :where\(([^)]+)\) \{$/m);
    expect(selector).not.toBeNull();
    expect(selector![1].split(',').map((t) => t.trim())).toEqual([...readers].sort());
  });

  it('points every pair at the theme scale (so --color-* overrides keep working)', () => {
    for (const value of [...light.values(), ...dark.values()]) expect(value).toMatch(/var\(--color-[a-z0-9-]+\)/);
  });

  // dark: can't see .dark from inside a shadow root. These components were
  // converted to pairs; a new dark: rule in them would silently do nothing.
  it('keeps dark: variants out of the converted shadow DOM components', () => {
    const converted = ['button/aegov-button-shared', 'button/aegov-button', 'input/aegov-input', 'textarea/aegov-textarea',
      'select/aegov-select', 'datepicker/aegov-datepicker', 'otp/aegov-otp', 'fileupload/aegov-fileupload',
      'range/aegov-range', 'radio-group/aegov-radio-group', 'blockquote/aegov-blockquote'];
    for (const name of converted) {
      const css = readFileSync(join(root, `src/components/aegov-${name}.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(`${name}: ${(css.match(/dark:[a-z]/g) ?? []).length} dark: variants`).toBe(`${name}: 0 dark: variants`);
    }
  });
});
