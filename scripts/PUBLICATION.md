# Publication des écrits

Les données du tome publié proviennent exclusivement de l’ouvrage Écrire dont
`.ecritoire-name.json` porte `publicationId: les-esclaves-tome-1`. Un renommage du
dossier, du livre ou de la saga ne change pas cet identifiant.

`sync_writing.py` lit le titre et le numéro de tome via les métadonnées canoniques
d’Écrire, le résumé depuis `text/input/4eme_de_couverture.txt`, la couverture et le
manuscrit complet. Il génère le PDF depuis ce manuscrit, sans réassembler ni
modifier le texte de l’auteur. Les exports PDF et EPUB utilisent les frontières
de sections de l’éditeur. Les anciennes URL publiques sont conservées pour les liens existants.

Sur l’accueil du portfolio, « Studio Verso Mundi » est l’unique entrée vers les
œuvres. Sur le Web, `scripts/legacy-writing-links.js` redirige l’ancienne adresse
`ecrits.html` vers la fiche du tome sur Verso Mundi en suivant le lien de la page.
Ce lien reste accessible sans JavaScript.

Conserver `ecrits.html` pour la consultation locale, la synchronisation et
l’export du studio. Écrire y actualise uniquement la version du script de données.
L’extrait `nul-n-ecrira-ma-fin.html`, ses ancres et le PDF gardent leurs adresses.

[Verso Mundi](https://versomundi.pages.dev/#les-yeux-de-minazac) présente le jeu
Les Yeux de Minazac. Le portfolio conserve son affiche `img/lym-poster.png` pour
l’export du studio. Seul le site du jeu présente le roman. Les anciens signets
du roman y renvoient toujours.

À l’ouverture d’Écrire, le client de bureau lance une vérification toutes les
30 secondes. Après stabilisation des fichiers, le PDF et les données modifiés
sont publiés automatiquement sur `origin/main` du portfolio. GitHub Pages doit
ensuite terminer son déploiement : ce n’est pas une diffusion instantanée.
Le manuscrit privé et les autres changements Git ne sont jamais indexés.

Une erreur réseau, des changements indexés, une modification manuelle des
fichiers du tome ou une branche divergente suspendent la publication et sont
signalés dans les journaux du gestionnaire et dans `.publication-state.json`
(non versionné). Les modifications locales non indexées en dehors des fichiers
du tome sont conservées et la publication se poursuit. Une nouvelle tentative a
lieu au passage suivant après un échec. Ne pas considérer l’état `generated`
comme une publication.

Commandes manuelles :

```powershell
py -3 scripts/sync_writing.py           # génère localement seulement
py -3 scripts/sync_writing.py --check   # vérifie, sans modification
py -3 scripts/sync_writing.py --publish # génère si nécessaire puis publie
```
