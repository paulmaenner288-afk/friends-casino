// Adresse des Ranglisten-Servers. Lokal (localhost) läuft der Test-Server unter derselben Adresse.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export const SERVER = LOCAL ? '' : 'https://friends-casino.paulmaenner288.workers.dev';
export const VERSION = '1.1.0';
