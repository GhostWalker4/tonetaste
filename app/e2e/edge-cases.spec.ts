import { expect, test, type Page } from '@playwright/test';

async function openLight(page: Page, errors: string[]) {
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript(() => {
    sessionStorage.setItem('e2e', '1');
    localStorage.setItem('tonetaste.light', '1');
    localStorage.setItem('tonetaste.lang', 'es');
  });
  await page.goto('/');
  await expect(page.locator('.ligero-tira').first()).toBeVisible();
}

/** Pages whose first-visit guide is closed automatically. */
const guarded = new WeakSet<Page>();

async function openChords(page: Page) {
  // The first-visit guide opens a moment after the screen; on a busy machine that moment can come
  // late, so it is closed whenever it shows up instead of waiting a fixed time for it.
  if (!guarded.has(page)) {
    guarded.add(page);
    await page.addLocatorHandler(page.locator('.ws-guia'), async () => {
      await page.locator('.cerrar-guia').click({ timeout: 2000 }).catch(() => page.keyboard.press('Escape'));
    });
  }
  await page.getByRole('button', { name: /^01 · Teclado MIDI/ }).click();
  await expect(page.locator('.ws-acordes')).toBeVisible();
}

test.describe('Edge cases and deep exploratory testing', () => {
  test('chord finder handles uppercase, lowercase, slash chords, and invalid inputs gracefully', async ({ page }) => {
    const errors: string[] = [];
    await openLight(page, errors);
    await openChords(page);

    const searchInput = page.locator('.ws-buscar');
    const goButton = page.locator('.ws-buscador').getByRole('button', { name: 'Usar' });

    // 1. Valid chords in lowercase
    const testCases = [
      { input: 'c', expected: 'C' },
      { input: 'dm7', expected: 'Dm7' },
      { input: 'ebmaj7', expected: 'E♭maj7' },
      { input: 'f#m7b5', expected: 'F♯m7♭5' },
      { input: 'g7sus4', expected: 'G7sus4' },
      { input: 'aadd9', expected: 'Aadd9' },
      { input: 'c/e', expected: 'C/E' },
    ];

    for (const { input, expected } of testCases) {
      await searchInput.fill(input);
      await expect(goButton).toBeEnabled();
      await goButton.click();
      await expect(page.getByTestId('chord')).toHaveText(expected);
    }

    // 2. Invalid inputs: button must be disabled, no crashes, error message in note
    const invalidInputs = ['invalid', 'Hmaj7', '12345', '!!!', '   '];
    for (const invalid of invalidInputs) {
      await searchInput.fill(invalid);
      await expect(goButton).toBeDisabled();
      if (invalid.trim()) {
        await expect(page.locator('form.ws-buscador .ws-panel-nota')).toContainText(/No reconozco|desconocido/i);
      }
    }

    expect(errors).toEqual([]);
  });

  test('tape boundary: rejects more than 16 chords and handles rapid operations', async ({ page }) => {
    const errors: string[] = [];
    await openLight(page, errors);
    await openChords(page);

    const searchInput = page.locator('.ws-buscar');
    const goButton = page.locator('.ws-buscador').getByRole('button', { name: 'Usar' });
    const addButton = page.getByRole('button', { name: /Añadir a la cinta/ });

    await searchInput.fill('Am');
    await goButton.click();

    // Fill tape to 16
    for (let i = 0; i < 16; i++) {
      await addButton.click();
    }
    await expect(page.locator('.ws-celda')).toHaveCount(16);

    // Try 17th
    await addButton.click();
    // Count should still be 16
    await expect(page.locator('.ws-celda')).toHaveCount(16);
    // Don Tempo warns about tape having 16 bars
    await expect(page.locator('.ws-tempo span')).toContainText(/16 compases/i);

    // Remove first cell
    await page.locator('.ws-celda .x').first().click();
    await expect(page.locator('.ws-celda')).toHaveCount(15);

    // Now we can add one more
    await addButton.click();
    await expect(page.locator('.ws-celda')).toHaveCount(16);

    expect(errors).toEqual([]);
  });

  test('songs management: creating, switching, renaming, deleting, and single song protection', async ({ page }) => {
    const errors: string[] = [];
    await openLight(page, errors);

    await page.getByRole('button', { name: /Casetes/ }).click();
    await expect(page.locator('.ws-canciones')).toBeVisible();

    const guide = page.locator('.cerrar-guia');
    await guide.waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
    if (await guide.isVisible()) await guide.click();

    // Initial state: 1 song. Delete button must be disabled
    const deleteBtn = page.getByRole('button', { name: 'Borrar casete' });
    await expect(deleteBtn).toBeDisabled();

    // Create 2 new songs
    await page.getByRole('button', { name: /Nueva canción/ }).click();
    await page.getByRole('button', { name: /Nueva canción/ }).click();
    await expect(page.locator('.casete')).toHaveCount(3);
    await expect(deleteBtn).toBeEnabled();

    // Rename current active song
    const titleInput = page.locator('.hoja-titulo');
    await titleInput.fill('Mi Canción Rock');
    await titleInput.press('Enter');

    // Verify active cassette label updated
    await expect(page.locator('.casete.centro .etq')).toHaveText('Mi Canción Rock');

    // Delete one song with browser confirmation dialog accepted
    page.once('dialog', (dialog) => dialog.accept());
    await deleteBtn.click();

    await expect(page.locator('.casete')).toHaveCount(2);

    expect(errors).toEqual([]);
  });

  test('octave shifting with PC keyboard Z and X', async ({ page }) => {
    const errors: string[] = [];
    await openLight(page, errors);
    await openChords(page);

    await page.locator('body').click({ position: { x: 5, y: 5 } });

    // Press 'A' (which is single note C4 in default octave -> in Spanish displays "Do")
    await page.keyboard.down('KeyA');
    await expect(page.getByTestId('chord')).toHaveText('Do');
    await page.keyboard.up('KeyA');

    // Shift octave down with 'Z'
    await page.keyboard.press('KeyZ');

    // Shift octave up with 'X' twice
    await page.keyboard.press('KeyX');
    await page.keyboard.press('KeyX');

    // Ensure app is still responsive and has no uncaught errors
    await page.keyboard.down('KeyA');
    await page.keyboard.down('KeyD');
    await page.keyboard.down('KeyG');
    await expect(page.getByTestId('chord')).toHaveText('C');
    await page.keyboard.up('KeyA');
    await page.keyboard.up('KeyD');
    await page.keyboard.up('KeyG');

    expect(errors).toEqual([]);
  });

  test('random arpeggio and guitar strum triggers without audio pipeline crash', async ({ page }) => {
    const errors: string[] = [];
    await openLight(page, errors);
    await openChords(page);

    const searchInput = page.locator('.ws-buscar');
    await searchInput.fill('F#m7');
    await page.locator('.ws-buscador').getByRole('button', { name: 'Usar' }).click();

    // Click Arpegio on guitar
    const guitarArp = page.getByRole('button', { name: '▶ Arpegio' });
    await expect(guitarArp).toBeVisible();
    await guitarArp.click();

    // Click Rasguear on guitar (the piano is the default instrument: switch to the guitar first)
    await page.getByRole('button', { name: 'Cambiar entre piano y guitarra' }).click();
    const guitarStrum = page.getByRole('button', { name: 'Rasguear' });
    await guitarStrum.click();

    // Click Arpegio al azar
    const randomArp = page.getByRole('button', { name: 'Al azar' });
    await randomArp.click();
    await expect(page.locator('.ws-arp button')).toHaveCount(8);

    // Switch chord immediately while arpeggio might still be playing
    await searchInput.fill('Cmaj7');
    await page.locator('.ws-buscador').getByRole('button', { name: 'Usar' }).click();
    await expect(page.getByTestId('chord')).toHaveText('Cmaj7');

    expect(errors).toEqual([]);
  });
});
