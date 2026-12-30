/**
 * Stencil globalScript entry point.
 * Code here runs once when the library initialises — before any component is loaded.
 */
import './toast-helper';
import { initLinkFocus } from './link-focus';
import { initToastLiveRegions } from './toast-live-region';

export default function () {
  // Text link or card link: decides on focus whether a link gets the gold fill (A11Y-FINAL-25).
  initLinkFocus();

  // Toast live regions (polite + assertive) in the page before the first toast.
  initToastLiveRegions();
}
