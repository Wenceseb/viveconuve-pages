export function setupRecoveryView(form) {
  const panel = form.querySelector('#recovery-panel'),
    button = form.querySelector('#recovery-expand');
  const anchor = document.createComment('recovery panel');
  panel.before(anchor);
  const dialog = document.createElement('dialog');
  dialog.id = 'recovery-dialog';
  dialog.setAttribute('aria-labelledby', 'recovery-dialog-title');
  dialog.innerHTML =
    '<header class="recovery-dialog-head"><h2 id="recovery-dialog-title">Recuperación en pantalla completa</h2><button type="button" id="recovery-close">Volver al test</button></header>';
  form.append(dialog);
  button.addEventListener('click', () => {
    dialog.append(panel);
    dialog.showModal();
  });
  dialog.querySelector('#recovery-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    anchor.after(panel);
    button.focus();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
  });
}
