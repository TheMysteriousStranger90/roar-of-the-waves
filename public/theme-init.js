// Runs before first paint (see src/index.html). Keep it tiny and dependency-free.
// Storage key and colours must match ThemeService (src/app/core/services/theme.service.ts).
try {
  var theme = localStorage.getItem('rotw-theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.setAttribute('data-theme', theme);
    var themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', theme === 'light' ? '#f4f3f1' : '#0a0a0a');
  }
} catch {
  /* storage unavailable — the default (dark) theme stays */
}
