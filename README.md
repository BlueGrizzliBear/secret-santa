# 🎄 Secret Santa — Noël 2026

Une petite page pour le Secret Santa d'un groupe d'amis : chacun entre son
code, fait tourner une boule de Noël, et découvre la personne qu'il gâte.

Fait pour un Noël entre amis, sur le modèle de l'app
[Halloween](https://github.com/BlueGrizzliBear/halloween). Rien de sérieux,
mais ça marche.

**[Voir la page](https://bluegrizzlibear.github.io/secret-santa/)** *(réservée aux participants)*

![Aperçu](docs/og.png)

## Comment ça marche

Un Google Sheet sert de base de données. Un script Apps Script sert la page
et écrit dans la feuille. Pas de serveur à tenir, pas de compte à créer.

- **On tire à sa première visite**, dans le chapeau, jamais son propre nom.
  Chaque tirage vérifie que les suivants auront toujours une solution : le
  dernier à passer ne se retrouve jamais seul face à son propre nom.
- **Entre familles, autant que possible.** Chaque tirage garde le moins
  possible de cadeaux dans une même famille : on finit aussi bien que si tout
  le monde avait tiré d'un coup. Quand c'est inévitable, un cadeau en famille
  passe quand même : personne n'est bloqué. La famille ne s'affiche nulle
  part, ni sur la page ni dans le Super Admin.
- **Un seul changement chacun.** L'ancienne personne retourne dans le
  chapeau et on en tire une autre. Si tout le monde a déjà tiré, on échange
  avec quelqu'un qui attend aussi ; sinon on entre dans la file d'attente,
  en gardant sa personne jusqu'au prochain qui change.
- **Personne ne voit qui gâte qui.** Le serveur n'envoie à chacun que sa
  propre personne, plus la liste des prénoms pour la boule. Le Super Admin
  voit les codes et qui a ouvert la page, jamais les tirages : lui aussi a
  droit à la surprise.
- **Le Super Admin** remélange une sélection d'au moins trois personnes
  (personne ne retombe sur la même, ni sur soi), ou réinitialise tout. Le
  sucre d'orge, sur la ligne de quelqu'un qui a tiré, le remet à zéro (deux
  clics) : tirage, changement et première visite effacés, il retire à sa
  prochaine visite. Si tous les autres ont déjà tiré, il retombe sur la même
  personne, seul nom libre : pour lui en donner une autre, le remélanger.
- **La boule** est dessinée en WebGL2. Sans WebGL2, la page passe à un
  paquet à ouvrir, puis au prénom en lettres d'or.

## Le contenu

| | |
|---|---|
| `Tirage.gs` | Les règles du tirage, pures : chapeau, changement, échange, remélange |
| `Code.gs` | La page web, son API et la lecture-écriture de la feuille |
| `Admin.gs` | Le menu 🎄 Noël du classeur et le Super Admin |
| `Index.html` · `Stylesheet.html` · `JavaScript.html` | La page |
| `Boule.html` | La boule de Noël en 3D |
| `tests/` | Des tests qui tournent hors ligne, sans toucher à Google |
| `tools/` | Un aperçu local et la copie des fichiers vers Apps Script |
| `docs/` | La page vitrine (GitHub Pages) qui héberge l'app en iframe |

## Essayer sans rien installer

```bash
node tools/build-preview.js && open tools/apercu.html
```

Ça génère une copie de l'app qui tourne entièrement dans le navigateur, avec
le vrai code serveur et un faux classeur. La commande affiche les codes des
participants de démonstration et le mot de passe du Super Admin. Ajouter
`?neuf` à l'adresse repart d'un tirage vierge.

```bash
node tests/run-tests.js
```

## Le mettre en ligne

1. **Le classeur.** Créer un Google Sheet, puis **Extensions ▸ Apps Script**.
2. **Le code.** Lancer `./tools/copier.sh` : il copie chaque fichier dans le
   presse-papiers, un par un, et dit où le coller (bouton **+** ▸ Script pour
   un `.gs`, HTML pour un `.html`). Le `Code.gs` d'origine se remplace en
   entier. Pour `appsscript.json` : **Paramètres du projet ▸ Afficher le
   fichier manifeste « appsscript.json » dans l'éditeur**. Enregistrer.
3. **Le menu.** Recharger le classeur : un menu **🎄 Noël** apparaît.
   - **1. Installer les onglets** : Google demande une autorisation la
     première fois. Si « Google n'a pas validé cette application »
     s'affiche : **Paramètres avancés ▸ Accéder au projet**. C'est ton
     propre script.
   - **2. Ajouter des participants** : les prénoms séparés par des virgules.
     Chacun reçoit un code à 4 chiffres.
   - **Les familles** : dans l'onglet Participants, taper la famille de
     chacun dans la colonne **Famille**. Le même mot pour une même famille ;
     majuscules et accents ne comptent pas ; vide, on n'est de la famille de
     personne.
   - **3. Définir le mot de passe Super Admin** : 8 caractères minimum. Il
     vit dans les propriétés du script, jamais dans le code.
4. **L'application web.** Dans Apps Script : **Déployer ▸ Nouveau
   déploiement ▸ ⚙️ ▸ Application Web**, exécuter en tant que **Moi**, accès
   **Tout le monde**. Copier l'URL qui finit par `/exec`.
5. **La vitrine.** Coller cette URL dans `docs/index.html` (la variable `APP`,
   seul endroit où elle est écrite), pousser, puis sur GitHub : **Settings ▸
   Pages ▸ Deploy from a branch ▸ `main` ▸ `/docs`**. Le lien à partager
   devient `https://bluegrizzlibear.github.io/secret-santa/`.
6. **Les invitations.** Menu 🎄 Noël ▸ **Afficher la liste à distribuer** :
   à chacun le lien et son code.

> Après chaque modification du code : **Déployer ▸ Gérer les déploiements ▸
> ✏️ ▸ Version : Nouvelle version**. Sinon l'URL continue de servir
> l'ancienne.

## Ce qu'il faut savoir

- **Les codes à 4 chiffres** évitent qu'on ouvre la page d'un autre par jeu.
  Ce n'est pas de la sécurité, c'est un Noël entre amis.
- **L'organisateur peut tricher** : propriétaire du classeur, il peut
  afficher l'onglet caché *Tirages*. L'app, elle, ne le montre jamais.
- **Les prénoms ne sont jamais dans ce dépôt.** Ils sont tapés dans le
  classeur ; l'aperçu et les tests utilisent des prénoms inventés.
- **Quelqu'un ajouté après que tout le monde a tiré** reste seul face à son
  propre nom : le remélanger avec deux autres depuis le Super Admin.
- **Remplir les familles après des tirages** ne change pas ceux déjà faits :
  « Tout réinitialiser » depuis le Super Admin, et chacun retire à sa
  prochaine visite.
- **Renommer ou retirer quelqu'un après le tirage** bloque la page : le
  Super Admin dit quoi réparer, et « Tout réinitialiser » repart de zéro.

---

Fait avec ♥ par [BlueGrizzliBear](https://github.com/BlueGrizzliBear)
