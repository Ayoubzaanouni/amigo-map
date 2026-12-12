import type { Balance, SuggestedTransfer } from '../types';

const formatters = new Map<string, Intl.NumberFormat>();

/** 1250 + « EUR » → « 12,50 € » (format français). */
export function formatMoney(cents: number, currency: string): string {
  let formatter = formatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency });
    formatters.set(currency, formatter);
  }
  return formatter.format(cents / 100);
}

/**
 * Montant saisi → centimes. Accepte « 12 », « 12,5 », « 12.50 », « 1 234,56 ».
 * Renvoie null si la saisie n'est pas un montant positif valide.
 */
export function parseAmount(raw: string): number | null {
  const normalized = raw.replace(/[\s  ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return cents > 0 && cents <= 100_000_000 ? cents : null;
}

/** Centimes → texte modifiable (« 12,50 »). */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

/**
 * Partage égal, identique au calcul du serveur : division entière, puis les
 * centimes restants vont aux premiers identifiants dans l'ordre croissant.
 */
export function splitEqually(amountCents: number, userIds: readonly string[]): Map<string, number> {
  const sorted = [...userIds].sort();
  const base = Math.floor(amountCents / sorted.length);
  const remainder = amountCents % sorted.length;
  return new Map(sorted.map((id, index) => [id, base + (index < remainder ? 1 : 0)]));
}

/**
 * Remboursements suggérés : on associe à chaque fois le plus gros débiteur au
 * plus gros créancier. Donne au plus (n − 1) remboursements pour n personnes.
 */
export function suggestSettlements(balances: readonly Balance[]): SuggestedTransfer[] {
  const creditors = balances
    .filter((b) => b.balanceCents > 0)
    .map((b) => ({ ...b, left: b.balanceCents }))
    .sort((a, b) => b.left - a.left);
  const debtors = balances
    .filter((b) => b.balanceCents < 0)
    .map((b) => ({ ...b, left: -b.balanceCents }))
    .sort((a, b) => b.left - a.left);
  const transfers: SuggestedTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i]!;
    const creditor = creditors[j]!;
    const amount = Math.min(debtor.left, creditor.left);
    if (amount > 0) {
      transfers.push({
        fromUserId: debtor.userId,
        fromName: debtor.displayName,
        toUserId: creditor.userId,
        toName: creditor.displayName,
        amountCents: amount,
      });
    }
    debtor.left -= amount;
    creditor.left -= amount;
    if (debtor.left === 0) i++;
    if (creditor.left === 0) j++;
  }
  return transfers;
}
