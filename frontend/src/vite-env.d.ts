/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DEMO?: string;
}

// moment's ESM build (see Calendar.tsx): same API and types as 'moment'.
declare module 'moment/dist/moment' {
  import moment from 'moment';
  export default moment;
}

// Side-effect-only import that registers moment's Greek locale; it ships without types.
declare module 'moment/dist/locale/el';
