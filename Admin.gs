/**
 * L'organisateur : le menu « 🎄 Noël » du classeur, et le Super Admin de la
 * page web.
 *
 * Le mot de passe du Super Admin vit dans les propriétés du script, jamais
 * dans le code : il n'apparaît ni dans ce fichier, ni dans le dépôt Git, ni
 * dans le HTML envoyé au navigateur.
 */

const CLE_MOT_DE_PASSE = 'MOT_DE_PASSE_ADMIN';
const LONGUEUR_MOT_DE_PASSE = 8;

/* ══════════════════════════════════════════════════════════════════════════
 *  1. LE MENU DU CLASSEUR
 * ══════════════════════════════════════════════════════════════════════════ */

function onOpen() {
  SpreadsheetApp.getUi()
      .createMenu('🎄 Noël')
      .addItem('1. Installer les onglets', 'installer')
      .addItem('2. Ajouter des participants', 'ajouterParticipants')
      .addItem('3. Définir le mot de passe Super Admin', 'definirMotDePasse')
      .addSeparator()
      .addItem('Générer les codes manquants', 'genererLesCodes')
      .addItem('Afficher la liste à distribuer', 'afficherLaListe')
      .addItem('Tout réinitialiser', 'reinitialiserTout')
      .addToUi();
}

/** Crée les onglets Participants et Tirages (caché). Sans risque si on le relance. */
function installer() {
  const ss = classeur_();
  let p = ss.getSheetByName(ONGLET_PARTICIPANTS);
  if (!p) {
    // Un classeur neuf n'a qu'une feuille vide : on la reprend plutôt que de la laisser traîner.
    const seule = ss.getSheets().length === 1 ? ss.getSheets()[0] : null;
    p = seule && seule.getLastRow() === 0 && seule.getName() !== ONGLET_TIRAGES
        ? seule.setName(ONGLET_PARTICIPANTS)
        : ss.insertSheet(ONGLET_PARTICIPANTS);
  }
  entete_(p, COLONNES_PARTICIPANTS, [180, 80, 150, 140]);
  p.getRange(2, 2, 200, 1).setNumberFormat('@');   // les codes restent du texte

  const t = ss.getSheetByName(ONGLET_TIRAGES) || ss.insertSheet(ONGLET_TIRAGES);
  entete_(t, COLONNES_TIRAGES, [150, 150, 90, 150, 110, 90, 150]);
  t.hideSheet();   // pour ne pas tomber dessus par mégarde : c'est le secret de tout le monde

  ss.toast('Ajoute les participants (menu 🎄 Noël ▸ 2), puis définis le mot de passe (▸ 3).',
           '🎄 Onglets prêts', 8);
}

function entete_(o, colonnes, largeurs) {
  o.getRange(1, 1, 1, colonnes.length).setValues([colonnes])
      .setFontWeight('bold').setBackground('#0e5534').setFontColor('#fffaf2');
  o.setFrozenRows(1);
  largeurs.forEach((l, i) => o.setColumnWidth(i + 1, l));
}

/**
 * Ajoute les prénoms collés dans l'invite, avec un code chacun. Ceux déjà sur
 * la liste sont ignorés ; les codes existants ne sont jamais touchés.
 */
function ajouterParticipants() {
  const ui = SpreadsheetApp.getUi();
  const rep = ui.prompt('Ajouter des participants',
      'Les prénoms, séparés par des virgules (ex. Alice, Bruno, Camille).\n' +
      'Deux personnes au même prénom : ajoute une initiale (Léa B., Léa M.).',
      ui.ButtonSet.OK_CANCEL);
  if (rep.getSelectedButton() !== ui.Button.OK) return;

  const deja = {}, codes = {};
  lireParticipants_().forEach(p => { deja[cle_(p.nom)] = true; if (p.code) codes[p.code] = true; });
  const o = onglet_(ONGLET_PARTICIPANTS);
  const refuses = [];
  let ajoutes = 0;
  rep.getResponseText().split(/[,;\n]/).map(s => s.trim()).filter(Boolean).forEach(nom => {
    if (!/\p{L}/u.test(nom) || nom.length > 40) { refuses.push(nom); return; }
    if (deja[cle_(nom)]) return;
    deja[cle_(nom)] = true;
    o.appendRow([nom, nouveauCode_(codes), '']);
    ajoutes++;
  });
  SpreadsheetApp.flush();
  ui.alert(ajoutes + ' participant(s) ajouté(s).' +
           (refuses.length ? '\nIgnorés (pas un prénom, ou plus de 40 caractères) : ' + refuses.join(', ') : ''));
}

/** Donne un code à qui n'en a pas (un prénom tapé à la main dans la feuille). */
function genererLesCodes() {
  const o = onglet_(ONGLET_PARTICIPANTS), n = o.getLastRow();
  if (n < 2) { SpreadsheetApp.getUi().alert('Ajoute d\'abord des participants.'); return; }
  const plage = o.getRange(2, 1, n - 1, 2), valeurs = plage.getValues(), pris = {};
  valeurs.forEach(r => { if (texte_(r[1])) pris[texte_(r[1])] = true; });
  let crees = 0;
  valeurs.forEach(r => {
    if (!texte_(r[0]) || texte_(r[1])) return;
    r[1] = nouveauCode_(pris);
    crees++;
  });
  plage.setValues(valeurs);
  classeur_().toast(crees + ' code(s) généré(s).', '🎄 Codes', 5);
}

function afficherLaListe() {
  const p = lireParticipants_();
  SpreadsheetApp.getUi().alert(p.length
      ? 'Codes à envoyer\n\n' + p.map(x => x.nom + ' — ' + (x.code || '⚠️ pas de code')).join('\n')
      : 'Aucun participant pour l\'instant.');
}

function reinitialiserTout() {
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('Tout réinitialiser ?',
      'Efface tous les tirages et les changements. Chacun retire au prochain passage. ' +
      'Les participants et leurs codes restent.', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  effacerTirages_();
  classeur_().toast('Tout est effacé. Chacun retire au prochain passage.', '🎄 Remise à zéro', 6);
}

function effacerTirages_() {
  const o = onglet_(ONGLET_TIRAGES), n = o.getLastRow();
  if (n > 1) o.getRange(2, 1, n - 1, COLONNES_TIRAGES.length).clearContent();
}

function definirMotDePasse() {
  const ui = SpreadsheetApp.getUi();
  const rep = ui.prompt('Mot de passe Super Admin',
      'Il ouvre le Super Admin depuis la page web. ' + LONGUEUR_MOT_DE_PASSE + ' caractères minimum.',
      ui.ButtonSet.OK_CANCEL);
  if (rep.getSelectedButton() !== ui.Button.OK) return;
  const mdp = rep.getResponseText().trim();
  if (mdp.length < LONGUEUR_MOT_DE_PASSE) {
    ui.alert('Trop court : ' + LONGUEUR_MOT_DE_PASSE + ' caractères minimum. Rien n\'a été enregistré.');
    return;
  }
  PropertiesService.getScriptProperties().setProperty(CLE_MOT_DE_PASSE, mdp);
  ui.alert('Mot de passe enregistré. Il n\'apparaît nulle part dans le code.');
}

/* ══════════════════════════════════════════════════════════════════════════
 *  2. LE SUPER ADMIN (appelé depuis la page web)
 *     Il voit les codes et qui a ouvert la page. Jamais qui gâte qui : c'est
 *     aussi un participant.
 * ══════════════════════════════════════════════════════════════════════════ */

function verifierMotDePasse_(motDePasse) {
  const attendu = PropertiesService.getScriptProperties().getProperty(CLE_MOT_DE_PASSE);
  if (!attendu) refuser_('Pas encore de mot de passe : menu 🎄 Noël ▸ « Définir le mot de passe Super Admin ».');
  if (String(motDePasse || '') !== attendu) {
    Utilities.sleep(1500);   // freine qui essaierait au hasard
    refuser_('Mot de passe incorrect.');
  }
}

/** Le mot de passe est vérifié avant le verrou : un essai raté ne fait pas attendre les autres. */
function commeAdmin_(req, fn) {
  try { verifierMotDePasse_(req && req.motDePasse); } catch (e) {
    if (e.refus) return echec_(e.message);
    throw e;
  }
  return sousVerrou_(fn);
}

function adminEtat(req) {
  return commeAdmin_(req, panneau_);
}

/** Remélange les personnes cochées entre elles (voir remelanger_). */
function adminRemelanger(req) {
  return commeAdmin_(req, () => {
    const { etat } = lirePourAdmin_();
    const noms = (req && req.noms) || [];
    remelanger_(etat, noms);
    ecrireTirages_(etat);
    return Object.assign(panneau_(), {
      message: noms.length + ' personnes remélangées entre elles. Elles découvriront leur nom à leur prochaine visite.'
    });
  });
}

/** Remet quelqu'un à zéro (voir remettreAZero_), première visite comprise : le panneau redit « pas encore ». */
function adminRemettreAZero(req) {
  return commeAdmin_(req, () => {
    const { etat, participants } = lirePourAdmin_();
    const nom = String((req && req.nom) || '');
    remettreAZero_(etat, nom);
    ecrireTirages_(etat);
    onglet_(ONGLET_PARTICIPANTS).getRange(participants.find(p => p.nom === nom).ligne, COL_VISITE).setValue('');
    return Object.assign(panneau_(), { message: nom + ' repart de zéro : nouveau tirage à sa prochaine visite.' });
  });
}

/** Efface tous les tirages. Marche même sur une feuille incohérente : c'est le remède. */
function adminToutReinitialiser(req) {
  return commeAdmin_(req, () => {
    effacerTirages_();
    return Object.assign(panneau_(), { message: 'Tout est effacé. Chacun retire au prochain passage.' });
  });
}

function lirePourAdmin_() {
  const lu = lire_();
  verifier_(lu.etat);
  return lu;
}

/**
 * Ce que voit le Super Admin. Une feuille incohérente n'empêche pas de
 * l'ouvrir : l'alerte dit quoi réparer, et « Tout réinitialiser » reste là.
 */
function panneau_() {
  const participants = lireParticipants_();
  let etat = null, alerte = null;
  try { etat = lirePourAdmin_().etat; } catch (e) {
    if (!e.refus) throw e;
    alerte = e.message;
  }
  const fiche = nom => (etat ? etat.fiches[nom] : null);
  return {
    ok: true,
    participants: participants.map(p => ({
      nom: p.nom,
      code: p.code,
      statut: fiche(p.nom) && fiche(p.nom).attente !== null ? 'attente' : p.venu ? 'ouvert' : 'jamais',
      // A tiré : le Super Admin peut le remettre à zéro (le sucre d'orge sur sa ligne).
      peutRemettre: !!(fiche(p.nom) && fiche(p.nom).destinataire)
    })),
    total: participants.length,
    tires: etat ? etat.noms.filter(n => etat.fiches[n].destinataire).length : 0,
    enAttente: etat ? etat.noms.filter(n => etat.fiches[n].attente !== null).length : 0,
    groupeMin: GROUPE_MIN,
    alerte: alerte
  };
}
