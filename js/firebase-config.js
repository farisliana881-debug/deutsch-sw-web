/* Public Firebase Web app config for the Deutsch.SW project.
 * These values are not secrets; access is controlled by Firestore rules.
 * The Android app uses the named Firestore database "kenwdsw".
 */
(function (DS) {
  'use strict';
  DS.BUILD = '20261202-15';
  DS.FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBQElG_0g9Asrpl-iNykGcw2JAi9Nt9ris',
    authDomain: 'deutsch-sw-learn.firebaseapp.com',
    projectId: 'deutsch-sw-learn',
    storageBucket: 'deutsch-sw-learn.firebasestorage.app',
    messagingSenderId: '347216288788',
    appId: '1:347216288788:web:14ce717965d8f944a35b01',
    measurementId: 'G-R2DJKP369S',
    databaseId: 'kenwdsw'
  };
})(window.DS = window.DS || {});
