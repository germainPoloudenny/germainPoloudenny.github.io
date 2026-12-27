// Keep existing bookmarks and the local reader available alongside the studio.
(() => {
  const link = document.createElement('a');
  link.className = 'paper-link';
  link.textContent = 'Romans sur Verso Mundi';

  function updateDestination() {
    if (window.location.hash === '#revillage-tome-1') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#lym-tome-1');
    }
    const novel = window.location.hash === '#lym-tome-1' ? 'lym-tome-1' : 'les-esclaves-tome-1';
    link.href = 'https://versomundi.pages.dev/#' + novel;
  }

  updateDestination();
  document.querySelector('.writings-panel .panel-header').append(link);
  window.addEventListener('hashchange', updateDestination);
})();
