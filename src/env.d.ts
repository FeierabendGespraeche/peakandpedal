/// <reference types="vite/client" />
declare const __VERSION__: string;
interface ImportMetaEnv { readonly VITE_FEED_URL?: string; readonly VITE_MAPILLARY_TOKEN?: string }
declare module '*?worker&url' { const u: string; export default u; }
