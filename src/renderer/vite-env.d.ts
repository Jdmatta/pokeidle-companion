import type { PokeIdleShellApi } from '../preload/shell-preload';

declare global {
  interface Window {
    pokeidleShell?: PokeIdleShellApi;
  }
}

export {};
