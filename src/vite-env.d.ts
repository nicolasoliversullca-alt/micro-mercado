/// <reference types="vite/client" />
declare module '*.webp' { const src: string; export default src; }
declare module 'virtual:pwa-register' { export function registerSW(options?: { immediate?: boolean }): (reloadPage?: boolean) => Promise<void>; }
