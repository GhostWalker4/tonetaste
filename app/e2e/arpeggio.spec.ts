import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/** The arpeggio saved per part of the song (author's decision of 2026-11-23). */
async function openChords(page: Page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('e2e')) return;
    sessionStorage.setItem('e2e', '1');
    indexedDB.deleteDatabase('tonetaste');
    localStorage.setItem('tonetaste.light', '1');
    localStorage.setItem('tonetaste.lang', 'es');
  });
  await page.goto('/');
  await page.addLocatorHandler(page.locator('.ws-guia'), async () => {
    await page.locator('.cerrar-guia').click({ timeout: 2000 }).catch(() => page.keyboard.press('Escape'));
  });
  await page.getByRole('button', { name: /^01 · Teclado MIDI/ }).click();
  await expect(page.locator('.ws-acordes')).toBeVisible();
}

async function addChords(page: Page, symbols: string[]) {
  for (const symbol of symbols) {
    await page.locator('.ws-buscar').fill(symbol);
    await page.getByRole('button', { name: 'Usar' }).click();
    await page.getByRole('button', { name: /Añadir a la cinta/ }).click();
  }
}

const lamps = (page: Page) => page.locator('.ws-celda-arp');
const steps = (page: Page) => page.locator('.ws-arp .f-perilla');
const saveButton = (page: Page) => page.locator('.f-acciones-cab .f-guardar-arp');
const pressed = (page: Page) => lamps(page).evaluateAll((all) => all.map((lamp) => lamp.getAttribute('aria-pressed')));

test('an arpeggio is saved in its part, with a light per cell, and comes back after a reload', async ({ page }) => {
  await openChords(page);
  await addChords(page, ['C', 'Am', 'F', 'G']);
  await expect(lamps(page)).toHaveCount(0);
  await expect(saveButton(page)).toBeDisabled();

  await page.locator('.f-acciones-cab').getByRole('button', { name: /Al azar/ }).click();
  await steps(page).nth(1).click();
  await expect(saveButton(page)).toHaveText('Guardar arpegio');
  await saveButton(page).click();

  // Saved: the part shows it, every light starts on, and the button now takes it away.
  await expect(page.getByRole('tab', { name: /Intro/ })).toContainText('con arpegio');
  await expect(saveButton(page)).toHaveText('Quitar arpegio');
  await expect(lamps(page)).toHaveCount(4);
  expect(await pressed(page)).toEqual(['true', 'true', 'true', 'true']);
  await lamps(page).nth(0).click();
  await lamps(page).nth(1).click();
  expect(await pressed(page)).toEqual(['false', 'false', 'true', 'true']);

  // Changing the pattern on screen offers to save it again.
  await steps(page).nth(2).click();
  await expect(saveButton(page)).toHaveText('Guardar arpegio');
  await steps(page).nth(2).click();
  await expect(saveButton(page)).toHaveText('Quitar arpegio');

  // Another part has none; coming back brings the lights, the muted step and the pattern.
  await page.getByRole('tab', { name: /Estrofa/ }).click();
  await expect(lamps(page)).toHaveCount(0);
  await page.getByRole('tab', { name: /Intro/ }).click();
  expect(await pressed(page)).toEqual(['false', 'false', 'true', 'true']);
  await page.waitForTimeout(600); // the save to the browser is debounced
  await page.reload();
  await page.getByRole('button', { name: /^01 · Teclado MIDI/ }).click();
  await expect(lamps(page)).toHaveCount(4);
  expect(await pressed(page)).toEqual(['false', 'false', 'true', 'true']);
  await expect(steps(page).nth(1)).toHaveAttribute('aria-pressed', 'false');
  await expect(saveButton(page)).toHaveText('Quitar arpegio');

  // The guitar keeps the same button where «Añadir a la cinta» was.
  await page.getByRole('button', { name: 'Cambiar entre piano y guitarra' }).click();
  await expect(page.locator('.f-guitarra .f-guardar-arp.f-grande')).toHaveText('Quitar arpegio');
  await page.getByRole('button', { name: 'Cambiar entre piano y guitarra' }).click();
});

test('the saved arpeggio plays with the tape and goes in the .mid as a second track', async ({ page }) => {
  await openChords(page);
  await addChords(page, ['C', 'G']);
  await page.locator('.f-acciones-cab').getByRole('button', { name: /Al azar/ }).click();
  await saveButton(page).click();

  // The tape starts it on its own; the Arpegio button silences it.
  const arpButton = page.locator('.f-acciones-cab').getByRole('button', { name: /Arpegio$/ });
  await page.getByRole('button', { name: /Reproducir/ }).click();
  await expect(arpButton).toHaveAttribute('aria-pressed', 'true');
  await arpButton.click();
  await expect(arpButton).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: /Parar/ }).click();

  const download = page.waitForEvent('download');
  await page.locator('.ws-cinta-barra').getByRole('button', { name: /\.mid/ }).click();
  const bytes = await readFile((await (await download).path())!);
  expect(bytes.readUInt16BE(10)).toBe(3); // tempo, chords and arpeggio
  expect(bytes.includes(Buffer.from('Arpegio'))).toBe(true);

  // Taken away: no lights, no mark, and the .mid goes back to two tracks.
  await saveButton(page).click();
  await expect(lamps(page)).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /Intro/ })).not.toContainText('con arpegio');
  const again = page.waitForEvent('download');
  await page.locator('.ws-cinta-barra').getByRole('button', { name: /\.mid/ }).click();
  expect((await readFile((await (await again).path())!)).readUInt16BE(10)).toBe(2);
});

test('«Mis arpegios» keeps the saved arpeggios of the key on screen and brings one back (2026-12-05)', async ({ page }) => {
  await openChords(page);
  await page.locator('.ws-barra select').first().selectOption('0');
  await addChords(page, ['C', 'Am', 'F', 'G']);
  const library = page.locator('.f-arps-boton');
  await expect(library).toBeDisabled();

  await page.locator('.f-acciones-cab').getByRole('button', { name: /Al azar/ }).click();
  await saveButton(page).click();
  await steps(page).nth(2).click();
  await saveButton(page).click();
  await expect(library).toHaveText('Mis arpegios (2)');

  // The first one comes back to the piano: its third step sounds again.
  await library.click();
  await expect(page.locator('.f-arps-menu h3')).toHaveText('Guardados en Do mayor');
  await page.locator('.f-arps-elegir').first().click();
  await expect(page.locator('.f-arps-menu')).toHaveCount(0);
  await expect(steps(page).nth(2)).not.toHaveClass(/mudo/);

  // Another key has its own list; back in C they are still there, and × takes one out.
  await page.locator('.ws-barra select').first().selectOption('11');
  await expect(library).toHaveText('Mis arpegios (0)');
  await page.locator('.ws-barra select').first().selectOption('0');
  await library.click();
  await page.getByRole('button', { name: /Borrar «Mi arpegio 2»/ }).click();
  await expect(library).toHaveText('Mis arpegios (1)');
});
