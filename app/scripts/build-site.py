#!/usr/bin/env python3
"""Prepare only the public app and offline download for static hosting."""
from pathlib import Path
import importlib.util
import re
import shutil
import zipfile

APP = Path(__file__).resolve().parents[1]
SITE = APP.parent / '_site'
SPEC = importlib.util.spec_from_file_location('build_offline', APP / 'scripts/build-offline.py')
OFFLINE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(OFFLINE)

PDF_FILES = (
    'index.html', 'compile.js', 'vendor/engine.js', 'vendor/worker.js', 'vendor/LICENSE.txt',
)

def build():
    destination, manifest = OFFLINE.build()
    html = destination.read_text()
    marker = '<span class="offline-note">'
    if html.count(marker) != 1:
        raise ValueError('Expected exactly one File menu download insertion point.')
    links = ('<a class="sheet-link" href="./Circuit-Lab-offline.zip" download="Circuit-Lab-offline.zip">'
             '<svg><use href="#i-download"/></svg><span>Scarica per usarlo offline</span></a>\n'
             '<a class="sheet-link" href="https://github.com/FrancescoBortot/circuit-lab#readme" '
             'target="_blank" rel="noopener"><svg><use href="#i-book"/></svg>'
             '<span>Guida all’uso</span></a>\n')
    html = html.replace(marker, links + marker)
    html = html.replace('</head>', '<meta name="circuit-lab-pdf" content="./pdf/index.html">\n</head>', 1)
    html = html.replace("frame-src 'none'", "frame-src 'self'", 1)
    if re.search(r'data:application/pdf|JVBERi0|assets/[^"\s]+\.pdf', html, re.I):
        raise ValueError('Course documents must never be included in the public site.')
    SITE.mkdir(exist_ok=True)
    expected = {'index.html', 'Circuit-Lab-offline.zip', 'pdf'}
    unexpected = {p.name for p in SITE.iterdir()} - expected
    if unexpected:
        raise ValueError('Unexpected content in site output: ' + ', '.join(sorted(unexpected)))
    pdf = SITE / 'pdf'
    unexpected_pdf = {str(p.relative_to(pdf)) for p in pdf.rglob('*') if p.is_file()} - set(PDF_FILES)
    if unexpected_pdf:
        raise ValueError('Unexpected content in PDF runtime: ' + ', '.join(sorted(unexpected_pdf)))
    for relative in PDF_FILES:
        target = pdf / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(APP / 'pdf-runtime' / relative, target)
    (SITE / 'index.html').write_text(html)
    bundle = APP / 'dist/Circuit-Lab-offline.zip'
    with zipfile.ZipFile(bundle) as archive:
        if sorted(archive.namelist()) != ['Circuit Lab.html', 'LEGGIMI.txt', 'LICENSE.txt', 'integrita.json']:
            raise ValueError('Unexpected contents in the offline download.')
        for name in archive.namelist():
            payload = archive.read(name)
            if b'%PDF-' in payload or b'JVBERi0' in payload:
                raise ValueError('Course document found in offline download.')
    (SITE / bundle.name).write_bytes(bundle.read_bytes())
    return SITE, manifest

if __name__ == '__main__':
    site, manifest = build()
    print(f'{site}\nApp, PDF runtime and offline download; course materials: {manifest["course_materials"]}')
