// Navigation helpers, kept apart from the app so pages never have to import the app itself.
export const go = p => { location.hash = '#/' + p; };
export const goStock = y => go('stock/' + encodeURIComponent(y));
export const refreshPage = () => dispatchEvent(new Event('bw:refresh'));
