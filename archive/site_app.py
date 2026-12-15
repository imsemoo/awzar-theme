"""AWZAR local archive. Only public assets and rendered pages have HTTP routes."""
import gzip
import json
import mimetypes
import re
from functools import lru_cache
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
GROUPS = {'people':'person-', 'cases':'event-', 'documents':'doc-'}
GRADES = {'est':'مثبت', 'likely':'مرجح', 'open':'قيد التحقق',
          'disputed':'متنازع عليه', 'refuted':'مفند', 'claim':'ادعاء'}
COVERS = ('women', 'voices', 'children', 'memory', 'standards', 'mizan')
TOKEN = re.compile(r'{{([\w.-]+)}}')

@lru_cache(maxsize=256)
def load(path, stamp):
    text = path.read_text('utf8')
    return json.loads(text) if path.suffix == '.json' else text

def read(path):
    return load(path, path.stat().st_mtime_ns)

def file_label(item):
    return 'ملف رقم ' + item['serial'].split('-', 1)[1]

def render(slug, root=ROOT, records=None):
    source = root/'content'
    def template(name):
        return read(root/'templates'/(name+'.html'))
    if records is None:
        records = read(source/'records.json')
    page = read(source/'pages'/(slug+'.json'))
    def field(m):
        key, name = m[1].split('.')
        if name == 'file_label':
            return file_label(records[key])
        return str(records[key][name])
    def text(value):
        return escape(TOKEN.sub(field,value))
    def assessment(key, item):
        code = item['assessment']
        subject = 'صلته بالحدث' if key.startswith('person-') else 'العدد'
        return template('assessment').format(subject=subject, code=code, label=GRADES[code])
    def result(pair):
        key, item = pair
        row = template('results/'+key).replace('{{order}}',str(int(item['order'])))
        if '{{assessment}}' in row:
            row = row.replace('{{assessment}}', assessment(key, item))
        return TOKEN.sub(lambda m: escape(field(m)), row)
    def card(key, item, first):
        values = {k:text(item[k]) for k in ('keywords','detail','context')}
        values.update({k:escape(item[k]) for k in ('title','facet','year','image','serial')})
        values['file_label'] = escape(file_label(item))
        values['assessment'] = ''
        if not key.startswith('doc-'):
            if key.startswith('event-'):
                values['assessment'] = '<span class="entry-count">' + text(item['count']) + '</span>'
            values['assessment'] += '<span class="entry-proof">' + assessment(key, item) + '</span>'
        return template('card').format(**values,slug=key,loading='loading="eager" fetchpriority="high"' if first else 'loading="lazy"')
    def resolve(m):
        name = m[1]
        if name.startswith('cover.') and name[6:] in COVERS:
            return template('covers/'+name[6:])
        if name == 'signature':
            definitions = read(source/'pages/method.json')['sections']['seals']
            return template('signature').format(**{k:escape(v) for k,v in definitions.items()})
        if name == 'baghdad_path':
            return template('baghdad_path').replace('href="'+slug+'.html"', 'aria-current="page" href="'+slug+'.html"')
        if name in ('svg', 'tour'):
            return template(name)
        if name == 'footer':
            values = read(source/'footer.json').copy()
            home = slug == 'index'
            values.update(home='#top' if home else 'index.html',
                          start='#top' if home else '#page-start',
                          prefix='' if home else 'index.html')
            footer = TOKEN.sub(lambda m: escape(values[m[1]]), template(name))
            link = 'href="'+slug+'.html"'
            return footer.replace(link, link+' aria-current="page"', 1)
        if name == 'header':
            link = 'href="'+escape(page['active'])+'"'
            return template(name).replace(link,link+' aria-current="page"',1) if page['active'] else template(name)
        if name=='results':
            return '\n'.join(map(result,sorted(records.items(), key=lambda pair:pair[1]['order'])))
        if name in ('catalog','facets','total'):
            rows = [(key,item) for key,item in records.items() if key.startswith(GROUPS[slug])]
            if name=='total':
                return str(len(rows))
            if name=='facets':
                return ''.join('<option>'+escape(label)+'</option>' for label in dict.fromkeys(item['facet'] for _,item in rows))
            return ''.join(card(key,item,i==0) for i,(key,item) in enumerate(rows))
        if name.startswith('copy.'):
            _,section,key = name.split('.')
            return text(page['sections'][section][key])
        return escape(field(m))
    return TOKEN.sub(resolve,template('pages/'+slug))

ASSETS = {'/'+p.relative_to(ROOT/'public').as_posix():p for p in (ROOT/'public').rglob('*') if p.is_file() and p.suffix in {'.js','.css','.jpg','.svg','.png','.webp','.ttf'}}

class Archive(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        status = 200
        asset = ASSETS.get(path)
        if asset:
            body = asset.read_bytes()
            mime = {'.js':'text/javascript','.svg':'image/svg+xml'}.get(asset.suffix) or mimetypes.guess_type(asset.name)[0]
        else:
            route = re.fullmatch(r'/([a-z0-9-]+)\.html',path)
            slug = 'index' if path=='/' else route[1] if route else '404'
            if not (ROOT/'content/pages'/(slug+'.json')).is_file():
                slug = '404'
            if slug=='404':
                status = 404
            try:
                body = render(slug).encode()
            except (ValueError,KeyError,OSError,TypeError):
                self.send_error(500,'Check the local content and template fields')
                return
            mime = 'text/html; charset=utf-8'
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','private, max-age=300' if asset else 'no-cache')
        self.send_header('Vary','Accept-Encoding')
        if 'gzip' in self.headers.get('Accept-Encoding','').replace(' ','').split(',') and not mime.startswith('image/jpeg'):
            body = gzip.compress(body,compresslevel=4,mtime=0)
            self.send_header('Content-Encoding','gzip')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        if self.command=='GET':
            self.wfile.write(body)

    do_HEAD = do_GET

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',4187),Archive) as server:
        server.serve_forever()
