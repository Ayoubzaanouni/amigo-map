/**
 * Erreur applicative normalisée : un code stable (pour la logique) et un message
 * compréhensible en français (pour l'utilisateur). Toute erreur technique est
 * convertie en AppError par `toAppError` avant d'atteindre l'interface.
 */
export type AppErrorCode =
  | 'network'
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'email_taken'
  | 'username_taken'
  | 'weak_password'
  | 'same_password'
  | 'rate_limited'
  | 'session_expired'
  | 'invalid_link'
  | 'cancelled'
  | 'permission_denied'
  | 'not_found'
  | 'validation'
  | 'configuration'
  | 'unknown';

const DEFAULT_MESSAGES: Record<AppErrorCode, string> = {
  network: 'Impossible de joindre le serveur. Vérifiez votre connexion internet.',
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed:
    'Votre adresse e-mail n’est pas encore confirmée. Ouvrez le lien reçu par e-mail.',
  email_taken: 'Un compte existe déjà avec cette adresse e-mail.',
  username_taken: 'Ce pseudo est déjà utilisé.',
  weak_password: 'Mot de passe trop faible : au moins 8 caractères, avec lettres et chiffres.',
  same_password: 'Le nouveau mot de passe doit être différent de l’ancien.',
  rate_limited: 'Trop de tentatives. Patientez quelques minutes avant de réessayer.',
  session_expired: 'Votre session a expiré. Reconnectez-vous.',
  invalid_link: 'Ce lien est invalide ou a expiré. Demandez-en un nouveau.',
  cancelled: 'Opération annulée.',
  permission_denied: 'Vous n’avez pas l’autorisation d’effectuer cette action.',
  not_found: 'Élément introuvable.',
  validation: 'Certaines informations sont invalides.',
  configuration: 'L’application est mal configurée. Contactez le support.',
  unknown: 'Une erreur inattendue est survenue. Réessayez.',
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly userMessage: string;

  constructor(code: AppErrorCode, options?: { userMessage?: string; cause?: unknown }) {
    const userMessage = options?.userMessage ?? DEFAULT_MESSAGES[code];
    super(userMessage, { cause: options?.cause });
    this.name = 'AppError';
    this.code = code;
    this.userMessage = userMessage;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
