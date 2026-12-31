"""Regression checks run before a Pages deployment. No live database writes."""
import json
import re
import unittest

from build import OUT, PAGES, LOCALES, VERSIONED_ASSETS, Page, JS_TEXT, compact, digest, read
from content import collect
from covers import HOST, public_covers, embed


class BuildTests(unittest.TestCase):
    def test_only_public_leading_covers(self):
        url = HOST + 'cover.webp'
        def promo(slug, image=url, **kwargs):
            return dict(slug=slug, pageData=[{'columns': [{'blocks': [
                {'type': 'hero', 'imageUrl': image}
            ]}]}], **kwargs)
        offers = [promo('summer', isDefault=True), promo('hidden', private=True),
                  promo('archived', archived=True), promo('draft', draft=True),
                  promo('unpublished', published=False), promo('other', 'https://other.invalid/a.webp'),
                  promo('paid', HOST + 'collections/v1/paid/' + 'a'*36 + '/private.webp'),
                  promo('board', HOST + 'moodboard_images.jpg'), promo('token', url + '?private=value')]
        covers = public_covers({'heroImage': url, 'profileImage': url}, offers)
        self.assertEqual(set(covers['promotions']), {'summer', ''})
        self.assertEqual(covers['about'], url)
        self.assertIn('home', public_covers({'heroImage': HOST + 'collections/v1/free/' +
                                           'b'*36 + '/cover.webp'}, []))
        for name in ('index.html', 'about/index.html'):
            page = embed(name, read(name), covers, {url: 'data:image/webp;base64,abc'})
            self.assertIn('background-image:url(data:image/webp;base64,abc)', page)
            self.assertEqual(page.count(url), 2)

    def test_hero_requests(self):
        for code in LOCALES:
            for name in ('index.html', 'about/index.html'):
                page = (OUT / code / name).read_text('utf8')
                url = re.search(r'<link id="hero-preload-link" href="([^"]+)"', page)[1]
                self.assertIn(f'hero-img" src="{url}"', page)
                self.assertNotIn('/paid/', url)
                self.assertLess(page.index('hero-preload-link'), page.index('/styles.'))

    def test_loading_layout(self):
        previews = re.compile(r'<img\b[^>]*\bsrc="([^"]+)"[^>]*class="discipline-overlay-img"')
        directions = previews.findall(read('index.html'))
        self.assertEqual(len(directions), 4)
        self.assertEqual(len(set(directions)), 4)
        for code in LOCALES:
            root = OUT / code
            home = (root / 'index.html').read_text('utf8')
            self.assertEqual(previews.findall(home), directions)
            layout = re.findall(r'class="gallery-item is-(\w+)" aria-hidden="true"', home)
            self.assertEqual(layout, ['horizontal', 'vertical', 'horizontal', 'vertical',
                                      'vertical', 'horizontal', 'vertical', 'horizontal'])
            for name in ('index.html', 'about/index.html', 'promotion/index.html', 'photoshoots/index.html'):
                markup = (root / name).read_text('utf8')
                requested = re.findall(r'as="font"[^>]+href="/assets/fonts/([^"]+)"', markup)
                if name.startswith('photoshoots/'):
                    pack = re.search(r'/assets/fonts/([a-z]+)\.css', markup)[1]
                    self.assertEqual(len(requested), 2)
                    for file in requested:
                        self.assertTrue(file.startswith(pack + '-'))
                        self.assertTrue((OUT / 'assets/fonts' / file).is_file())
                else:
                    self.assertEqual(requested, [])

    def test_private_poses(self):
        for code in ('', *LOCALES):
            page = (OUT / code / 'poses/index.html').read_text('utf8')
            self.assertIn('id="library" hidden', page)
            self.assertNotIn('data-view=', page)
            self.assertNotIn('data-angle=', page)
            self.assertNotIn('camera-controls', page)
            self.assertIn('id="pose-guide"', page)
            self.assertIn('id="angle-controls" hidden', page)
            self.assertIn('id="pose-angle"', page)
            self.assertIn('id="add-pose"', page)
            self.assertIn('id="board-picker"', page)
            self.assertNotIn('data:image/webp;base64,', page)
            self.assertNotIn('id="orientation"', page)
            self.assertNotIn('<canvas', page)
            self.assertIn('noindex,nofollow', page)
            self.assertRegex(page, r'/poses/poses\.[a-f0-9]{12}\.js\?v=')
        module = re.search(r'/poses/(poses\.[a-f0-9]{12}\.js)\?v=', page).group(1)
        js = (OUT / 'poses' / module).read_text('utf8')
        self.assertRegex(js, r'references\.[a-f0-9]{12}\.js\?v=')
        frames = re.search(r'/moodboard/pose-frames\.[a-f0-9]{12}\.js\?v=\d+', js).group()
        board = (OUT / 'en/moodboard/index.html').read_text('utf8')
        board_module = re.search(r'/moodboard/(moodboard\.[a-f0-9]{12}\.js)\?v=', board).group(1)
        board_js = (OUT / 'moodboard' / board_module).read_text('utf8')
        self.assertIn('id="tool-add-pose"', board)
        self.assertRegex(board, r'id="tool-add-pose"[^>]+hidden')
        self.assertIn('id="board-pose-library"', board)
        self.assertIn('id="board-options-toggle"', board)
        self.assertIn('id="board-add-toggle"', board)
        self.assertIn('id="board-content"', board)
        self.assertRegex(board_js, r'/moodboard/compact-tools\.[a-f0-9]{12}\.js\?v=')
        self.assertIn("import('/poses/" + module, board_js)
        self.assertRegex(board_js, r'/poses/poses\.[a-f0-9]{12}\.css\?v=')
        self.assertNotIn('/adminPoseLibrary/', board)
        self.assertNotIn('data:image/webp;base64,', board)
        self.assertIn(frames, board_js)
        self.assertRegex(board_js, r'/moodboard/image-size\.[a-f0-9]{12}\.js\?v=')
        loader = re.search(r'/moodboard/(canvas-images\.[a-f0-9]{12}\.js)\?v=', board_js).group(1)
        self.assertIn(frames, (OUT / 'moodboard' / loader).read_text('utf8'))
        self.assertIn(frames, (OUT / 'sw.js').read_text('utf8'))
        self.assertNotIn('rig.js', js)
        self.assertIn('stage.setPointerCapture', js)
        self.assertNotIn('data-angle', js)
        self.assertNotIn('/poses/rig.', (OUT / 'sw.js').read_text('utf8'))
        for header in ['header.html', 'site-components.js']:
            self.assertIn('id="poses-nav-link" class="vogue-nav-link hidden"', read(header))
        self.assertTrue(all(f.suffix in ('.js', '.css', '.html') for f in (OUT / 'poses').iterdir()))
        self.assertFalse(any(f.suffix in ('.obj', '.bin') or f.name == 'catalog.json' for f in OUT.rglob('*')))

    def test_asset_release(self):
        worker = (OUT / 'sw.js').read_text('utf8')
        for name in VERSIONED_ASSETS:
            stem, ext = name.rsplit('.', 1)
            path = re.search(rf'/({re.escape(stem)}\.([a-f0-9]{{12}})\.{ext})\?v=', worker)
            self.assertIsNotNone(path, name)
            source = (OUT / path[1]).read_text('utf8')
            self.assertEqual(digest(source)[:12], path[2])
            self.assertNotIn('/' + name + '?v=', worker)

        for code in ('', *LOCALES):
            for entry in ('script', 'archived', 'gallery'):
                name = 'index' if entry == 'script' else entry
                page = (OUT / code / 'photoshoots' / (name + '.html')).read_text('utf8')
                media = re.search(r'src="/(media-access\.[a-f0-9]{12}\.js\?v=\d+)"', page)[1]
                main = re.search(rf'src="/(photoshoots/{entry}\.[a-f0-9]{{12}}\.js\?v=\d+)"', page)[1]
                self.assertIn(f'href="/{main}"', page)
                self.assertIn(main, worker)
                self.assertIn(media, worker)
                module = (OUT / main.split('?')[0]).read_text('utf8')
                self.assertIn('/' + media, module)
                access = (OUT / media.split('?')[0]).read_text('utf8')
                if entry != 'gallery':
                    cards = re.search(r'/(photoshoots/set-cards\.[a-f0-9]{12}\.js\?v=\d+)', module)[1]
                    self.assertIn(cards, worker)
                    self.assertIn('/' + media, (OUT / cards.split('?')[0]).read_text('utf8'))
                    self.assertIn('export function watchOffer(', access)

    def test_gallery_statistics_are_confined_to_set_pages(self):
        worker = (OUT / 'sw.js').read_text('utf8')
        module = re.search(r'/photoshoots/gallery-stats\.[a-f0-9]{12}\.js\?v=\d+', worker)[0]
        for name in ('script', 'archived', 'gallery'):
            built = re.search(r'/photoshoots/' + name + r'\.[a-f0-9]{12}\.js', worker)[0]
            text = (OUT / built.lstrip('/')).read_text('utf8')
            self.assertEqual(module in text, name == 'gallery')
        for code in LOCALES:
            page = (OUT / code / 'photoshoots/gallery.html').read_text('utf8')
            self.assertNotIn('class="gallery-stats"', page)
            self.assertNotIn('gallery-visit', page)

    def test_set_components(self):
        for file in ('photoshoots/set-cards.js', 'photoshoots/set-cover.js', 'photoshoots/set-cover.css'):
            self.assertEqual((OUT / file).read_text('utf8'), read(file))
        for code in LOCALES:
            self.assertIn('id="set-cover-field"', (OUT / code / 'upload/index.html').read_text('utf8'))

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
                    self.assertRegex(page, r'src="/site-components\.[a-f0-9]{12}\.js\?v=')
                    self.assertIn('href="/language.css', page)
                    for payload in re.findall(r'<script id="[\w-]+" type="application/json">(.*?)</script>', page, re.S):
                        self.assertIsInstance(json.loads(payload), dict)
                    scripts = r'<script(?![^>]*type="application/json")[^>]*>.*?</script>'
                    original = re.sub(r'\.[a-f0-9]{12}(?=\.js\?v=)', '', page)
                    self.assertEqual(re.findall(scripts, original, re.S), re.findall(scripts, read(name), re.S))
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
                    for field in ('order', 'shop-count'):
                        self.assertEqual(page.count(f'id="{field}"'), 1)
                    self.assertRegex(page, r'href="/basket/basket\.[a-f0-9]{12}\.css\?v=')
                    self.assertRegex(page, r'src="/basket/basket\.[a-f0-9]{12}\.js\?v=')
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
                    self.assertRegex(page, r'/photoshoots/collection\.[a-f0-9]{12}\.css')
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
        combined = collect([], [{'theme': 'Summer light & Fashion', 'modelName': 'Anna & Ada'}])
        self.assertEqual(set(combined['galleries']), {'Summer light & Fashion', 'Summer light', 'Fashion'})
        changed = collect([promotion('Winter dates')], [])
        self.assertIn('Winter dates', changed['promotions'])
        self.assertNotIn('Summer dates', changed['promotions'])


if __name__ == '__main__':
    unittest.main()
