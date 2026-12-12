// API publique de la feature « app-update » (mises à jour via les releases GitHub).
export { UpdateCard } from './components/update-card';
export { UpdatePrompt } from './components/update-prompt';
export { updateKeys, useAppUpdate } from './hooks/use-app-update';
export { appVariant, currentVersion, updatesSupported } from './repositories/update-repository';
export * from './services/update-logic';
export type { AvailableUpdate } from './types';
