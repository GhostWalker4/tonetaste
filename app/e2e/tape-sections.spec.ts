import { expect, test, type Page } from '@playwright/test';

/** Regressions reported by the author on 2026-11-23: parts of the song that lost their chords, a switch that vanished. */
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

const cells = (page: Page) => page.locator('.ws-celda-acorde');

test('an unsaved intro is still there after visiting the verse', async ({ page }) => {
  await openChords(page);
  await addChords(page, ['C', 'G', 'Am']);
  // Without pressing «Guardar»: the author goes to the verse and back.
  await page.getByRole('tab', { name: 'Estrofa' }).click();
  await page.getByRole('tab', { name: 'Estrofa' }).click();
  await expect(page.getByRole('tab', { name: 'Estrofa' })).toHaveAttribute('aria-selected', 'true');
  await expect(cells(page)).toHaveCount(0);
  await addChords(page, ['F']);
  await page.getByRole('tab', { name: 'Intro' }).click();
  await expect(cells(page)).toHaveText(['C', 'G', 'Am']);
  await page.getByRole('tab', { name: 'Estrofa' }).click();
  await expect(cells(page)).toHaveText(['F']);
  // And it survives a reload.
  await page.waitForTimeout(600); // the save to the browser is debounced
  await page.reload();
  await page.getByRole('button', { name: /^01 · Teclado MIDI/ }).click();
  await expect(cells(page)).toHaveText(['F']);
  await page.getByRole('tab', { name: 'Intro' }).click();
  await expect(cells(page)).toHaveText(['C', 'G', 'Am']);
});

test('a saved intro edited and left is not lost either', async ({ page }) => {
  await openChords(page);
  await addChords(page, ['C', 'G']);
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await addChords(page, ['Am']);
  await page.getByRole('tab', { name: 'Estrofa' }).click();
  await page.getByRole('tab', { name: 'Intro' }).click();
  await expect(cells(page)).toHaveText(['C', 'G', 'Am']);
});

test('the switches have both positions loaded before they are pressed', async ({ page }) => {
  // The other position of a switch was only fetched on the first press: on a slow load (or a real
  // network) the switch was blank until it arrived. Every picture is slowed down here to show it.
  const fetched = new Set<string>();
  await page.route('**/piezas/*.webp', async (route) => {
    fetched.add(route.request().url().split('/').pop()!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    await route.continue();
  });
  await openChords(page);
  await page.waitForLoadState('networkidle');
  for (const picture of ['interruptor-off.webp', 'interruptor-on.webp', 'palanca-izq.webp', 'palanca-der.webp']) {
    expect(fetched, picture).toContain(picture);
  }
  const loop = page.getByRole('button', { name: '⟲ Bucle' });
  await loop.click();
  await expect(loop).toHaveAttribute('aria-pressed', 'true');
  await expect(loop.locator('.f-interruptor-pieza')).toBeVisible();
});

test('the octave in the wedge moves the chords, and the arpeggio has its own', async ({ page }) => {
  await openChords(page);
  await page.locator('.ws-buscar').fill('C');
  await page.getByRole('button', { name: 'Usar' }).click();
  // The lit keys, as MIDI notes (the piano starts at C2 = 36).
  const litNotes = () =>
    page.locator('.ws-piano .tecla').evaluateAll((keys) => keys.flatMap((key, i) => (key.classList.contains('on') ? [36 + i] : [])));
  const octave = page.getByRole('group', { name: /Octava de los acordes/ });
  await expect(octave.getByRole('status')).toHaveText('4');
  const before = await litNotes();
  await page.getByRole('button', { name: /Acordes una octava más graves/ }).click();
  await expect(octave.getByRole('status')).toHaveText('3');
  await expect.poll(litNotes).toEqual(before.map((n) => n - 12));
  await page.getByRole('button', { name: /Acordes una octava más agudos/ }).click();
  await page.getByRole('button', { name: /Acordes una octava más agudos/ }).click();
  await expect.poll(litNotes).toEqual(before.map((n) => n + 12));
  // Z moves the same octave.
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('KeyZ');
  await expect(octave.getByRole('status')).toHaveText('4');
  // The arpeggio's octave is apart from the chords'.
  const arp = page.getByRole('group', { name: /Octava del arpegio/ });
  await page.getByRole('button', { name: /Arpegio una octava más agudo/ }).click();
  await expect(arp.getByRole('status')).toHaveText('5');
  await expect(octave.getByRole('status')).toHaveText('4');
});
