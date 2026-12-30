/**
 * Toast live regions.
 *
 * Screen readers only announce changes to a live region they already know
 * about, so both regions must be in the page before the first toast shows.
 * A region created at the moment of the first toast is often missed.
 *
 * - polite ("status"): info and success toasts.
 * - assertive ("alert"): error and warning toasts, which interrupt.
 *
 * This module creates both regions as soon as it loads. Not only from the
 * global script (app.ts): the custom-elements build used by the React wrapper
 * runs the global script only when the package index is imported, which
 * React pages never do.
 */

export const TOAST_LIVE_REGION_ID = 'aegov-toast-live-region';

const VISUALLY_HIDDEN_STYLE =
  'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';

/** Returns the page's toast live region, creating it when it is missing. */
export function getToastLiveRegion(assertive = false): HTMLElement {
  const id = assertive ? `${TOAST_LIVE_REGION_ID}-assertive` : TOAST_LIVE_REGION_ID;
  let region = document.getElementById(id);
  if (!region) {
    region = document.createElement('div');
    region.id = id;
    region.setAttribute('role', assertive ? 'alert' : 'status');
    region.setAttribute('aria-live', assertive ? 'assertive' : 'polite');
    region.setAttribute('aria-atomic', 'true');
    region.setAttribute('style', VISUALLY_HIDDEN_STYLE);
    document.body.appendChild(region);
  }
  return region;
}

/** Puts both live regions in the page (after the body exists). */
export function initToastLiveRegions(): void {
  if (typeof document === 'undefined') return;
  const create = () => {
    getToastLiveRegion();
    getToastLiveRegion(true);
  };
  if (document.body) create();
  else document.addEventListener('DOMContentLoaded', create, { once: true });
}

// Start as soon as this module loads (see above).
initToastLiveRegions();
