/**
 * Entry point of the app's bundle. Until the app exists, it only marks the
 * page as running, which is how a deploy shows the bundle loaded under the
 * Content Security Policy.
 *
 * @module app/main
 */

markReady(document.body);

/**
 * Flags the page as running its script.
 *
 * @param body - the document body to flag
 */
function markReady(body: HTMLElement): void {
  body.dataset.app = "ready";
}
