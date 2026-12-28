/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_TURNSTILE_SITE_KEY?: string;
  readonly VITE_PADDLE_ENV?: "sandbox" | "production";
  readonly VITE_PADDLE_CLIENT_TOKEN?: string;
  readonly VITE_PADDLE_PRICE_1M?: string;
  readonly VITE_PADDLE_PRICE_3M?: string;
  readonly VITE_PADDLE_PRICE_1Y?: string;
  readonly VITE_ENABLE_INTERNAL_BILLING?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
