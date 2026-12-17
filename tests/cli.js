// Terminal: /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/cli.js
import { runTests } from './logic.js';
const r = runTests((ok, name, detail) => print(`${ok ? '✓' : '✗'} ${name}${detail !== '' ? ' — ' + detail : ''}`));
print(`\n${r.pass} bestanden, ${r.fail} fehlgeschlagen`);
