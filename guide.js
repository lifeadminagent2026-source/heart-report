// If the shortcut was given this page's address by mistake, pass the messages on to the app.
if (location.href.includes('#')) location.replace('./' + (location.hash || '#'));
const u = new URL('./', location.href).href + '#';
document.getElementById('u').textContent = u;
document.getElementById('cp').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText(u); e.target.textContent = 'کپی شد'; } catch (x) { getSelection().selectAllChildren(document.getElementById('u')); }
});
