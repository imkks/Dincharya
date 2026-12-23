/**
 * Opt-in, env-gated telemetry hooks. Disabled by default: nothing loads
 * unless the deployer sets VITE_ANALYTICS_URL / VITE_SENTRY_DSN *and* the
 * user has opted in (localStorage 'dincharya-telemetry-optin' = '1').
 * No keys are hardcoded; no content data is ever sent.
 */
export function initTelemetry(): void {
  try {
    if (localStorage.getItem('dincharya-telemetry-optin') !== '1') return;
    const analyticsUrl = import.meta.env.VITE_ANALYTICS_URL as string | undefined;
    if (analyticsUrl) {
      const script = document.createElement('script');
      script.src = analyticsUrl;
      script.defer = true;
      script.dataset.dincharyaAnalytics = '1';
      document.head.appendChild(script);
    }
    // Sentry: intentionally not bundled. If VITE_SENTRY_DSN is set, the
    // deployer should add @sentry/browser and init it here with PII scrubbing.
  } catch { /* telemetry must never break the app */ }
}
