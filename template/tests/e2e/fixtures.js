// Gemeinsame Test-Bausteine (DEV-box-Standard): jeder Test schlägt fehl, sobald im Browser ein Fehler auftritt.
// Externe Abhängigkeiten (KI, Mikrofon, Netz) über localStorage-Flags simulieren — nur auf localhost aktiv.
import { test as base, expect } from '@playwright/test';

const IGNORED = /favicon|Failed to load resource/;

export const test = base.extend({
  page: async ({ page }, use) => {
    // await page.addInitScript(() => localStorage.setItem('{{KEY}}.mock', '1'));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !IGNORED.test(m.text())) errors.push(m.text()); });
    await use(page);
    expect(errors, 'Keine JavaScript-Fehler im Browser').toEqual([]);
  }
});
export { expect };
