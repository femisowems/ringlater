/* Safari background entry: shim first, then the shared Chrome worker.
   background.js itself importScripts('lib.js'). */
importScripts('safari-shim.js', 'background.js');
