import { expect, test } from 'acdev/test';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const samplePng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOQSPgPAAILAXj2lH/NAAAAAElFTkSuQmCC',
  'base64',
);
const username = 'acceptance-test';
const password = 'DisposableAcceptance42!';

test('sets up Memos and completes the memo, image, tag and search workflow twice', async ({ app, acde, home }) => {
  if (!app) throw new Error('Memos window did not open');

  await expect(app.getByRole('heading', { name: 'Set up your instance' })).toBeVisible();
  const usernameField = app.getByRole('textbox', { name: 'Username', exact: true });
  const passwordField = app.getByRole('textbox', { name: 'Password', exact: true });
  await usernameField.fill(username);
  await passwordField.fill(password);
  await app.getByRole('button', { name: 'Create admin account', exact: true }).click();
  await app.getByRole('button', { name: 'Skip', exact: true }).click({ timeout: 20_000 });
  const account = app.getByRole('button', { name: `Account: ${username}` });
  await expect(account).toBeVisible();

  const editor = app.getByRole('textbox', { name: 'Memo content', exact: true });
  const save = app.getByRole('button', { name: 'Save', exact: true });
  const control = app.getByText('An unrelated control memo', { exact: true });
  const removeFilter = app.getByRole('button', { name: 'Remove filter', exact: true });
  await editor.fill('An unrelated control memo #otherlabel');
  await save.click();
  await expect(control).toBeVisible();

  const rounds = ['Alpha', 'Beta'];
  for (const [index, keyword] of rounds.entries()) {
    const noteText = `${keyword} acceptance entry`;
    const note = app.getByText(noteText, { exact: true });
    const imageName = `${keyword.toLowerCase()}-acceptance.png`;
    const imagePath = join(home, imageName);
    await writeFile(imagePath, samplePng);

    await editor.fill(`${noteText} #starhunter`);
    await app.getByRole('button', { name: 'Add', exact: true }).click();
    await acde.chooseFiles([imagePath]);
    await app.getByRole('menuitem', { name: 'Add attachment', exact: true }).click();
    await expect(app.getByRole('button', { name: `Preview ${imageName}`, exact: true })).toBeVisible();
    await save.click();
    await expect(note).toBeVisible();

    const image = app.getByAltText(imageName, { exact: true });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);

    await app.getByRole('button', { name: new RegExp(`^#starhunter, ${index + 1} memos?$`) }).click();
    await expect(removeFilter).toHaveCount(1);
    await expect(control).not.toBeVisible();
    for (const savedKeyword of rounds.slice(0, index + 1)) {
      await expect(app.getByText(`${savedKeyword} acceptance entry`, { exact: true })).toBeVisible();
    }

    await app.getByRole('button', { name: 'Search', exact: true }).click();
    const search = app.getByRole('dialog', { name: 'Search', exact: true });
    await search.getByRole('textbox', { name: 'Search Memos', exact: true }).fill(keyword.toLowerCase());
    await search.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(removeFilter).toHaveCount(2);
    await expect(note).toBeVisible();
    if (index > 0) {
      await expect(app.getByText('Alpha acceptance entry', { exact: true })).not.toBeVisible();
    }

    await removeFilter.first().click();
    await removeFilter.click();
    await expect(removeFilter).toHaveCount(0);
    await expect(control).toBeVisible();
  }

  await account.click();
  await app.getByRole('button', { name: 'Sign out', exact: true }).click();
  await usernameField.fill(username);
  await passwordField.fill(password);
  await app.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(account).toBeVisible();
  for (const keyword of rounds) {
    await expect(app.getByText(`${keyword} acceptance entry`, { exact: true })).toBeVisible();
    const savedImage = app.getByAltText(`${keyword.toLowerCase()}-acceptance.png`, { exact: true });
    await expect(savedImage).toBeVisible();
    await expect.poll(() => savedImage.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);
  }
});
