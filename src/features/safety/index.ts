// API publique de la feature « safety » (contacts d'urgence et alerte SOS).
export {
  safetyKeys,
  useAddEmergencyContact,
  useEmergencyContacts,
  useLeaveEmergencyContacts,
  useRemoveEmergencyContact,
  useResolveSos,
  useSosAlerts,
  useTriggerSos,
} from './hooks/use-safety';
export * from './services/sos';
export type { EmergencyContact, SosAlert } from './types';
