import { mountSolarSystem } from './runtime.js';
import { installGlobalFocusStyle } from '../design/global-style.js';

installGlobalFocusStyle();

const mount = document.getElementById('app');

if (!(mount instanceof HTMLElement)) {
  throw new Error('V2 Solar System mount point "#app" was not found');
}

/** A page that cannot start says so, like the porkchop page; before this it stayed blank. */
function showUnavailable(page: HTMLElement, error: unknown): void {
  const line = (style: string, text: string): HTMLElement => {
    const element = document.createElement('div');
    element.style.cssText = style;
    element.textContent = text;
    return element;
  };
  const panel = document.createElement('div');
  panel.setAttribute('role', 'alert');
  panel.style.cssText =
    'box-sizing:border-box;max-width:640px;margin:15vh auto 0;padding:24px;border:1px solid rgba(255,255,255,0.12);border-radius:16px;background:rgba(255,255,255,0.03);color:#fff;font-family:system-ui,-apple-system,sans-serif;';
  const reason = (error instanceof Error ? error.message : String(error)).replace(/\.?$/, '.');
  // three.js: "Error creating WebGL context." A reload does not change that.
  const advice = /WebGL context/.test(reason)
    ? 'The 3D page needs WebGL, which this browser could not start. The porkchop and Compare pages do not need it.'
    : 'Reload the page to try again.';
  panel.appendChild(line('font-size:24px;font-weight:700;margin-bottom:12px;', '3D page unavailable'));
  panel.appendChild(line('font-size:15px;line-height:1.6;color:#cbd5e1;', `${reason} ${advice}`));
  page.replaceChildren(panel);
}

mountSolarSystem(mount).catch((error: unknown) => {
  console.error('The 3D page failed to start', error);
  showUnavailable(mount, error);
});
