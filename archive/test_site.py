"""Run with python -B archive/test_site.py from the project root."""
import json
import re
import unittest
from html import escape, unescape
from pathlib import Path
from tempfile import TemporaryDirectory
from site_app import render, ROOT, GROUPS, TOKEN, read

class ArchiveTests(unittest.TestCase):
    def test_live_updates(self):
        with TemporaryDirectory() as temp:
            path = Path(temp)/'fixture.json'
            path.write_bytes((ROOT/'content/records.json').read_bytes())
            self.assertIn('فيليب الثالث',render('person-philip',records=read(path)))
            records = json.loads(path.read_text('utf8'))
            for key,item in records.items():
                item['title'] = '<Test & "record" '+key+'>'
            path.write_text(json.dumps(records),'utf8')
            changed = read(path)
            for key,item in changed.items():
                marker = escape('<Test & "record" '+key+'>')
                directory = next(k for k,v in GROUPS.items() if key.startswith(v))
                for slug in (directory,'search','index',key):
                    body = render(slug,records=changed)
                    self.assertIn(marker,body,msg=(key,slug))
                    self.assertNotIn('<Test &',body,msg=(key,slug))
                self.assertIn(marker,re.search('<h1.*?</h1>',render(key,records=changed),re.S)[0])
                if 'case' in item:
                    self.assertIn(changed[item['case']]['title'].split()[-1][:-1],render(key,records=changed))

    def test_card_numbers(self):
        records = read(ROOT/'content/records.json')
        home = render('index')
        search = render('search')
        for key,item in records.items():
            code = item['serial']
            label = 'ملف رقم ' + code.split('-')[1]
            self.assertNotIn(code,home)
            self.assertIn(label,home)
            self.assertIn('data-extra="'+code+' ',search)
            self.assertIn('<span class="fid">'+code+'</span>',render(key))
            self.assertIn('<span class="p-fileno">'+code+'</span>',render(key))

    def test_reference_and_links(self):
        def norm(value):
            return re.sub(r'\s+',' ',re.sub(r'>\s+<','><',unescape(value)))
        pages = {p.name:render(p.stem) for p in (ROOT/'templates/pages').glob('*.html')}
        self.assertEqual(len(pages),38)
        for name,body in pages.items():
            reference = (ROOT.parent/'awzar-r44'/name).read_text('utf8')
            reference = reference.replace('أوزار  نماذج المرحلة الثالثة','أوزار | أرشيف المساءلة التاريخية')
            baseline = body.replace('library.js?v=3','library.js?v=2').replace('filters.js?v=45','filters.js?v=44')
            if name == 'index.html':
                # R4.4 predates the interactive selection in the reading room.
                match = re.search(r'<section class="folio".*?</section>', body, re.S)
                self.assertIsNotNone(match)
                docs = {key for key in pages if key.startswith('doc-')}
                links = re.findall(r'class="folio-page" href="([^"]+)"', match[0])
                self.assertCountEqual(links, docs)
                self.assertEqual(match[0].count('<img '), len(docs))
                baseline = body.replace(match[0], '').replace('proto.css?v=15','proto.css?v=12').replace('proto.js?v=46','proto.js?v=44')
            # Only the primary record retains its identifier in detail metadata.
            own = read(ROOT/'content/records.json').get(name[:-5],{}).get('serial')
            def label(m):
                return m[0] if m[2] == own else m[1] + 'ملف رقم ' + m[2][2:]
            reference = reference.replace('ملف الحدث <span class="fid">','<span class="fid">')
            reference = re.sub(r'(<span class="(?:mono|fid|serial)">)([شحو]-\d{5})',label,reference)
            baseline = re.sub(r'(data-(?:words|extra)=")[شحو]-\d{5} ',r'\1',baseline)
            self.assertTrue(norm(reference)==norm(baseline),name)
            self.assertFalse(TOKEN.search(body),name)
            for link in re.findall(r'(?:href|src)="([^"]+)"',body):
                if link.startswith(('https:', 'http:', 'mailto:', '/')):
                    continue
                url,_,fragment = link.partition('#')
                key = url.split('?')[0] or name
                if key in pages:
                    if fragment:
                        self.assertTrue('id="'+fragment+'"' in pages[key],link)
                else:
                    self.assertTrue((ROOT/'public'/key).is_file(),link)

if __name__=='__main__':
    unittest.main()
