/**
 * Charge les vrais .gs dans un bac à sable Node, avec de faux services Google.
 * C'est donc le code réellement déployé qui est testé.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { Classeur, fauxSpreadsheetApp } = require('../tools/faux-classeur');

const RACINE = path.join(__dirname, '..');
const FICHIERS = ['Tirage.gs', 'Code.gs', 'Admin.gs'];

/** Hasard reproductible : chaque graine rejoue exactement la même partie. */
function hasardGraine(graine) {
  let s = graine >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/**
 * @param {Object} o
 *   fichiers : les .gs à charger (tous par défaut)
 *   graine   : graine du hasard
 *   ui       : fausse interface du classeur (menus, invites)
 */
function bacASable(o = {}) {
  const fichiers = o.fichiers || FICHIERS.filter(f => fs.existsSync(path.join(RACINE, f)));
  const monde = {
    classeur: new Classeur(),
    proprietes: {},
    verrouLibre: true,
  };
  const ctx = {
    console,
    SpreadsheetApp: fauxSpreadsheetApp(() => monde.classeur, o.ui),
    LockService: { getScriptLock: () => ({ tryLock: () => monde.verrouLibre, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in monde.proprietes ? monde.proprietes[k] : null),
      setProperty: (k, v) => { monde.proprietes[k] = String(v); },
    }) },
    Utilities: { sleep() {} },
  };
  vm.createContext(ctx);
  vm.runInContext('Math.random = ' + hasardGraine.toString() + '(' + (o.graine || 1) + ');', ctx);
  fichiers.forEach(f => vm.runInContext(fs.readFileSync(path.join(RACINE, f), 'utf8'), ctx, { filename: f }));
  ctx.monde = monde;
  ctx.alea = vm.runInContext('Math.random', ctx);   // le même hasard que le code, pour rejouer une partie
  return ctx;
}

module.exports = { bacASable, hasardGraine };
