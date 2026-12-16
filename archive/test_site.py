"""Run with python -B archive/test_site.py from the project root."""
import json
import re
import unittest
from html import escape, unescape
from pathlib import Path
from tempfile import TemporaryDirectory
from site_app import render, ROOT, GROUPS, TOKEN, read, COVERS, GRADES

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

    def test_signature(self):
        pages = [render(p.stem) for p in (ROOT/'templates/pages').glob('*.html')]
        for body in pages:
            self.assertEqual(body.count('class="ink-note"'), 1)
            self.assertEqual(body.count('assets/ink.js?v=2'), 1)
            self.assertEqual(body.count('assets/ink.css?v=3'), 1)
            self.assertEqual(body.count('assets/js/viewer.js?v=2'), body.count('class="viewer-stage"'))
            self.assertNotIn('<svg class="glyph', body)
        keys = set(re.findall(r'class="glyph g-([a-z]+)"', render('method')))
        self.assertEqual(keys, set('est likely open disputed refuted claim'.split()))
        for key in keys:
            for variant in ('', '-light', '-small'):
                self.assertTrue((ROOT/'public/assets/ink'/(key+variant+'.svg')).is_file())
        for slug in ('doc-baghdad1258','doc-roundcity','event-baghdad'):
            route = re.search('<nav class="ink-path".*?</nav>', render(slug), re.S)[0]
            self.assertEqual(route.count('aria-current="page"'), 1)
            self.assertIn('aria-current="page" href="'+slug+'.html"', route)

    def test_shared_footer(self):
        self.assertTrue((ROOT/'public/assets/ink/engraving.svg').is_file())
        for path in (ROOT/'templates/pages').glob('*.html'):
            body = render(path.stem)
            self.assertEqual(body.count('<footer class="colophon" id="footer">'), 1, path.name)
            footer = re.search(r'<footer .*?</footer>', body, re.S)[0]
            self.assertEqual(footer.count('<nav '), 3)
            self.assertEqual(footer.count('aria-current="page"'), int('href="'+path.name+'"' in footer))
            self.assertIn('href="#top"' if path.stem == 'index' else 'href="#page-start"', footer)
            if path.stem != 'index':
                original = read(ROOT.parent/'awzar-r44'/path.name)
                old_footer = re.search(r'<footer .*?</footer>', original, re.S)[0]
                links = r'<a [^>]*href="([^"]+)"'
                self.assertCountEqual(re.findall(links, footer), re.findall(links, old_footer), path.name)

    def test_image_credits(self):
        body = render('sources')
        rows = re.findall(r'<div class="source-row">(.*?)</div>', body, re.S)
        records = read(ROOT/'content/records.json')
        self.assertEqual(len(rows), len(records))
        for row in rows:
            key = re.search(r'class="source-file" href="([\w-]+).html"', row)[1]
            self.assertIn('src="'+escape(records[key]['image'])+'"', row)
            self.assertIn('href="'+key+'.html#sources"', row)
            self.assertIn('class="source-copy" hidden', row)
            self.assertIn('target="_blank" rel="noopener"', row)

    def test_method_example_and_checks(self):
        body = render('method')
        self.assertIn('href="#example"', body)
        self.assertEqual(body.count('id="example"'), 1)
        self.assertIn('بالفحوص الخمسة نفسها', body)
        self.assertEqual(body.count('type="checkbox"'), 5)
        for n in range(1, 6):
            self.assertIn(f'for="check-{n}"', body)
            self.assertIn(f'id="check-{n}" type="checkbox" aria-describedby="question-{n}"', body)
            self.assertIn(f'id="question-{n}"', body)
        preview = re.search(r'<a class="proof-slip".*?</a>', body, re.S)[0]
        example = re.search(r'<div class="m-example".*?</ol>', body, re.S)[0]
        for code in ('est', 'likely'):
            self.assertIn(f'assets/ink/{code}.svg', preview)
            self.assertIn('glyph g-'+code, example)

    def test_volume_contents(self):
        shelf = render('readings')
        for key, count in zip(COVERS, (6, 4, 9, 4, 4, 4)):
            book = render('book-'+key)
            links = re.findall(r'<a href="#(part-\d+)">([^<]+)</a>', book)
            self.assertEqual(len(links), count, key)
            self.assertEqual(len(set(target for target, _ in links)), count)
            for target, title in links:
                self.assertEqual(book.count('id="'+target+'"'), 1)
                section = book.split('id="'+target+'"')[1].split('id="part-')[0]
                self.assertIn(title, section)
            self.assertIn('href="book-'+key+'.html"', shelf)
            self.assertIn('href="#contents"', book)

    def test_bound_covers(self):
        shelf = render('readings')
        home = render('index')
        for n,key in enumerate(COVERS, 1):
            drawing = read(ROOT/'templates/covers'/(key+'.html'))
            self.assertEqual(render('book-'+key).count(drawing), 1)
            self.assertIn(f'<span>{n:02}</span>'+drawing, shelf)
            self.assertIn(drawing, home)

    def test_scoped_assessments(self):
        search = render('search')
        records = read(ROOT/'content/records.json')
        for route, prefix in GROUPS.items():
            directory = render(route)
            if route == 'documents':
                self.assertNotIn('entry-proof', directory)
                continue
            keys = [k for k in records if k.startswith(prefix)]
            self.assertEqual(directory.count('class="entry-proof"'), len(keys))
            for key in keys:
                item = records[key]
                code = item['assessment']
                scope = 'صلته بالحدث' if route == 'people' else 'العدد'
                label = read(ROOT/'templates/assessment.html').format(subject=scope, code=code, label=GRADES[code])
                card = directory.split('href="'+key+'.html">',1)[1].split('</a>',1)[0]
                self.assertIn(label, card)
                self.assertIn(label, search.split('href="'+key+'.html">',1)[1].split('</a>',1)[0])
                if route == 'cases':
                    self.assertIn(escape(item['count']),card)
                field = 'صلة الشخص</span>' if route == 'people' else 'العدد</dt><dd>'
                segment = render(key).split(field,1)[1].split('</i>',1)[0]
                self.assertIn('glyph g-'+code,segment)

    def test_reference_and_links(self):
        def norm(value):
            return re.sub(r'\s+',' ',re.sub(r'>\s+<','><',unescape(value)))
        pages = {p.name:render(p.stem) for p in (ROOT/'templates/pages').glob('*.html')}
        self.assertEqual(len(pages),38)
        for name,body in pages.items():
            reference = (ROOT.parent/'awzar-r44'/name).read_text('utf8')
            reference = reference.replace('أوزار  نماذج المرحلة الثالثة','أوزار | أرشيف المساءلة التاريخية')
            baseline = body.replace('library.js?v=4','library.js?v=2').replace('filters.js?v=47','filters.js?v=44')
            baseline = baseline.replace('finish.js?v=3','finish.js?v=2').replace('finish.css?v=3','finish.css?v=2')
            if name in ('search.html','people.html','cases.html','documents.html'):
                helper = '<script src="assets/js/archive-query.js?v=1" defer></script>'
                self.assertEqual(body.count(helper), 1)
                baseline = baseline.replace(helper, '')
            if name.startswith(('person-', 'event-', 'doc-')):
                self.assertIn('عيّنة تجريبية', body)
                trail = re.search(r'<nav class="continue-reading".*?</nav>', body, re.S)[0]
                self.assertIn('href=', trail)
                baseline = baseline.replace(trail, '').replace(' · عيّنة تجريبية</p>', '</p>')
            if name == 'index.html' or name.startswith('doc-'):
                self.assertEqual(body.count('data-reading="'), 4)
                baseline = re.sub(r' data-reading="[^"]*"', '', baseline)
                baseline = re.sub(r'<details class="viewer-reading">.*?</details>', '', baseline)
                baseline = baseline.replace('<p class="sample-note">معاينة تجريبية · المحتوى عيّنة للمراجعة</p>', '')
            if name == 'index.html':
                # R4.4 predates the interactive selection in the reading room.
                match = re.search(r'<section class="folio".*?</section>', body, re.S)
                self.assertIsNotNone(match)
                docs = {key for key in pages if key.startswith('doc-')}
                links = re.findall(r'class="folio-page" href="([^"]+)"', match[0])
                self.assertCountEqual(links, docs)
                self.assertEqual(match[0].count('<img '), len(docs))
                # Compare the existing archive records after validating the new reading aids.
                guide = re.search(r'<section class="impressions".*?</section>', body, re.S)[0]
                states = re.findall(r'class="glyph g-([a-z]+)" aria-hidden="true"></i><span>([^<]+)</span>', guide)
                self.assertEqual(len(states), 6)
                self.assertIn('href="method.html#seals"', guide)
                for code, title in states:
                    self.assertIn('class="glyph g-'+code+'"', pages['method.html'])
                    self.assertIn('<b>'+title+'</b>', pages['method.html'])
                self.assertEqual({code for code, _ in states}, set('est likely open disputed refuted claim'.split()))
                covers = re.findall(r'<svg class="engraving".*?</svg>', body, re.S)
                self.assertEqual(len(covers), 6)
                self.assertEqual(len(set(covers)), 6)
                self.assertEqual(re.findall(r'<time>([0-9]+)</time>', body), ['1258','1609','1988','1995','2017'])
                self.assertIn('action="search.html"', body)
                self.assertIn('name="q" type="search"', body)
                self.assertEqual(re.findall(r'<(?:section|div) [^>]*id="(top|chain|seals|browse|documents|topics)"',body),
                                 ['top','chain','seals','browse','documents','topics'])
                picks = re.findall(r'<option value="(chain-[^"]+)"', body)
                self.assertEqual(len(picks), 6)
                self.assertCountEqual(picks, re.findall(r'class="chain-table" id="([^"]+)"', body))
            if name == 'readings.html' or name.startswith('book-'):
                baseline = baseline.replace('<link rel="stylesheet" href="assets/books.css?v=1">', '')
                baseline = re.sub(r'<div class="shelf-art".*?</div>', '', baseline, flags=re.S)
                baseline = re.sub(r'<small class="volume-size">[^<]+</small>', '', baseline)
                baseline = baseline.replace('<b>اقرأ الدفتر ←</b>', '<b>←</b>')
                baseline = re.sub(r'<details class="volume-contents".*?</details>', '', baseline, flags=re.S)
                baseline = re.sub(r'<a class="back-contents".*?</a>', '', baseline)
                baseline = re.sub(r' id="part-[0-9]+"', '', baseline)
            if name == '404.html':
                original = re.search(r'<main .*?</main>', reference, re.S)[0]
                recovery = re.search(r'<main .*?</main>', body, re.S)[0]
                for link in re.findall(r'<a href="([^"]+)"', original):
                    self.assertIn('href="'+link+'"', recovery)
                for slug in ('event-baghdad', 'doc-baghdad1258', 'doc-roundcity'):
                    self.assertIn('href="'+slug+'.html"', recovery)
                self.assertIn('action="search.html"', recovery)
                self.assertIn('name="q"', recovery)
                self.assertIn('<base href="/">', body)
                reference = reference.replace(original, '')
                baseline = re.sub(r'<main .*?</main>', '', baseline, flags=re.S)
                baseline = baseline.replace('<link rel="stylesheet" href="assets/missing.css?v=1">', '')
                baseline = re.sub(r'<script>\s*// The site base.*?</script>', '', baseline, flags=re.S)
            if name == 'search.html':
                # Keep the full row and facet comparison after moving type into the search header.
                self.assertEqual(body.count('class="idx-group"'), 3)
                self.assertIn('class="idx-submit"', body)
                self.assertIn('class="idx-relax"', body)
                baseline = baseline.replace('search.css?v=62','search.css?v=61')
                kind = re.search(r'<div class="idx-group" data-filter="kind".*?</div>', baseline, re.S)[0]
                region = '<div class="idx-group" data-filter="region"'
                baseline = baseline.replace(kind, '').replace(region, kind.replace('تصفّح حسب النوع', 'النوع') + region)
                baseline = re.sub(r'<noscript>تصفّح الملفات.*?</noscript>', '', baseline)
                baseline = re.sub(r'<button [^>]*class="idx-(?:submit|show|relax)"[^>]*>.*?</button>', '', baseline)
                baseline = re.sub(r'<a class="idx-back".*?</a>', '', baseline)
                baseline = baseline.replace('aria-label="مسح عبارة البحث" hidden>×','hidden>امسح')
                baseline = baseline.replace('>الإقليم والختم</button>','>تصفية النتائج</button>')
                baseline = baseline.replace('<div class="selection" role="group" aria-label="إزالة الفلاتر المحددة" hidden></div>', '<output class="selection"></output>')
                baseline = baseline.replace('class="idx-results" tabindex="-1"', 'class="idx-results"')
            if name == 'corrections.html':
                # Keep every original record, link and no-script fallback as the form evolves.
                for pattern in [r'<option [^>]+>.*?</option>', r'<a [^>]*href="([^"]+)"', r'<noscript>.*?</noscript>']:
                    old_form = re.search(r'<main .*?</main>', reference, re.S)[0]
                    new_form = re.search(r'<main .*?</main>', body, re.S)[0]
                    self.assertEqual(re.findall(pattern, old_form), re.findall(pattern, new_form))
                for field in ('record', 'excerpt', 'proposal', 'citation', 'topic'):
                    self.assertIn('for="'+field+'"', body)
                    self.assertIn('id="'+field+'"', body)
                self.assertIn('value="reply"', body)
                self.assertIn('value="correction"', body)
                self.assertIn('id="draft" autocomplete="off" spellcheck="false" hidden', body)
                self.assertIn('class="draft-review"', body)
                baseline = baseline.replace('<link rel="stylesheet" href="assets/corrections.css?v=1">', '')
                baseline = baseline.replace('assets/corrections.js?v=1', 'assets/library.js?v=2')
                reference = re.sub(r'<main .*?</main>', '', reference, flags=re.S)
                baseline = re.sub(r'<main .*?</main>', '', baseline, flags=re.S)
            if name == 'sources.html':
                # Compare the complete original register, including author, license and both URLs.
                def register(markup):
                    result = []
                    for group, section in re.findall(r'<section class="credits" id="(.*?)">(.*?)</section>', markup, re.S):
                        section = re.sub(r'<span class="source-origin">.*?</span></span>', '', section, flags=re.S)
                        for row in re.findall(r'<div[^>]*>(.*?)</div>', section, re.S):
                            links = re.findall(r'<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', row, re.S)
                            self.assertEqual(len(links), 3)
                            result.append((group, [(url, norm(re.sub(r'<[^>]*>', '', text)).strip()) for url, text in links]))
                    return result
                self.assertEqual(register(reference), register(body))
                for selector in ('h1', 'p class="notice"'):
                    original = re.search('<'+selector+'>.*?</', reference, re.S)[0]
                    self.assertIn(original, body)
                # The evidence links and labels above replace the old three-column layout check.
                reference = re.sub(r'<main .*?</main>', '', reference, flags=re.S)
                baseline = re.sub(r'<main .*?</main>', '', baseline, flags=re.S)
                baseline = re.sub(r'<(?:link|script) [^>]*assets/sources\.(?:css\?v=1|js\?v=2)"[^>]*>(?:</script>)?', '', baseline)
            if name == 'method.html':
                # Compare the original questions and editorial content without the new controls.
                baseline = baseline.replace('method.css?v=63','method.css?v=61')
                baseline = baseline.replace('بالفحوص الخمسة نفسها', 'بالفحوص الأربعة نفسها')
                baseline = baseline.replace('class="m-example" id="example"', 'class="m-example"')
                baseline = re.sub(r'<nav class="method-(?:shortcuts|exit)".*?</nav>', '', baseline, flags=re.S)
                baseline = re.sub(r'<a class="proof-slip".*?</a>', '', baseline, flags=re.S)
                baseline = re.sub(r'<p class="seal-guide">.*?</p>', '', baseline)
                baseline = re.sub(r'<form class="source-review".*?(<ol class="m-checks">.*?</ol>).*?</form>',
                                  r'\1', baseline, flags=re.S)
                baseline = re.sub(r'<input id="check-(\d)"[^>]*><h3><label[^>]*>(.*?)</label></h3><p id="question-\d">',
                                  r'<span class="m-no">\1</span><h3>\2</h3><p>', baseline)
            # Remove only the new illustrations and validated assessment rows.
            if name == 'readings.html' or name.startswith('book-'):
                for n,key in enumerate(COVERS, 1):
                    engraving = read(ROOT/'templates/covers'/(key+'.html'))
                    number = f'<span>{n:02}</span>'
                    baseline = baseline.replace('<span class="binding">'+number+engraving+'</span>',number)
                    baseline = baseline.replace('<div class="binding" aria-hidden="true">'+engraving+'</div>','')
            if name in ('people.html','cases.html'):
                baseline = re.sub(r'<span class="entry-count">[^<]+</span>', '', baseline)
                baseline = re.sub(r'<span class="entry-proof">.*?</span></span></span>', '', baseline)
            # Only the primary record retains its identifier in detail metadata.
            own = read(ROOT/'content/records.json').get(name[:-5],{}).get('serial')
            def label(m):
                return m[0] if m[2] == own else m[1] + 'ملف رقم ' + m[2][2:]
            reference = reference.replace('ملف الحدث <span class="fid">','<span class="fid">')
            reference = re.sub(r'(<span class="(?:mono|fid|serial)">)([شحو]-\d{5})',label,reference)
            baseline = re.sub(r'(data-(?:words|extra)=")[شحو]-\d{5} ',r'\1',baseline)
            # Compare the exact old state codes, not the retired inline path coordinates.
            reference = re.sub(r'<svg class="glyph g-([a-z]+)"[^>]*>.*?</svg>',
                               r'<i class="glyph g-\1" aria-hidden="true"></i>',reference)
            reference = re.sub(r'<link [^>]*href="https://fonts\.[^>]+>', '', reference)
            for stem, file in [('Bagdad1258','siege.jpg'), ('Round_City_in_the_Time','map.png'), ('Fall_Of_Baghdad_', 'event.jpg')]:
                reference = re.sub(r'https://thumb\.wikimedia\.org/[^"\s<>]*'+stem+r'[^"\s<>]*', 'assets/ink/'+file, reference)
            baseline = baseline.replace('shared.js?v=45','shared.js?v=44')
            baseline = baseline.replace('home.css?v=62','home.css?v=61')
            baseline = baseline.replace('<link rel="stylesheet" href="assets/ink.css?v=3">','')
            baseline = baseline.replace('<script src="assets/ink.js?v=2" defer></script>','')
            baseline = re.sub(r'<dialog class="ink-note".*?</dialog>', '', baseline, flags=re.S)
            baseline = re.sub(r'<nav class="ink-path".*?</nav>', '', baseline, flags=re.S)
            baseline = baseline.replace(read(ROOT/'templates/tour.html'),'')
            if name == 'index.html':
                # Layout and disclosure changed. Preserve every old destination and the
                # complete evidence, source and profile entries, independent of order.
                destinations = set(re.findall(r'<a [^>]*href="([^"]+)"', reference))
                self.assertFalse(destinations - set(re.findall(r'<a [^>]*href="([^"]+)"', body)))
                for count, pattern in [
                    (10, r'<article class="profile".*?</article>'),
                    (2, r'<details class="roll".*?</details>'),
                    (2, r'<ul class="toll-lines".*?</ul>'),
                    (4, r'<p class="toll-(?:figure|source)".*?</p>'),
                    (2, r'<div class="case-answer">.*?</div>'),
                    (3, r'<article id="(?:srebrenica|anfal|rakhine)".*?</article>'),
                    (2, r'<figure id="(?:moriscos|baghdad)".*?</figure>'),
                    (10, r'<div class="exhibit ex-(?:proof|link)".*?</div>'),
                    (14, r'<figure class="exhibit ex-(?:actor|event|proof)".*?</figure>'),
                    (4, r'<option [^>]+data-file="doc-.*?</option>'),
                    (1, r'<figure class="sheet".*?</figure>'),
                    (11, r'<dl class="facts">.*?</dl>'),
                ]:
                    original = re.findall(pattern, reference, re.S)
                    self.assertEqual(len(original), count, pattern)
                    current = re.findall(pattern, baseline, re.S)
                    self.assertCountEqual(list(map(norm, original)), list(map(norm, current)), pattern)
            else:
                # Footer destinations are checked separately on every page.
                def without_footer(markup):
                    return re.sub(r'<footer .*?</footer>', '', markup, flags=re.S)
                self.assertEqual(norm(without_footer(reference)), norm(without_footer(baseline)), name)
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
