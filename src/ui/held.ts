import type { Entry, Person } from '../domain/model';
import type { Paise } from '../domain/money';

/**
 * Money somebody sent for a payment: a person you hold money for, whose "sent" note mentions the payment's name
 * (for example "Sent by Father, for Sangam" when paying Sangam). Gives who, and how much they still have in hand.
 */
export function heldForPayment(paymentName: string, people: Person[], entries: Entry[], balances: Record<string, Paise>): { person: Person; held: Paise } | null {
  const words = paymentName.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (words.length === 0) return null;
  for (const person of people) {
    const held = -(balances[person.id] ?? 0);
    if (held <= 0) continue;
    const mentioned = entries.some((e) => !e.deletedAt && e.type === 'pass_through_in' && e.personId === person.id && words.some((w) => e.description.toLowerCase().includes(w)));
    if (mentioned) return { person, held };
  }
  return null;
}
