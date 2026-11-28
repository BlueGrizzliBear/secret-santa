#!/bin/bash
# Copie les fichiers du projet dans le presse-papiers, un par un.
#   ./tools/copier.sh
# À chaque étape : colle dans l'éditeur Apps Script, puis appuie sur Entrée.

cd "$(dirname "$0")/.." || exit 1

etape() {
  local fichier="$1" nom="$2" type="$3"
  [ -f "$fichier" ] || { printf '\n\033[1;31m✗ %s introuvable\033[0m\n' "$fichier"; exit 1; }
  printf '\n\033[1;33m▸ %s\033[0m  (fichier « %s », type %s)\n' "$fichier" "$nom" "$type"
  pbcopy < "$fichier"
  printf '  ✓ copié dans le presse-papiers — colle-le, puis Entrée pour la suite…'
  read -r
}

printf '\033[1m🎄 Copie des fichiers vers Apps Script\033[0m\n'
printf 'Dans l'"'"'éditeur : bouton + ▸ Script (pour .gs) ou HTML (pour .html).\n'
printf 'Tape le nom SANS extension : Apps Script l'"'"'ajoute tout seul.\n'

etape Code.gs            Code        Script
etape Tirage.gs          Tirage      Script
etape Admin.gs           Admin       Script
etape Index.html         Index       HTML
etape Stylesheet.html    Stylesheet  HTML
etape Boule.html         Boule       HTML
etape JavaScript.html    JavaScript  HTML
etape appsscript.json    appsscript  "manifeste (Paramètres du projet ▸ afficher « appsscript.json »)"

printf '\n\033[1;32m✓ Tous les fichiers ont été copiés.\033[0m\n'
printf 'Enregistre (Cmd+S), puis recharge le Google Sheet pour voir le menu 🎄 Noël.\n\n'
