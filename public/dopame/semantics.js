function nameEditors() {
  for (const editor of document.querySelectorAll('.memo-editor-content [contenteditable="true"]')) {
    if (!editor.hasAttribute('aria-label') && !editor.hasAttribute('aria-labelledby')) {
      editor.setAttribute('aria-label', 'Memo content');
    }
  }
}

nameEditors();
new MutationObserver(nameEditors).observe(document.documentElement, { childList: true, subtree: true });
