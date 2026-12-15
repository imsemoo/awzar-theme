"""Build the public site and browser-only desk into a GitHub Pages checkout."""
from pathlib import Path
import shutil
import sys

from site_app import ROOT, ASSETS, render


def export(target):
    target.mkdir(parents=True, exist_ok=True)
    for page in (ROOT / 'content/pages').glob('*.json'):
        html = render(page.stem).replace('<base href="/">', '<base href="/awzar-theme/">')
        (target / (page.stem + '.html')).write_text(html, encoding='utf8', newline='\n')
    for url, path in ASSETS.items():
        destination = target / url.lstrip('/')
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, destination)
    for notice in (ROOT / 'public/assets/ink').glob('*-OFL.txt'):
        shutil.copyfile(notice, target / 'assets/ink' / notice.name)
    desk = ROOT.parent / 'desk'
    (target / 'desk').mkdir(exist_ok=True)
    for name in ('logo.svg', 'hall.jpg', 'desk.css', 'desk.js', 'studio.js', 'workflow.js', 'sample.json', 'seed.json'):
        shutil.copyfile(desk / name, target / 'desk' / name)
    shell = (desk / 'index.html').read_text('utf8')
    shell = shell.replace('http://127.0.0.1:4187/', '../')
    (target / 'desk/index.html').write_text(shell, encoding='utf8', newline='\n')
    (target / '.nojekyll').touch()


if __name__ == '__main__':
    export(Path(sys.argv[1]).resolve())
