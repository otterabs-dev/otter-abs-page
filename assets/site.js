(function () {
  // Mobile navigation toggle
  var toggleBtn = document.getElementById('navToggle');
  var mobileNav = document.getElementById('mobileNav');
  if (toggleBtn && mobileNav) {
    toggleBtn.addEventListener('click', function () {
      var expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      mobileNav.classList.toggle('is-open', !expanded);
    });
  }

  // Live build-info.json hydration for playable web games
  if (typeof fetch !== 'function') return;

  var rootPrefix = document.body ? document.body.getAttribute('data-root') || '' : '';

  function updateBuildStatus(elementId, jsonPath, includeVersion) {
    var el = document.getElementById(elementId);
    if (!el) return;
    fetch(rootPrefix + jsonPath + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        return r && r.ok ? r.json() : null;
      })
      .then(function (info) {
        if (!info || !info.updatedDate) return;
        var parts = [
          'Letztes Update: ' +
            info.updatedDate +
            (info.updatedTime ? ', ' + info.updatedTime + ' Uhr' : '')
        ];
        if (includeVersion && info.version) parts.push(String(info.version));
        if (info.headline) parts.push(String(info.headline));
        el.textContent = parts.join(' \u00b7 ');
        if (elementId === 'neoncoreBuildStatus') {
          var apkBtn = document.getElementById('neoncoreApkBtn');
          if (apkBtn) {
            if (info.apkDownloadUrl) apkBtn.href = String(info.apkDownloadUrl);
            if (info.apkVersion) apkBtn.textContent = 'Android APK (' + String(info.apkVersion) + ') \u2193';
          }
        }
      })
      .catch(function () {});
  }

  updateBuildStatus('neoncoreBuildStatus', 'neoncore/build-info.json', false);
  updateBuildStatus('patchdefenseBuildStatus', 'patchdefense/build-info.json', true);
  updateBuildStatus('againBuildStatus', 'again/build-info.json', false);
})();
