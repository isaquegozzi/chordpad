import { expect, test } from '@playwright/test';

test.describe('ChordPad end-to-end flows', () => {
  test('renders seeded demo song, transposes with enharmonic accuracy, and applies Capo', async ({
    page,
  }) => {
    await page.goto('/');

    // Wait for initial seeded library and preview
    const preview = page.getByTestId('sheet-preview');
    await expect(preview).toBeVisible();

    // Select "Luz da Manhã" (key: G)
    await page.getByRole('button', { name: /Luz da Manhã/i }).click();
    await expect(preview).toContainText('G7M');
    await expect(preview).toContainText('D/F#');

    // Transpose down 2 semitones: G -> F (must spell Bb / F / C/E, never A#)
    const downBtn = page.getByRole('button', { name: 'Transpose down 1 semitone' });
    await downBtn.click();
    await downBtn.click();

    await expect(page.getByTestId('key-selector-btn')).toContainText('F');
    await expect(preview).toContainText('F7M');
    await expect(preview).toContainText('C/E');
    await expect(preview).toContainText('Bb7M(9)');

    // Select "Estrada Aberta" (key: Bb, default capo 3 -> G shapes)
    await page.getByRole('button', { name: /Estrada Aberta/i }).click();
    await expect(page.getByTestId('capo-selector-btn')).toContainText('3');
    await expect(preview).toContainText('G');
    await expect(preview).toContainText('D/F#');
    await expect(preview).toContainText('Em7');
  });

  test('detects pasted plain-text chords over lyrics and converts cleanly to ChordPro', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /Nova música/i }).click();
    const editor = page.getByTestId('chordpro-editor');
    await editor.fill(
      `Tom: G\n\n[Verso 1]\nG              D/F#\nQuando o vento sopra forte\nEm7             C9\nEm todo tempo o som vai ficar`,
    );

    // Banner appears for plain-text chord-over-lyrics
    const convertBtn = page.getByTestId('convert-chordpro-btn');
    await expect(convertBtn).toBeVisible();
    await convertBtn.click();

    // Converted into ChordPro and "Em todo tempo..." was NOT misclassified as a chord line
    const value = await editor.inputValue();
    expect(value).toContain('[G]Quando o vento [D/F#]sopra forte');
    expect(value).toContain('[Em7]Em todo tempo o [C9]som vai ficar');
  });

  test('launches Setlist Stage Mode and supports keyboard/pedal shortcuts + auto-scroll', async ({
    page,
  }) => {
    await page.goto('/');

    // Switch to Setlists tab and open the seeded demo setlist
    await page.getByRole('button', { name: /Repertórios/i }).click();
    await expect(page.getByTestId('setlist-name-input')).toHaveValue(/Ensaio Acústico/i);

    await page.getByTestId('launch-setlist-stage-btn').click();

    const overlay = page.getByTestId('stage-mode-overlay');
    await expect(overlay).toBeVisible();
    await expect(page.getByTestId('stage-song-title')).toHaveText('Luz da Manhã');

    // Keyboard next song (ArrowRight / N)
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('stage-song-title')).toHaveText('Estrada Aberta');

    // Keyboard next song again -> Amazing Grace with setlist key override F!
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('stage-song-title')).toHaveText('Amazing Grace');
    await expect(overlay).toContainText('F');
    await expect(overlay).toContainText('Bb');

    // Toggle Auto-Scroll via Space shortcut
    const autoScrollBtn = page.getByTestId('stage-autoscroll-toggle');
    await expect(autoScrollBtn).toContainText(/Iniciar|Start/);
    await page.keyboard.press('Space');
    await expect(autoScrollBtn).toContainText(/Pausar|Pause/);

    // Exit Stage Mode via Escape
    await page.keyboard.press('Escape');
    await expect(overlay).toBeHidden();
  });

  test('shares a song via compressed #s= URL, imports it, and persists offline in IndexedDB across reloads', async ({
    page,
  }) => {
    await page.goto('/');

    // Open Share modal for active song and grab compressed URL
    await page.getByRole('button', { name: /Compartilhar|Share/i }).first().click();
    const shareInput = page.getByTestId('share-url-input');
    const shareUrl = await shareInput.inputValue();
    expect(shareUrl).toContain('#s=');

    // Open shared link in a clean navigation
    const hash = new URL(shareUrl).hash;
    await page.goto(`/${hash}`);

    const sharedView = page.getByTestId('shared-preview-view');
    await expect(sharedView).toBeVisible();

    // Save shared song to local IndexedDB library
    await page.getByTestId('save-shared-btn').click();
    await expect(sharedView).toBeHidden();

    // Rename saved song to a unique title and reload to confirm IndexedDB persistence
    const titleInput = page.getByLabel(/Título da música|Song title/i);
    await titleInput.fill('Cifra Offline Persistida');
    await page.waitForTimeout(300);

    await page.reload();
    await expect(page.getByRole('button', { name: /Cifra Offline Persistida/i })).toBeVisible();
  });

  test('opens clean Print / PDF preview modal', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /PDF \/ Imprimir|PDF \/ Print/i }).first().click();
    const paper = page.getByTestId('print-preview-paper');
    await expect(paper).toBeVisible();
    await expect(paper).toContainText('Estrada Aberta');
    await expect(paper).toContainText('Capo 3 (G)');
  });
});
