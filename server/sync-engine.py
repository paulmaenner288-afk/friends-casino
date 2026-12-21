#!/usr/bin/env python3
"""Überträgt die Poker-Engine (js/games/mp-engine.js) in server/worker.js.

Der Worker ist eine einzelne Datei (wird im Cloudflare-Editor eingefügt), darum steht die Engine
dort als Kopie zwischen den Zeilen „// ==== ENGINE START ====“ und „// ==== ENGINE END ====“.
Aufruf im Ordner friends-casino:  python3 server/sync-engine.py   (mit --check nur prüfen)
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
START = '// ==== ENGINE START ===='
END = '// ==== ENGINE END ===='


def block(text):
    a = text.index(START)
    b = text.index(END) + len(END)
    return a, b


src = (ROOT / 'js/games/mp-engine.js').read_text(encoding='utf-8')
a, b = block(src)
engine = re.sub(r'^export ', '', src[a:b], flags=re.M)
worker_path = ROOT / 'server/worker.js'
worker = worker_path.read_text(encoding='utf-8')
c, d = block(worker)
if worker[c:d] == engine:
    print('Engine im Worker ist aktuell.')
    sys.exit(0)
if '--check' in sys.argv:
    print('Engine im Worker ist VERALTET – python3 server/sync-engine.py ausführen.')
    sys.exit(1)
worker_path.write_text(worker[:c] + engine + worker[d:], encoding='utf-8')
print('Engine in server/worker.js aktualisiert.')
