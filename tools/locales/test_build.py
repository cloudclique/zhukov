"""Regression checks run before a Pages deployment. No live database writes."""
import json
import re
import unittest

from build import OUT, PAGES, LOCALES, Page, JS_TEXT, compact, read
from content import collect


class BuildTests(unittest.TestCase):
    def test_font_isolation(self):
        packs = {'ru': 'cyr', 'ua': 'cyr', 'cn': 'cn', 'jp': 'jp', 'ko': 'ko', 'th': 'th', 'vi': 'vi'}
        for code in LOCALES:
            pack = packs.get(code, 'latin')
            for name in PAGES:
                if name == 'mood-dash.html':
                    continue
                page = (OUT / code / name).read_text('utf8')
                self.assertNotIn('fonts.googleapis.com', page)
                self.assertNotIn('fonts.gstatic.com', page)
                self.assertEqual(re.findall(r'href="/assets/fonts/([a-z]+)\.css', page), [pack])
            css = (OUT / 'assets/fonts' / (pack + '.css')).read_text('utf8')
            files = re.findall(r"url\('([^']+)'\)", css)
            self.assertGreaterEqual(len(files), 2)
            for file in files:
                self.assertTrue(file.startswith(pack + '-'), file)
                self.assertEqual((OUT / 'assets/fonts' / file).read_bytes()[:4], b'wOF2')

    def test_routes(self):
        for code, tag in LOCALES.items():
            for name in PAGES:
                with self.subTest(language=code, page=name):
                    page = (OUT / code / name).read_text('utf8')
                    self.assertIn(f'<html lang="{tag}">', page)
                    if name == 'mood-dash.html':
                        self.assertIn(f'url=/{code}/mood-dash/', page)
                        continue
                    self.assertEqual(page.count('rel="alternate" hreflang='), len(LOCALES))
                    self.assertIn('src="/site-components.js', page)
                    self.assertIn('href="/language.css', page)
                    for payload in re.findall(r'<script id="[\w-]+" type="application/json">(.*?)</script>', page, re.S):
                        self.assertIsInstance(json.loads(payload), dict)
                    scripts = r'<script(?![^>]*type="application/json")[^>]*>.*?</script>'
                    self.assertEqual(re.findall(scripts, page, re.S), re.findall(scripts, read(name), re.S))
                    for src in re.findall(r'<(?:script|link)\b[^>]*?(?:href|src)="(/[^"?]+[.](?:js|css))', page):
                        self.assertTrue((OUT / src[1:]).is_file(), src)
        for private in ('.github', '.git', '.locale-work', 'tools', 'studio.things'):
            self.assertFalse((OUT / private).exists())

    def test_collection_controls(self):
        for code in LOCALES:
            with self.subTest(language=code):
                root = OUT / code
                for step in ('basket', 'payment'):
                    page = (root / step / 'index.html').read_text('utf8')
                    self.assertIn(f'data-step="{step}"', page)
                    self.assertIn(f'href="/{code}/basket/"', page)
                    self.assertIn('src="/basket/basket.js', page)
                upload = (root / 'upload/index.html').read_text('utf8')
                for field in ('paid-input', 'adult-input', 'collection-price', 'sale-price'):
                    self.assertEqual(upload.count(f'id="{field}"'), 1)
                if code == 'en':
                    continue
                for name, keys in [
                    ('photoshoots/gallery.html', ['Mark 18+', 'Remove 18+', 'Unlock premium content',
                                                  'Download available photos', 'Edit price']),
                    ('payment/index.html', ['Age verified', 'Adult verification required',
                                            'Payment is not available yet. No money has been taken.'])
                ]:
                    page = (root / name).read_text('utf8')
                    messages = json.loads(re.search(
                        r'<script id="locale-messages" type="application/json">(.*?)</script>', page
                    ).group(1))
                    for key in keys:
                        self.assertNotEqual(messages[key], key)
                        if '18+' in key:
                            self.assertIn('18+', messages[key])

    def test_catalog_controls(self):
        for code in LOCALES:
            for name in ('photoshoots/index.html', 'photoshoots/archived.html'):
                with self.subTest(language=code, page=name):
                    page = (OUT / code / name).read_text('utf8')
                    self.assertEqual(re.findall(r'data-view="(.*?)"', page), ['flow', 'sets'])
                    self.assertEqual(page.count('id="theme-filter"'), 1)
                    self.assertNotIn('id="polaroid-grid"', page)
                    self.assertIn('/photoshoots/collection.css', page)
                    if code != 'en':
                        self.assertNotIn('aria-label="Filter by theme"', page)
                        self.assertNotIn('>All themes</option>', page)
                        messages = json.loads(re.search(
                            r'<script id="locale-messages" type="application/json">(.*?)</script>', page, re.S)[1])
                        for key in ('No theme', 'View Set', 'Photographs'):
                            self.assertTrue(messages.get(key), key)
        self.assertTrue((OUT / 'photoshoots/collection.js').is_file())

    def test_copy_edits(self):
        template = ('<html lang="en"><a href="/about/">Book &amp; visit</a>'
                    '<div translate="no"><div>Model</div></div><script>foo("Code")</script>'
                    '<input placeholder="New label"></html>')
        page = Page(template)
        self.assertEqual(page.keys, {'New label', 'Book & visit'})
        result = page.localized('de', {'Book & visit': 'Buchen & besuchen', 'New label': '"Neu"'})
        self.assertIn('<a href="/de/about/">Buchen &amp; besuchen</a>', result)
        self.assertIn('placeholder="&quot;Neu&quot;"', result)
        self.assertIn('New promotion', Page(template.replace('New label', 'New promotion')).keys)
        self.assertEqual(JS_TEXT.findall("label.textContent = 'New offer'; doc.title = userInput;"), [("'", 'New offer')])
        self.assertNotIn('<', compact({'label': '</script><img src=x>'}))

    def test_public_fields(self):
        def promotion(line, **flags):
            blocks = [{'type': 'hero', 'titleWords': [{'text': 'New'}, {'text': 'offer'}],
                       'text': line, 'price': 'EUR 250', 'author': 'Presenter', 'buttons': [{'label': 'Book now'}]},
                      {'features': '✓ Free prints', 'items': [{'q': 'What time?', 'a': 'At sunset'}]}]
            return dict(slug='fixture', pageData=[{'columns': [{'blocks': blocks}]}], **flags)
        public = collect([promotion('Summer dates'), promotion('Private event', private=True),
                          promotion('Draft', draft=True), promotion('Hidden', published=False)],
                         [{'description': 'On location\nModel: Ada\n@artist\nhttps://example.com',
                           'modelName': 'Anna', 'theme': 'Summer light', 'categoryName': 'Private name'},
                          {'theme': 'Old gallery', 'archived': True}])
        self.assertEqual(set(public['promotions']), {'New offer', 'Summer dates', 'Book now',
                                                     'Free prints', 'What time?', 'At sunset'})
        self.assertEqual(public['galleries'], ['On location', 'Summer light'])
        changed = collect([promotion('Winter dates')], [])
        self.assertIn('Winter dates', changed['promotions'])
        self.assertNotIn('Summer dates', changed['promotions'])


if __name__ == '__main__':
    unittest.main()
