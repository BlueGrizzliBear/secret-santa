/**
 * Un faux Google Sheet en mémoire : juste ce que le serveur utilise de
 * SpreadsheetApp. Les tests et l'aperçu local font tourner le vrai code
 * serveur dessus, sans toucher à Google.
 *
 * Il plante sur tout appel qu'il ne connaît pas : un faux qui laisse passer
 * en silence ferait croire que le code marche.
 */
(function (racine) {
  'use strict';

  function Onglet(nom, valeurs, cache) {
    this.nom = nom;
    this.valeurs = valeurs || [];   // valeurs[ligne - 1][colonne - 1]
    this.cache = !!cache;
  }

  Onglet.prototype.getName = function () { return this.nom; };
  Onglet.prototype.setName = function (n) { this.nom = n; return this; };
  Onglet.prototype.hideSheet = function () { this.cache = true; return this; };
  Onglet.prototype.isSheetHidden = function () { return this.cache; };
  Onglet.prototype.setFrozenRows = function () { return this; };
  Onglet.prototype.setColumnWidth = function () { return this; };

  /** Comme Sheets : la dernière ligne qui contient quelque chose. */
  Onglet.prototype.getLastRow = function () {
    for (var i = this.valeurs.length; i > 0; i--) {
      if (this.valeurs[i - 1].some(function (v) { return v !== ''; })) return i;
    }
    return 0;
  };

  Onglet.prototype.appendRow = function (ligne) {
    var n = this.getLastRow();
    this.valeurs.length = n;
    this.valeurs.push(ligne.slice());
    return this;
  };

  Onglet.prototype.getRange = function (ligne, colonne, nbLignes, nbColonnes) {
    if (!(ligne >= 1 && colonne >= 1)) throw new Error('getRange : ligne et colonne commencent à 1');
    return new Plage(this, ligne, colonne, nbLignes || 1, nbColonnes || 1);
  };

  function Plage(onglet, l, c, nl, nc) {
    this.o = onglet; this.l = l; this.c = c; this.nl = nl; this.nc = nc;
  }

  Plage.prototype.cellule = function (i, j, v) {
    var v2 = this.o.valeurs;
    while (v2.length < this.l + i) v2.push([]);
    var rang = v2[this.l - 1 + i];
    while (rang.length < this.c + j) rang.push('');
    if (arguments.length > 2) rang[this.c - 1 + j] = v;
    return rang[this.c - 1 + j];
  };

  Plage.prototype.getValues = function () {
    var out = [];
    for (var i = 0; i < this.nl; i++) {
      var r = [];
      for (var j = 0; j < this.nc; j++) r.push(this.cellule(i, j));
      out.push(r);
    }
    return out;
  };

  Plage.prototype.setValues = function (vals) {
    if (vals.length !== this.nl || vals.some(function (r) { return r.length !== this.nc; }, this)) {
      throw new Error('setValues : ' + vals.length + ' lignes pour une plage de ' + this.nl + '×' + this.nc);
    }
    for (var i = 0; i < this.nl; i++) for (var j = 0; j < this.nc; j++) this.cellule(i, j, vals[i][j]);
    return this;
  };

  Plage.prototype.setValue = function (v) { this.cellule(0, 0, v); return this; };
  Plage.prototype.clearContent = function () {
    for (var i = 0; i < this.nl; i++) for (var j = 0; j < this.nc; j++) this.cellule(i, j, '');
    return this;
  };
  ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor'].forEach(function (m) {
    Plage.prototype[m] = function () { return this; };
  });

  function Classeur(onglets) {
    this.onglets = onglets || [new Onglet('Feuille 1')];
    this.toasts = [];
  }
  Classeur.prototype.getSheets = function () { return this.onglets.slice(); };
  Classeur.prototype.getSheetByName = function (n) {
    return this.onglets.filter(function (o) { return o.nom === n; })[0] || null;
  };
  Classeur.prototype.insertSheet = function (n) {
    if (this.getSheetByName(n)) throw new Error('Un onglet « ' + n + ' » existe déjà');
    var o = new Onglet(n);
    this.onglets.push(o);
    return o;
  };
  Classeur.prototype.toast = function (msg) { this.toasts.push(msg); };

  /* Sérialisation : l'aperçu garde le classeur dans le navigateur entre deux visites. */
  Classeur.prototype.versJSON = function () {
    return JSON.stringify(this.onglets.map(function (o) {
      return { nom: o.nom, cache: o.cache, valeurs: o.valeurs.map(function (r) {
        return r.map(function (v) { return v instanceof Date ? { date: v.getTime() } : v; });
      }) };
    }));
  };
  Classeur.depuisJSON = function (texte) {
    return new Classeur(JSON.parse(texte).map(function (o) {
      return new Onglet(o.nom, o.valeurs.map(function (r) {
        return r.map(function (v) { return v && typeof v === 'object' ? new Date(v.date) : v; });
      }), o.cache);
    }));
  };

  /** Le service SpreadsheetApp, branché sur un classeur donné. */
  function fauxSpreadsheetApp(obtenirClasseur, ui) {
    return {
      getActive: function () { return obtenirClasseur(); },
      flush: function () {},
      getUi: function () {
        if (!ui) throw new Error('getUi : pas d\'interface ici (appel depuis la page web ?)');
        return ui;
      }
    };
  }

  var api = { Classeur: Classeur, Onglet: Onglet, fauxSpreadsheetApp: fauxSpreadsheetApp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.FauxClasseur = api;
})(this);
