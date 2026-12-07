import { expect, test } from 'acdev/test';
import { copyFile, writeFile } from 'node:fs/promises';

test('creates and searches a memo, then validates image cancellation and upload', async ({ app, acde, home }) => {
  if (!app) throw new Error('Memos window is missing');
  await app.getByRole('textbox', { name: 'Username', exact: true }).fill('image-action-test');
  await app.getByRole('textbox', { name: 'Password', exact: true }).fill('Temporary!ImageAction2026');
  await app.getByRole('button', { name: 'Create admin account' }).click();
  await app.getByRole('button', { name: 'Skip', exact: true }).click({ timeout: 20_000 });
  await expect(app.getByRole('button', { name: 'Account: image-action-test' })).toBeVisible();

  const created = await acde.action('memos', 'create_tagged_memo', {
    content: 'Image action test',
    tag: 'image-action',
  });
  if (!('ok' in created) || !created.ok) throw new Error('Memos could not create the fixture memo');
  const { memo } = created.output as { memo: string };
  const found = await acde.action('memos', 'search_memos', { keyword: 'Image action test', tag: 'image-action' });
  if (!('ok' in found) || !found.ok) throw new Error('Memos could not search for the fixture memo');
  expect((found.output as { memos: { memo: string }[] }).memos.some(row => row.memo === memo)).toBe(true);
  const dialog = app.getByRole('dialog', { name: 'Attach an image' });
  const picker = dialog.getByRole('button', { name: 'Choose image', exact: true });

  async function chooseImage(path: string | null) {
    const result = acde.action('memos', 'attach_memo_image', { memo });
    await expect(dialog).toBeVisible();
    await acde.chooseFiles(path === null ? null : [path]);
    await picker.click();
    await expect(dialog).not.toBeVisible();
    return result;
  }

  const cancelled = await chooseImage(null);
  expect('error' in cancelled && cancelled.error.code).toBe('cancelled');

  const truncated = `${home}/truncated.png`;
  await writeFile(truncated, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const rejected = await chooseImage(truncated);
  expect('error' in rejected && rejected.error.code).toBe('invalid_image');

  const valid = `${home}/action-proof.png`;
  await copyFile(new URL('../public/apple-touch-icon.png', import.meta.url), valid);
  const attached = await chooseImage(valid);
  expect('ok' in attached && attached.ok).toBe(true);
  await expect.poll(() => app.getByAltText('action-proof.png').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(180);
});
