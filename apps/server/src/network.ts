import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';

/** The built web app, served to the players (v0.30). */
export const WEB_DIST = join(__dirname, '../../web/dist');
export const hasGame = (): boolean => existsSync(join(WEB_DIST, 'index.html'));
export const port = (): number => Number(process.env.PORT ?? 3000);

/** Addresses under which others in the same network reach this server; ordinary home networks first. */
export function networkAddresses(): string[] {
  const rank = (a: string) => (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2);
  return Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map((a) => a.address)
    .sort((a, b) => rank(a) - rank(b))
    .map((a) => `http://${a}:${port()}`);
}
