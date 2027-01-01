/**
 * Inline script run in <head> before hydration so early `beforeinstallprompt`
 * events aren't missed on fast loads or newly installed domains.
 */
export const PWA_INSTALL_CAPTURE_SCRIPT = `(function(){try{window.__jyDeferredInstallPrompt=null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__jyDeferredInstallPrompt=e;});window.addEventListener('appinstalled',function(){window.__jyDeferredInstallPrompt=null;});}catch(e){}})();`;
