import './semantics.js';

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MEMO_NAME = /^memos\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,34}[a-zA-Z0-9])?$/;
const TAG_NAME = /^[\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*$/u;
// Cancelling an action cannot dismiss an OS picker that is still awaiting
// its native response. Keep it exclusive until that response has settled.
let nativeImagePickerPending = false;

class ActionError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function inputText(value, label, maxLength) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > maxLength) {
    throw new ActionError('bad_args', `Enter ${label} of up to ${maxLength} characters.`);
  }
  return text;
}

function tagName(value) {
  const tag = inputText(value, 'a tag', 81).replace(/^#/, '');
  if (tag.length > 80 || !TAG_NAME.test(tag)) {
    throw new ActionError('bad_args', 'Enter a single valid Memos tag.');
  }
  return tag;
}

function checkCancellation(signal) {
  if (signal.aborted) throw new ActionError('cancelled', 'The Memos action was cancelled.');
}

async function sessionAccessToken(signal) {
  checkCancellation(signal);
  const cached = localStorage.getItem('memos_access_token');
  const expiresAt = Date.parse(localStorage.getItem('memos_token_expires_at') ?? '');
  if (cached && expiresAt > Date.now()) return cached;

  // Memos 26.11.3 already maintains its refresh cookie and in-memory token.
  // Reuse that flow when the persisted access token has expired. Load it only
  // when an action needs it, so handler registration doesn't wait for this bundle.
  const { z: currentAccessToken } = await import('../assets/AuthContext-DjHlql2l.js');
  checkCancellation(signal);
  const token = await currentAccessToken();
  checkCancellation(signal);
  if (!token) throw new ActionError('sign_in_required', 'Open Memos and sign in before using its actions.');
  return token;
}

async function memosApi(path, signal, body) {
  // Use the signed-in page session. Account credentials never pass through an action.
  const token = await sessionAccessToken(signal);

  const headers = { Authorization: `Bearer ${token}` };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
    redirect: 'error',
    signal,
  });

  if (response.status === 401) throw new ActionError('sign_in_required', 'Sign in to Memos and try again.');
  if (response.status === 403) throw new ActionError('permission_denied', 'Memos refused access to this note.');
  if (response.status === 404) throw new ActionError('not_found', 'Memos could not find this note.');
  if (!response.ok) throw new ActionError('memos_error', 'Memos could not complete the request.');
  return response.json();
}

async function currentUser(signal) {
  const { user } = await memosApi('/api/auth/me', signal);
  if (!user?.name) throw new ActionError('sign_in_required', 'Sign in to Memos and try again.');
  return user.name;
}

async function createTaggedMemo(args, call) {
  const content = inputText(args.content, 'memo text', 16384);
  const tag = tagName(args.tag);
  const result = await memosApi('/api/memos', call.signal, {
    content: `#${tag}\n\n${content}`,
    visibility: 'PRIVATE',
  });
  return { memo: result.name, tag };
}

async function searchMemos(args, call) {
  const keyword = args.keyword === undefined ? null : inputText(args.keyword, 'a keyword', 250);
  const tag = args.tag === undefined ? null : tagName(args.tag);
  if (!keyword && !tag) throw new ActionError('bad_args', 'Enter a keyword or tag to search Memos.');

  const user = await currentUser(call.signal);
  const conditions = ['parent == null', `creator == ${JSON.stringify(user)}`];
  if (keyword) conditions.push(`content.contains(${JSON.stringify(keyword)})`);
  if (tag) conditions.push(`${JSON.stringify(tag)} in tags`);
  const query = new URLSearchParams({ filter: conditions.join(' && '), pageSize: '10' });
  const result = await memosApi(`/api/memos?${query}`, call.signal);
  const memos = (result.memos ?? []).map((memo) => ({
    memo: memo.name,
    tags: (memo.tags ?? []).slice(0, 10),
    excerpt: (memo.snippet || memo.content || '').slice(0, 180),
  }));
  return { memos };
}

function pickImage(memo, signal) {
  if (signal.aborted) throw new ActionError('cancelled', 'Image selection was cancelled.');
  if (nativeImagePickerPending || document.getElementById('dopame-memos-image-picker')) {
    throw new ActionError('picker_busy', 'Close the previous image picker before trying again.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const dialog = document.createElement('dialog');
    dialog.id = 'dopame-memos-image-picker';
    dialog.setAttribute('aria-labelledby', 'dopame-memos-image-title');
    dialog.style.cssText = 'position:fixed;inset:0;margin:auto;max-width:min(28rem,90vw);padding:1.3rem;border:1px solid GrayText;border-radius:.75rem;background:Canvas;color:CanvasText;';

    const title = document.createElement('h2');
    title.id = 'dopame-memos-image-title';
    title.textContent = 'Attach an image';
    const label = document.createElement('p');
    label.textContent = `Choose a PNG or JPEG for ${memo}`;
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.textContent = 'Choose image';
    choose.style.marginRight = '1rem';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';

    function cleanup() {
      settled = true;
      signal.removeEventListener('abort', onCancel);
      dialog.remove();
    }

    function onCancel() {
      cleanup();
      resolve(null);
    }

    dialog.addEventListener('close', onCancel, { once: true });
    cancel.addEventListener('click', onCancel, { once: true });
    signal.addEventListener('abort', onCancel, { once: true });
    choose.addEventListener('click', async () => {
      choose.disabled = true;
      nativeImagePickerPending = true;
      try {
        // The native portal can close a file input without emitting a cancel event.
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: 'PNG or JPEG images', accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] } }],
          excludeAcceptAllOption: true,
        });
        if (settled || signal.aborted) return;
        const file = handle ? await handle.getFile() : null;
        cleanup();
        resolve(file);
      } catch (error) {
        if (error.name === 'AbortError') onCancel();
        else {
          cleanup();
          reject(new ActionError('picker_failed', 'Memos could not open or read the selected file.'));
        }
      } finally {
        nativeImagePickerPending = false;
      }
    }, { once: true });
    dialog.append(title, label, choose, cancel);
    document.body.append(dialog);
    dialog.showModal();
  });
}

function imageType(bytes) {
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  if (png.every((byte, index) => bytes[index] === byte)) return 'image/png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  throw new ActionError('invalid_image', 'Choose a PNG or JPEG image.');
}

async function decodeImage(bytes, type) {
  const preview = URL.createObjectURL(new Blob([bytes], { type }));
  try {
    const image = new Image();
    image.src = preview;
    await image.decode();
  } catch {
    throw new ActionError('invalid_image', 'Choose a readable PNG or JPEG image.');
  } finally {
    URL.revokeObjectURL(preview);
  }
}

function encodeBase64(bytes) {
  let text = '';
  for (let index = 0; index < bytes.length; index += 8192) {
    text += String.fromCharCode(...bytes.subarray(index, index + 8192));
  }
  return btoa(text);
}

async function attachMemoImage(args, call) {
  const memo = args.memo;
  if (typeof memo !== 'string' || !MEMO_NAME.test(memo)) {
    throw new ActionError('bad_args', 'Enter a memo reference returned by a Memos action.');
  }

  const user = await currentUser(call.signal);
  const target = await memosApi(`/api/${memo}`, call.signal);
  if (target.creator !== user) throw new ActionError('permission_denied', 'Choose a memo you own.');

  call.progress(0, 'Choose an image in the Memos window.');
  const file = await pickImage(memo, call.signal);
  if (!file || call.signal.aborted) throw new ActionError('cancelled', 'Image selection was cancelled.');
  if (!file.name || /^[ .]|[ .]$|[/\\]/.test(file.name)) {
    throw new ActionError('invalid_filename', 'Choose an image with a filename that starts and ends with a character other than a space or period. Do not use path separators.');
  }
  if (file.size > MAX_IMAGE_BYTES) throw new ActionError('image_too_large', 'Choose an image up to 4 MiB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  await decodeImage(bytes, type);
  if (await currentUser(call.signal) !== user) {
    throw new ActionError('session_changed', 'The signed-in Memos account changed. Choose the image again.');
  }

  call.progress(0.5, 'Attaching the image.');
  const attachment = await memosApi('/api/attachments', call.signal, {
    memo,
    filename: file.name,
    type,
    content: encodeBase64(bytes),
  });
  return { memo, attachment: attachment.name };
}

function registerAction(actions, name, handler) {
  actions.handle(name, async (args, call) => {
    try {
      return { ok: true, output: await handler(args, call) };
    } catch (error) {
      if (error instanceof ActionError) return { error: { code: error.code, message: error.message } };
      if (call.signal.aborted) return { error: { code: 'cancelled', message: 'The Memos action was cancelled.' } };
      return { error: { code: 'memos_error', message: 'Memos could not complete this action.' } };
    }
  });
}

// Standalone Memos web clients do not have the Dopame module.
void import('acde:actions').then(({ actions }) => {
  registerAction(actions, 'create_tagged_memo', createTaggedMemo);
  registerAction(actions, 'attach_memo_image', attachMemoImage);
  registerAction(actions, 'search_memos', searchMemos);
}, () => {});
