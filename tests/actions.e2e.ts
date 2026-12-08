import { expect, test } from 'acdev/test';
import { copyFile, writeFile } from 'node:fs/promises';

test('actions use the refreshable signed-in session and reject a signed-out session', async ({ app, acde }) => {
  if (!app) throw new Error('Memos window is missing');
  await app.getByRole('textbox', { name: 'Username', exact: true }).fill('session-action-test');
  await app.getByRole('textbox', { name: 'Password', exact: true }).fill('Temporary!SessionAction2026');
  await app.getByRole('button', { name: 'Create admin account' }).click();
  await app.getByRole('button', { name: 'Skip', exact: true }).click({ timeout: 20_000 });
  await expect(app.getByRole('button', { name: 'Account: session-action-test' })).toBeVisible();
  const created = await acde.action('memos', 'create_tagged_memo', { content: 'Refreshable session note', tag: 'session-action' });
  if (!('ok' in created) || !created.ok) throw new Error('Could not create the fixture memo');
  const { memo } = created.output as { memo: string };
  // Expire both the upstream in-memory token and its persisted copy. The real
  // refresh cookie from administrator sign-in remains available to Memos.
  await app.evaluate(`import(location.origin + '/assets/AuthContext-DjHlql2l.js').then(({kn}) => kn('expired-test-access-token', new Date(0)))`);
  const found = await acde.action('memos', 'search_memos', { keyword: 'Refreshable session note', tag: 'session-action' });
  expect('ok' in found && found.ok).toBe(true);
  if (!('ok' in found) || !found.ok) throw new Error('The active session could not refresh');
  expect((found.output as { memos: { memo: string }[] }).memos.some(row => row.memo === memo)).toBe(true);
  expect(await app.evaluate<boolean>(`Date.parse(localStorage.getItem('memos_token_expires_at') ?? '') > Date.now()`)).toBe(true);
  await app.getByRole('button', { name: 'Account: session-action-test' }).click();
  await app.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(app.getByRole('textbox', { name: 'Username', exact: true })).toBeVisible();
  const signedOut = await acde.action('memos', 'search_memos', { keyword: 'Refreshable session note' });
  expect('error' in signedOut && signedOut.error.code).toBe('sign_in_required');
});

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
