import { copyDestination } from './destinations/copy';
import type { Destination } from './types';

/**
 * All known destinations. Others (WhatsApp, Telegram, Email, ...) are added in M2-4 as DATA, only
 * after their M2-0 evidence is recorded in docs/spikes.md. Never add an unverified destination here.
 */
export const DESTINATIONS: readonly Destination[] = [copyDestination];

/** What the UI may offer: verified only. */
export const offeredDestinations = (all: readonly Destination[] = DESTINATIONS) =>
  all.filter((d) => d.evidence === 'verified');

export function getDestination(id: string): Destination | undefined {
  return DESTINATIONS.find((d) => d.id === id);
}
