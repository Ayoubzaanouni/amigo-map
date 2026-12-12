import type { ReportReason } from './types';

export const REPORT_REASONS: readonly { value: ReportReason; label: string }[] = [
  { value: 'harassment', label: 'Harcèlement ou menaces' },
  { value: 'inappropriate', label: 'Contenu inapproprié ou choquant' },
  { value: 'spam', label: 'Spam ou arnaque' },
  { value: 'impersonation', label: 'Usurpation d’identité' },
  { value: 'other', label: 'Autre raison' },
];
