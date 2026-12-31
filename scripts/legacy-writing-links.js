// Les anciens signets de Minazac restent prioritaires sur le catalogue du studio.
(() => {
  function followLegacyBookmark() {
    if (['#revillage-tome-1', '#lym-tome-1'].includes(window.location.hash)) {
      window.location.replace('https://germainpoloudenny.github.io/Les-Yeux-de-Minazac/roman.html');
      return;
    }

    if (['https:', 'http:'].includes(window.location.protocol)) {
      const studio = document.querySelector('.writings-panel .paper-link[href^="https://versomundi.pages.dev/#"]');
      if (studio) window.location.replace(studio.href);
    }
  }

  followLegacyBookmark();
  window.addEventListener('hashchange', followLegacyBookmark);
})();
