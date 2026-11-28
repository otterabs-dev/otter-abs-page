(function () {
  // Hier GA4 Mess-ID eintragen, z. B. 'G-XXXXXXXXXX' (aus analytics.google.com)
  var GA4_MEASUREMENT_ID = '';

  window.otterTrackEvent = function (name, params) {
    if (!GA4_MEASUREMENT_ID || typeof window.gtag !== 'function' || !name) return;
    try {
      window.gtag('event', String(name), params && typeof params === 'object' ? params : {});
    } catch (_) {}
  };

  if (!/^G-[A-Z0-9]+$/i.test(GA4_MEASUREMENT_ID)) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };

  // Google Consent Mode v2 Defaults vor dem Laden von gtag.js setzen
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    wait_for_update: 500
  });

  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA4_MEASUREMENT_ID);
  document.head.appendChild(script);

  window.gtag('js', new Date());
  window.gtag('config', GA4_MEASUREMENT_ID, { anonymize_ip: true });
})();
