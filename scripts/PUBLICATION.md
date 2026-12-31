# Publication des écrits

Les données du tome publié proviennent exclusivement de l’ouvrage Écrire dont
`.ecritoire-name.json` porte `publicationId: les-esclaves-tome-1`. Un renommage du
dossier, du livre ou de la saga ne change pas cet identifiant.

`sync_writing.py` lit le titre et le numéro de tome via les métadonnées canoniques
d’Écrire, le genre, le résumé depuis `text/input/4eme_de_couverture.txt` et la
couverture. Seules ces informations publiques déclenchent une mise à jour.
Le manuscrit et les éditions intégrales PDF et EPUB restent dans l’espace privé.

Sur l’accueil du portfolio, « Studio Verso Mundi » est l’unique entrée vers les
œuvres. Sur le Web, `scripts/legacy-writing-links.js` redirige l’ancienne adresse
`ecrits.html` vers la fiche du tome sur Verso Mundi en suivant le lien de la page.
Ce lien reste accessible sans JavaScript.

Conserver `ecrits.html` pour la consultation locale, la synchronisation et
l’export du studio. Écrire y actualise uniquement la version du script de données.
L’extrait `nul-n-ecrira-ma-fin.html#prologue` donne accès aux deux premiers
chapitres. L’ancre `#suite` mène à une demande de prélecture par e-mail.
Après accord, l’auteur envoie l’EPUB en privé. L’ancienne adresse du PDF
doit rester indisponible sur le portfolio et sur Verso Mundi.

[Verso Mundi](https://versomundi.pages.dev/les-yeux-de-minazac/) présente le jeu
Les Yeux de Minazac. Le portfolio conserve son affiche `img/lym-poster.png` pour
l’export du studio. Les anciens signets `ecrits.html#revillage-tome-1` et
`ecrits.html#lym-tome-1` renvoient directement à la [présentation du roman](https://germainpoloudenny.github.io/Les-Yeux-de-Minazac/roman.html)
sur le site du jeu. Après modification de `legacy-writing-links.js`, actualiser
sa version dans `ecrits.html` avec les 12 premiers caractères de son SHA-256.

À l’ouverture d’Écrire, le client de bureau lance une vérification toutes les
30 secondes. Après stabilisation des fichiers, la fiche et sa couverture
sont publiées automatiquement sur `origin/main` du portfolio. GitHub Pages
termine ensuite son déploiement. La publication sur Verso Mundi reste manuelle.

Une édition du roman retrouvée sur le site, une erreur réseau, des changements
indexés, une modification manuelle des fichiers du tome ou du script de
synchronisation et une branche divergente suspendent la publication et sont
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
