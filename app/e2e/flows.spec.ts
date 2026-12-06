import { expect, test, type Page } from '@playwright/test';

/** The light mode has every function of the app and no 3D to wait for, so the flows are tested there. */
async function openLight(page: Page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('e2e')) return; // keep what the test itself changes across reloads
    sessionStorage.setItem('e2e', '1');
    indexedDB.deleteDatabase('tonetaste');
    localStorage.setItem('tonetaste.light', '1');
    localStorage.setItem('tonetaste.lang', 'es');
  });
  await page.goto('/');
  await expect(page.locator('.ligero-tira').first()).toBeVisible();
}

/** Pages whose first-visit guide is closed automatically. */
const guarded = new WeakSet<Page>();

/**
 * Closes the first-visit guide of any screen whenever it shows up. It opens a moment after the screen
 * (later still on a busy machine, and after the screen's opening animation), so no fixed wait is safe.
 */
function closeGuides(page: Page) {
  if (guarded.has(page)) return;
  guarded.add(page);
  void page.addLocatorHandler(page.locator('.ws-guia'), async () => {
    await page.locator('.cerrar-guia').click({ timeout: 2000 }).catch(() => page.keyboard.press('Escape'));
  });
}

/** Opens "Elige tus acordes" from its object in the picture and closes the first-visit guide. */
async function openChords(page: Page) {
  closeGuides(page);
  await page.getByRole('button', { name: /^01 · Teclado MIDI/ }).click();
  await expect(page.locator('.ws-acordes')).toBeVisible();
}

async function useChord(page: Page, symbol: string) {
  await page.locator('.ws-buscar').fill(symbol);
  await page.getByRole('button', { name: 'Usar' }).click();
  await expect(page.getByTestId('chord')).toHaveText(symbol.replace('#', '♯').replace(/(?<=[A-G])b/, '♭'));
}

test('the home shows one strip per station and opens the two that exist', async ({ page }) => {
  await openLight(page);
  closeGuides(page);
  // Five strips; only the first two open a screen (scope closed on 2026-11-23).
  await expect(page.locator('.ligero-tira')).toHaveCount(5);
  await expect(page.locator('.ligero-tira.pronto')).toHaveCount(3);
  await expect(page.locator('.ligero-tira.pronto').first()).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('button', { name: /Casetes/ }).click();
  await expect(page.locator('.ws-canciones')).toBeVisible();
  // The gold piano of the songs wedge goes back to the chords, and the name in the header to the picture.
  await page.locator('.f-cuna').getByRole('button', { name: 'Elige tus acordes' }).click();
  await expect(page.locator('.ws-acordes')).toBeVisible();
  await page.locator('.marco-inicio').click();
  await expect(page.locator('.ligero-tira').first()).toBeVisible();
});

test('a chord played on the computer keyboard appears at once', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  // A, D and G are C, E and G. The time from the last key to the name on screen is measured inside the page.
  await page.evaluate(() => {
    const target = document.querySelector('[data-testid="chord"]')!.parentElement!;
    const marks = window as unknown as { seen: Promise<number>; pressed: number };
    window.addEventListener('keydown', (event) => event.code === 'KeyG' && (marks.pressed = event.timeStamp), true);
    marks.seen = new Promise((resolve) => {
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="chord"]')?.textContent === 'C') resolve(performance.now());
      }).observe(target, { childList: true, subtree: true, characterData: true });
    });
  });
  await page.keyboard.down('KeyA');
  await page.keyboard.down('KeyD');
  await page.keyboard.down('KeyG');
  await expect(page.getByTestId('chord')).toHaveText('C');
  const { seen, pressed } = await page.evaluate(async () => {
    const marks = window as unknown as { seen: Promise<number>; pressed: number };
    return { seen: await marks.seen, pressed: marks.pressed };
  });
  for (const key of ['KeyA', 'KeyD', 'KeyG']) await page.keyboard.up(key);
  // Acceptance: under 50 ms from the key to the chord on screen.
  test.info().annotations.push({ type: 'latency', description: (seen - pressed).toFixed(1) + ' ms' });
  console.log('latency', (seen - pressed).toFixed(1), 'ms');
  expect(seen - pressed).toBeLessThan(50);
});

test('a key gives suggestions, each with its explanation', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  await page.locator('.ws-barra select').first().selectOption('0');
  await page.locator('.ws-barra select').nth(1).selectOption('ionian');
  await useChord(page, 'C');
  await expect(page.locator('.ws-grupo.seguro .ws-chip').first()).toBeVisible();
  // The "why" of a suggestion: Don Tempo says it while the pointer is on the suggestion.
  const tempo = page.locator('.ws-tempo span');
  const before = await tempo.textContent();
  await page.locator('.ws-grupo.seguro .ws-chip').first().hover();
  await expect(tempo).not.toHaveText(before ?? '');
  // A click only plays the move: the chord stays.
  await page.locator('.ws-grupo.seguro .ws-chip-acorde').first().click();
  await expect(page.getByTestId('chord')).toHaveText('C');
  // «Elegir», over the suggestion, makes it the chord, and Don Tempo explains it.
  await page.locator('.ws-grupo.seguro .f-sug').first().hover();
  await page.locator('.ws-grupo.seguro .f-elegir').first().click();
  await expect(page.getByTestId('chord')).not.toHaveText('C');
  await expect(page.locator('.ws-tempo span')).not.toBeEmpty();
});

test('a progression goes to the tape, into a cassette, survives a reload and exports a .mid', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  for (const symbol of ['Esus4', 'Esus2', 'A']) {
    await useChord(page, symbol);
    await page.getByRole('button', { name: /Añadir a la cinta/ }).click();
  }
  await expect(page.locator('.ws-celda')).toHaveCount(3);
  await page.locator('.ws-cinta-barra .ws-btn.principal').click();
  await expect(page.locator('.ws-tempo span')).toContainText('Guardado');

  const download = page.waitForEvent('download');
  await page.locator('.ws-cinta-barra').getByRole('button', { name: /\.mid/ }).click();
  expect((await download).suggestedFilename()).toMatch(/\.mid$/);

  // Everything is still there after closing and coming back.
  await page.waitForTimeout(700); // the save to IndexedDB is debounced
  await page.reload();
  await openChords(page);
  await expect(page.locator('.ws-celda-acorde')).toHaveText(['Esus4', 'Esus2', 'A']);
  await page.locator('.f-cuna .f-icono-btn').first().click();
  await expect(page.locator('.hoja-sec').first()).toContainText('Esus4');
});

test('each part of the song keeps its own tape, and its cells can be swapped', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  for (const symbol of ['G', 'D']) {
    await useChord(page, symbol);
    await page.getByRole('button', { name: /Añadir a la cinta/ }).click();
  }
  await page.locator('.ws-cinta-barra .ws-btn.principal').click();
  await page.locator('.ws-celda .x').first().click({ force: true });
  await page.locator('.ws-celda .x').first().click({ force: true });
  await expect(page.locator('.ws-celda')).toHaveCount(0);
  // Another part starts empty; coming back brings the saved chords.
  await page.getByRole('tab', { name: 'Estrofa' }).click();
  await expect(page.locator('.ws-celda')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Intro' }).click();
  await expect(page.locator('.ws-celda-acorde')).toHaveText(['G', 'D']);
  // With the keyboard: Alt + arrow moves the cell.
  await page.locator('.ws-celda-acorde').first().focus();
  await page.keyboard.press('Alt+ArrowRight');
  await expect(page.locator('.ws-celda-acorde')).toHaveText(['D', 'G']);
});

test('the chord finder shows the chord on the guitar and on the staff', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  await useChord(page, 'Esus4');
  // The piano is the default instrument (mock-up E); the switch shows the guitar.
  await page.getByRole('button', { name: 'Cambiar entre piano y guitarra' }).click();
  await expect(page.getByTestId('shape')).toHaveText('002200');
  await expect(page.locator('.ws-mastil .nota.pisada')).toHaveCount(6);
  await expect(page.locator('.ws-pentagrama .cabeza')).not.toHaveCount(0);
  // The answers close once the chord is used; focusing the box opens them again.
  await page.locator('.ws-buscar').click();
  await expect(page.locator('.ws-tonos button').first()).toHaveText('Mi mayor');
});

test('the piano keeps sounding with the guitar neck, unless the settings say otherwise', async ({ page }) => {
  await openLight(page);
  const guitarFiles: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/audio/guitarra/')) guitarFiles.push(request.url());
  });
  await openChords(page);
  await useChord(page, 'C');
  const lever = page.getByRole('button', { name: 'Cambiar entre piano y guitarra' });
  await lever.click();
  await expect(page.getByTestId('shape')).toBeVisible();
  await page.waitForTimeout(500);
  expect(guitarFiles).toHaveLength(0);
  // Settings → «Whatever station 1 shows»: now the lever brings the guitar samples.
  await page.getByRole('button', { name: 'Ajustes' }).click();
  const guitar = page.waitForRequest((request) => request.url().includes('/audio/guitarra/E2.mp3'));
  await page.getByRole('radio', { name: /El que muestre la estación 1/ }).check();
  await guitar;
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Ajustes' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Ajustes' })).toBeFocused();
  // «Reduced» animations mark the page, and every setting survives a reload.
  await page.getByRole('button', { name: 'Ajustes' }).click();
  await page.getByRole('radio', { name: /Reducidas/ }).check();
  await expect(page.locator('html')).toHaveClass(/reducir/);
  await page.reload();
  await page.getByRole('button', { name: 'Ajustes' }).click();
  await expect(page.getByRole('radio', { name: /El que muestre la estación 1/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /Reducidas/ })).toBeChecked();
});

test('pressing the chord that sounds on the wheel again keeps it (no D7 out of nowhere)', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  const d = page.locator('g.sector.maj[aria-pressed]').filter({ has: page.locator('text', { hasText: /^D$/ }) });
  await d.click();
  await expect(page.getByTestId('chord')).toHaveText('D');
  await d.click();
  await expect(page.getByTestId('chord')).toHaveText('D');
});

test("Don Tempo's longest line fits his paper", async ({ page }) => {
  await openLight(page);
  await openChords(page);
  await page.locator('.f-campo-tono select').selectOption('7');
  await useChord(page, 'C');
  // Hovering a suggestion puts its whole explanation on the paper: nothing may hide under the corner.
  for (const group of ['.ws-grupo.seguro', '.ws-grupo.sabor', '.ws-grupo.arriesgado']) {
    await page.locator(`${group} .f-sug`).first().hover();
    const fits = await page.locator('.ws-tempo > span').evaluate((span) => span.scrollHeight <= span.clientHeight + 1);
    expect(fits).toBe(true);
  }
});

test('the whole app speaks English, and chords stay in letter notation', async ({ page }) => {
  await openLight(page);
  await page.locator('.marco-cabecera select').selectOption('en');
  await expect(page.getByRole('button', { name: /Choose your chords/ })).toBeVisible();
  await page.addLocatorHandler(page.locator('.ws-guia'), async () => {
    await page.locator('.cerrar-guia').click({ timeout: 2000 }).catch(() => page.keyboard.press('Escape'));
  });
  await page.getByRole('button', { name: /^01 · MIDI keyboard/i }).click();
  await page.locator('.ws-buscar').fill('F#m7');
  await page.getByRole('button', { name: 'Use' }).click();
  await expect(page.getByTestId('chord')).toHaveText('F♯m7');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('it can be used with the keyboard alone', async ({ page }) => {
  await openLight(page);
  // Tab reaches the first station; Enter opens it.
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.classList.contains('ligero-tira'))) break;
  }
  await expect(page.locator('.ligero-tira:focus-visible')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('.ws-acordes')).toBeVisible();
  // Inside, every control that takes focus shows it: an outline, or the warm glow of the photographic
  // screens (a breathing drop shadow instead of a box).
  // The first-visit guide takes the focus and closes with Esc.
  // On a first visit the guide always opens (a moment after the screen); wait for it, so it cannot
  // open in the middle of the walk and take the focus.
  const guide = page.locator('.cerrar-guia');
  await expect(guide).toBeVisible({ timeout: 15000 });
  await expect(guide).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(guide).toHaveCount(0);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement!;
      const style = getComputedStyle(element);
      const shown = style.outlineStyle !== 'none' || style.animationName !== 'none' || style.filter !== 'none';
      return { what: `${element.tagName}.${element.className}`, shown };
    });
    expect(focused.shown, focused.what).toBe(true);
  }
});

test('asking the system for less motion starts without the 3D scene', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('.ligero-tira').first()).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await context.close();
});

test('colour chips, level info, arpeggio steps that mute, the octave on the arrows and the tape loop', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  await useChord(page, 'C');
  await page.locator('.ws-buscar').click();
  await page.locator('.ws-tonos').getByRole('button', { name: 'Do mayor' }).click();
  await expect(page.locator('.ws-color', { hasText: 'Fmaj7' })).toBeVisible();

  // Each suggestion carries its colour versions; a colour can be played and explained.
  await page.getByRole('button', { name: 'Qué significa «Seguro»' }).click();
  await expect(page.locator('.ws-info-texto')).toContainText('casi siempre');
  const fmaj7 = page.locator('.f-sug', { has: page.locator('.ws-color', { hasText: 'Fmaj7' }) });
  await fmaj7.hover();
  await fmaj7.locator('.f-elegir').click();
  await expect(page.getByTestId('chord')).toHaveText('Fmaj7');
  await expect(page.locator('.ws-tempo')).toContainText('séptima mayor');

  // The arpeggio's steps mute with a click.
  await page.locator('.ws-panel-guitarra').getByRole('button', { name: /Arpegio/ }).click();
  const second = page.locator('.ws-arp button').nth(1);
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  await second.click();
  await expect(second).toHaveAttribute('aria-pressed', 'false');

  // The arrows move the octave while the piano is focused.
  await page.locator('.ws-piano').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('group', { name: /Octava de los acordes/ }).getByRole('status')).toHaveText('5');

  // The tape can loop; playing it brings Don Tempo's tip with its badge.
  await page.getByRole('button', { name: /Añadir a la cinta/ }).click();
  const loop = page.getByRole('button', { name: /Bucle/ });
  await loop.click();
  await expect(loop).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.ws-cinta-barra').getByRole('button', { name: /Reproducir/ }).click();
  await expect(page.locator('.ws-badge')).toBeVisible();
  await expect(page.locator('.ws-tempo')).toContainText('siguiente compás');
});

test('chords are dragged to the tape, the tape scrolls with the wheel, the star turns off and parts keep their chords', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  await page.locator('.ws-barra select').first().selectOption('0');
  await useChord(page, 'C');

  // Only one «Elegir» at a time: the one under the pointer, even after clicking another chord.
  const shownChoose = () =>
    page.locator('.f-elegir').evaluateAll((all) => all.filter((el) => getComputedStyle(el).opacity !== '0').length);
  await page.locator('.ws-grupo.seguro .ws-chip-acorde').first().click();
  await page.locator('.ws-grupo.sabor .f-sug').first().hover();
  await expect.poll(shownChoose).toBe(1);

  // A suggestion and a last chord, dragged onto the tape.
  await page.locator('.ws-grupo.seguro .ws-chip-acorde').first().dragTo(page.locator('.ws-cinta'));
  await expect(page.locator('.ws-celda')).toHaveCount(1);
  await page.locator('.f-reciente').first().dragTo(page.locator('.ws-celda').first());
  await expect(page.locator('.ws-celda-acorde').first()).toHaveText('C');
  await expect(page.locator('.ws-celda')).toHaveCount(2);

  // The wheel moves the tape sideways.
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: /Añadir a la cinta/ }).click();
  const tape = page.locator('.ws-cinta');
  await tape.hover();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => tape.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

  // The star lights up, and a second click turns it off.
  const star = page.locator('.f-estrella');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'false');

  // Changing part keeps what the tape held in the part left, saved or not (author's report, 2026-11-23).
  await page.getByRole('tab', { name: 'Coro', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Coro', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.ws-celda')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Intro' }).click();
  await expect(page.locator('.ws-celda')).toHaveCount(8);
});

test('while the tape plays, the screen shows the chord that sounds', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  for (const symbol of ['Em7', 'Dm7']) {
    await useChord(page, symbol);
    await page.getByRole('button', { name: /Añadir a la cinta/ }).click();
  }
  await useChord(page, 'G');
  await page.locator('.ws-cinta-barra').getByRole('button', { name: /Reproducir/ }).click();
  await expect(page.getByTestId('chord')).toHaveText('Em7');
  await expect(page.locator('.ws-celda.sonando')).toHaveCount(1);
  await expect(page.getByTestId('chord')).toHaveText('Dm7', { timeout: 5000 });
});

test('a chord picked again sounds in the same register (no octave creep)', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  const litKeys = () => page.locator('.ws-piano .tecla.on').evaluateAll((keys) => keys.map((key) => key.getAttribute('aria-label')).join(','));
  await useChord(page, 'Em7');
  const first = await litKeys();
  await useChord(page, 'Dm(add9)');
  await useChord(page, 'Em7');
  expect(await litKeys()).toBe(first);
});

test('the home fits a short screen without scrolling, and the credits sit behind an icon', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await openLight(page);
  // Nothing on the page can scroll: no scrollable box holds more than it shows.
  const scrolls = await page.evaluate(() =>
    [document.scrollingElement!, ...document.querySelectorAll('*')].some(
      (el) => el.scrollHeight > el.clientHeight + 1 && (el === document.scrollingElement || /auto|scroll/.test(getComputedStyle(el).overflowY)),
    ),
  );
  expect(scrolls).toBe(false);
  const icon = page.getByRole('button', { name: 'Créditos y licencias' });
  await icon.click();
  await expect(page.getByRole('dialog', { name: 'Créditos y licencias' })).toContainText('Salamander');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(icon).toBeFocused();
});

test('a long chord name on the tape splits in two lines and is not cut', async ({ page }) => {
  await openLight(page);
  await openChords(page);
  for (const symbol of ['Am(add9)', 'Dm9']) {
    await useChord(page, symbol);
    await page.getByRole('button', { name: /Añadir a la cinta/ }).click();
  }
  const long = page.locator('.ws-celda-acorde').filter({ hasText: 'Am' });
  await expect(long.locator('.resto')).toHaveText('(add9)');
  await expect(page.locator('.ws-celda-acorde').filter({ hasText: 'Dm9' }).locator('.resto')).toHaveCount(0);
  const cut = await long.evaluate((el) => [...el.children].some((line) => line.scrollWidth > el.clientWidth + 1));
  expect(cut).toBe(false);
});

test('on a phone turned sideways the home fits and the station fills the screen', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await openLight(page);
  // The five strips side by side, each with its whole badge inside it, and nothing to scroll.
  const strips = await page.locator('.ligero-tira').evaluateAll((all) =>
    all.map((strip) => {
      const box = strip.getBoundingClientRect();
      const badge = strip.querySelector('.ligero-estado')!.getBoundingClientRect();
      return { top: Math.round(box.top), fits: badge.right <= box.right && badge.bottom <= box.bottom };
    }),
  );
  expect(new Set(strips.map((strip) => strip.top)).size).toBe(1);
  expect(strips.every((strip) => strip.fits)).toBe(true);
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight <= innerHeight)).toBe(true);
  await openChords(page);
  const stage = await page.locator('.f-escenario').boundingBox();
  expect(stage!.width).toBeGreaterThan(730);
  expect(stage!.height).toBeGreaterThan(250);
});
