// Les anciens signets renvoient à la présentation du projet.
(() => {
  function followLegacyBookmark() {
    if (['#revillage-tome-1', '#lym-tome-1'].includes(window.location.hash)) {
      window.location.replace('https://germainpoloudenny.github.io/Les-Yeux-de-Minazac/');
    }
  }

  followLegacyBookmark();
  window.addEventListener('hashchange', followLegacyBookmark);
})();
