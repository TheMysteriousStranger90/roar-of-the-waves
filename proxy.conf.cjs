/**
 * Dev-server only (`ng serve`). Chrome/Edge DevTools probe this URL; the Angular 19 dev server
 * has no such file, falls back to index.html and its Vite JSON plugin throws an error overlay.
 * Answer 404 instead. Not part of the production build.
 */
module.exports = {
  '/.well-known/appspecific/com.chrome.devtools.json': {
    target: 'http://localhost',
    bypass: () => false,
  },
};
