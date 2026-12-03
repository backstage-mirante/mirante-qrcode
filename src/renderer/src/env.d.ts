/// <reference types="vite/client" />

declare global {
  interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
  }

  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent
  }

  interface ImportMetaEnv {
    readonly VITE_APP_VERSION?: string
  }
}

export {}
