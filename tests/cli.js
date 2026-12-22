// Terminal: /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/cli.js
import { runTests } from './logic.js';
import { leaveTests } from './v180.js';
const log = (ok, name, detail = '') => print(`${ok ? '✓' : '✗'} ${name}${detail !== '' ? ' — ' + detail : ''}`);
const r = runTests(log);
// kit.js braucht Speicher und Adresse eines Browsers; den Speicher legen die Tests oben an, deshalb erst jetzt laden.
globalThis.location ??= { hostname: 'localhost', origin: 'http://localhost', protocol: 'http:', href: 'http://localhost/', pathname: '/', hash: '', search: '' };
const { keeper } = await import('../js/games/kit.js');
leaveTests((name, ok) => { r[ok ? 'pass' : 'fail']++; log(ok, name); }, keeper);
print(`\n${r.pass} bestanden, ${r.fail} fehlgeschlagen`);
