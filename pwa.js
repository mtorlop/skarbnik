if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).then(r=>r.update()).catch(e=>console.warn('PWA',e));
