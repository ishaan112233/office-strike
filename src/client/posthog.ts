import posthog from 'posthog-js';

const token = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN as string | undefined;
const host = import.meta.env.VITE_PUBLIC_POSTHOG_HOST as string | undefined;

if (token) {
  posthog.init(token, {
    api_host: host || undefined,
    defaults: '2025-05-24',
    // Autocapture uncaught errors (window.onerror / unhandledrejection) as $exception events
    capture_exceptions: true,
    // Structured logs sent via posthog.logger only; console output is not captured
    logs: {
      serviceName: 'office-strike-web',
      environment: import.meta.env.MODE,
    },
  });
} else if (import.meta.env.DEV) {
  throw new Error(
    'VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured',
  );
}

export { posthog };
