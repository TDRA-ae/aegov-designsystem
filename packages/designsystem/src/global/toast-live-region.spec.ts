/**
 * The React wrapper imports single components from the custom-elements build,
 * which never runs the global script (app.ts). The live regions must still be
 * in the page, so the module creates them on load by itself.
 */
describe('toast-live-region', () => {
  it('creates both live regions when the module loads, without the global script', async () => {
    document.body.innerHTML = '';
    jest.resetModules();
    await import('./toast-live-region');
    const polite = document.getElementById('aegov-toast-live-region');
    const assertive = document.getElementById('aegov-toast-live-region-assertive');
    expect(polite?.getAttribute('aria-live')).toBe('polite');
    expect(polite?.getAttribute('role')).toBe('status');
    expect(assertive?.getAttribute('aria-live')).toBe('assertive');
    expect(assertive?.getAttribute('role')).toBe('alert');
  });

  it('reuses a region already in the page instead of adding a second one', async () => {
    const { getToastLiveRegion } = await import('./toast-live-region');
    const first = getToastLiveRegion(true);
    expect(getToastLiveRegion(true)).toBe(first);
    expect(document.querySelectorAll('#aegov-toast-live-region-assertive').length).toBe(1);
  });
});
