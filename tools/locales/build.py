"""Build the portfolio as static, independently loadable language routes."""
import argparse
import hashlib
import html
import json
import os
from pathlib import Path
import re
import shutil
from html.parser import HTMLParser
from urllib.parse import urljoin
from urllib.request import urlopen

from content import fetch_public
from covers import embed, prepare

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / '_site'
WORK = ROOT / '.locale-work'
LOCALES = {'en': 'en', 'de': 'de', 'ru': 'ru', 'ua': 'uk', 'cn': 'zh-Hans', 'jp': 'ja',
           'ko': 'ko', 'vi': 'vi', 'th': 'th', 'pt': 'pt', 'es': 'es', 'fr': 'fr', 'it': 'it'}
FONT_PACKS = {'ru': 'cyr', 'ua': 'cyr', 'vi': 'vi', 'th': 'th', 'jp': 'jp', 'ko': 'ko', 'cn': 'cn'}
FONT_FALLBACK = '<noscript><link rel="stylesheet" href="/assets/fonts/latin.css?v=1"></noscript>'
PAGES = ['index.html', 'about/index.html', 'contact/index.html', 'photoshoots/index.html', 'poses/index.html',
         'photoshoots/archived.html', 'photoshoots/gallery.html', 'upload/index.html',
         'basket/index.html', 'payment/index.html', 'promotion/index.html', 'moodboard/index.html', 'mood-dash/index.html', 'mood-dash.html']
SHARED = ('header.html', 'footer.html')
# User-visible English messages emitted at runtime rather than in a page template.
EXTRA = {'Basket', 'items', 'collaborator', 'collaborators', 'photos available', 'Selected', 'Photographs',
         'View Set', 'Preloading media', 'OPEN', 'PAST', 'BOOKED', 'SELECTED', 'Single Shots',
         'Photoshoots', 'Enter group name (leave empty for default):', 'Type notes or labels...'}
ATTR = re.compile(r'\b(title|placeholder|alt|aria-label|href)="([^"]*)"', re.I)
PAGE_LINK = re.compile(r'^/(?:$|index\.html$|(?:about|contact|upload|poses|moodboard|mood-dash|photoshoots|promotion|basket|payment)(?:/|$))')
KEEP = re.compile(r'^(?:[\d.]+px|px|B|I|MON|TUE|WED|THU|FRI|SAT|SUN|OCTOBER 2026|ZHUKOV(?:[. ]studio)?|STANISLAV(?: ZHUKOV(?: Studio)?)?|cloudclique_|zhukovstudio|zhukov\.studio_|(?:https?://|mailto:).*|[^ ]+@[^ ]+|Instagram .*|Telegram .*)$', re.I)


def read(path):
    return (ROOT / path).read_text(encoding='utf-8')


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def compact(obj):
    # JSON inside a script element must never contain a literal closing script tag.
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')


def normalize(value):
    return ' '.join(html.unescape(value).split())


class Page(HTMLParser):
    """Record exact text ranges without reserializing SVG, JS, markup or whitespace."""
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.offsets = [0] + [m.end() for m in re.finditer('\n', source)]
        self.edits = []
        self.keys = set()
        self.skip = []
        self.feed(source)
        self.close()

    def position(self):
        line, col = self.getpos()
        return self.offsets[line-1] + col

    def record(self, start, raw, attr=False):
        key = normalize(raw)
        if not re.search('[a-zA-Z]', key) or KEEP.fullmatch(key):
            return
        start += len(raw) - len(raw.lstrip())
        self.keys.add(key)
        self.edits.append((start, start + len(raw.strip()), key, attr))

    def handle_starttag(self, tag, attrs):
        if self.skip:
            if tag == self.skip[-1]:
                self.skip.append(tag)
            return
        if tag in ('svg', 'script', 'style', 'code', 'pre') or dict(attrs).get('translate') == 'no':
            self.skip.append(tag)
            return
        raw = self.get_starttag_text()
        start = self.position()
        for match in ATTR.finditer(raw):
            value = match[2]
            if match[1] == 'href':
                if tag == 'a' and PAGE_LINK.match(value):
                    i = start + match.start(2)
                    self.edits.append((i, i, None, False))
            else:
                self.record(start + match.start(2), value, True)

    def handle_endtag(self, tag):
        if self.skip and self.skip[-1] == tag:
            self.skip.pop()

    def handle_data(self, data):
        if self.skip:
            return
        start = self.position()
        # Include HTML entities in the same translation unit as surrounding text.
        if start and self.source[start-1] != '>':
            return
        end = self.source.find('<', start)
        self.record(start, self.source[start:end if end >= 0 else None])

    def handle_entityref(self, name):
        self.handle_data(name)

    handle_charref = handle_entityref

    def localized(self, code, table):
        result = self.source
        for start, end, key, attr in reversed(self.edits):
            if key is None:
                replacement = '/' + code
            elif not table.get(key) or table[key] == key:
                continue
            else:
                replacement = html.escape(table[key], quote=attr)
            result = result[:start] + replacement + result[end:]
        result = result.replace('url=/mood-dash/', f'url=/{code}/mood-dash/')
        return result.replace('<html lang="en">', f'<html lang="{LOCALES[code]}">')


# Only take literal interface strings. Never run JS or extract user inputs.
JS_TEXT = re.compile(
    r"""(?:\.(?:innerText|textContent|placeholder|title)\s*=|\b(?:showToast|alert|confirm|tr)\()\s*"""
    r"""(['"])([A-Za-z][^'"\n\\]{2,})\1\s*(?=[;,\)])""")


def script_source(name):
    files = re.findall(r'<script[^>]+src="/([^"?]+\.js)', read(name))
    if name == 'moodboard/index.html':
        files.append('poses/poses.js')
    if name in ('photoshoots/index.html', 'photoshoots/archived.html'):
        files.extend(['photoshoots/collection.js', 'photoshoots/set-cards.js'])
    if name in ('photoshoots/gallery.html', 'upload/index.html'):
        files.append('photoshoots/set-cover.js')
    if name.startswith(('photoshoots/', 'basket/', 'payment/')):
        files.append('collection-shop.js')
    if name.startswith(('photoshoots/', 'upload/')):
        files.append('photoshoots/delete-set-helper.js')
    if name == 'photoshoots/gallery.html':
        files.extend(['photoshoots/collection-admin.js', 'photoshoots/gallery-stats.js'])
    source = html.unescape('\n'.join(read(f) for f in files))
    return source


def alternates(name):
    route = name.removesuffix('index.html')
    return '\n    '.join(
        f'<link rel="alternate" hreflang="{tag}" href="https://zhukov.studio/{code}/{route}">'
        for code, tag in LOCALES.items())


# Cache-first clients can keep different releases of dependent modules even
# under a new query string. Give the deployed files distinct paths instead.
# Dependencies come first so their new paths also change the importing file.
VERSIONED_ASSETS = (
    'styles.css', 'site-components.js', 'script.js', 'basket/basket.js', 'basket/basket.css',
    'promotion/promotion.js', 'media-access.js', 'photoshoots/masonry.js',
    'cloudflare-storage.js', 'gallery-data.js', 'photoshoots/tags.js',
    'photoshoots/media-cleanup.js', 'photoshoots/delete-set-helper.js', 'photoshoots/set-cover.js',
    'upload/upload.js', 'photoshoots/set-cards.js', 'photoshoots/collection.js',
    'photoshoots/script.js', 'photoshoots/archived.js', 'photoshoots/gallery-stats.js', 'photoshoots/gallery.js',
    'media-access.css', 'photoshoots/collection.css', 'photoshoots/photoshoots.css',
    'moodboard/pose-frames.js', 'moodboard/canvas-images.js', 'moodboard/moodboard.css',
    'moodboard/image-size.js', 'mood-dash/mood-dash.js',
    'photoshoots/gallery.css', 'poses/references.js', 'poses/poses.js', 'poses/poses.css',
    'moodboard/compact-tools.js', 'moodboard/moodboard.js',
)
ASSET_URL = re.compile(r"""(?<=["'])(?:/(?!/)|\.\.?/)[\w./-]+\.(?:js|css)(?=\?v=)""")


def link_assets(source, paths, base=''):
    def link(match):
        path = urljoin('/' + base, match[0]).lstrip('/')
        return '/' + paths[path] if path in paths else match[0]
    return ASSET_URL.sub(link, source)


def publish_assets():
    paths = {}
    for name in VERSIONED_ASSETS:
        source = link_assets(read(name), paths, name)
        stem, ext = name.rsplit('.', 1)
        paths[name] = f'{stem}.{digest(source)[:12]}.{ext}'
        (OUT / paths[name]).write_bytes(source.encode('utf8'))
    worker = link_assets(read('sw.js'), paths)
    (OUT / 'sw.js').write_bytes(worker.encode('utf8'))
    return paths


def output(pages, catalogs, public, generated, version, covers):
    samples = prepare(covers)
    OUT.mkdir(exist_ok=True)
    for folder in ['_images', 'assets']:
        shutil.copytree(ROOT / folder, OUT / folder, dirs_exist_ok=True)
    # Copy only site assets. Build code, credentials, translation models and
    # temporary inputs are never part of the Pages artifact.
    for folder in {Path(name).parent for name in PAGES}:
        for ext in ('*.js', '*.css'):
            for path in (ROOT / folder).glob(ext):
                (OUT / folder).mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, OUT / folder / path.name)
    paths = publish_assets()
    for name in ['CNAME', '404.html', *SHARED]:
        (OUT / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, OUT / name)
    for name in PAGES:
        (OUT / name).parent.mkdir(parents=True, exist_ok=True)
        result = embed(name, pages[name].source, covers, samples)
        (OUT / name).write_text(link_assets(result, paths), 'utf8')

    common = set(EXTRA)
    for name in SHARED:
        common.update(pages[name].keys)
    messages = {}
    candidates = set(catalogs['de']) | set(generated.get('de', {}))
    for name in PAGES:
        source = ' '.join(script_source(name).split())
        messages[name] = common | {k for k in candidates if k in source}
    for code in LOCALES:
        catalog = catalogs.get(code, {})
        table = {**generated.get(code, {}), **catalog}
        for name in PAGES:
            result = embed(name, pages[name].localized(code, table), covers, samples)
            result = link_assets(result, paths)
            if name != 'mood-dash.html':
                # The browser sees exactly one language's font declarations.
                assert result.count(FONT_FALLBACK) == 1, name
                pack = FONT_PACKS.get(code, 'latin')
                fonts = f'<link rel="stylesheet" href="/assets/fonts/{pack}.css?v=1">'
                if name not in ('index.html', 'about/index.html', 'promotion/index.html'):
                    # Start only the two primary faces for this locale. Keep hero request priority unchanged.
                    files = re.findall(r"url\('([^']+\.woff2)'\)", read(f'assets/fonts/{pack}.css'))
                    for file in files:
                        if '-extra.' not in file and '-Italic.' not in file and '-Outfit.' not in file:
                            fonts += f'\n    <link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/fonts/{file}">'
                result = result.replace(FONT_FALLBACK, fonts)
                group = 'promotions' if name.startswith('promotion/') else 'galleries' if name.startswith('photoshoots/') else ''
                published = {key: table.get(key, key) for key in public.get(group, []) if table.get(key, key) != key}
                ui = {key: table[key] for key in sorted(messages[name]) if key in table and key != table[key]}
                tags = [alternates(name)]
                for ident, data in [('locale-messages', ui), ('public-messages', published)]:
                    if data:
                        tags.append(f'<script id="{ident}" type="application/json">{compact(data)}</script>')
                marker = '<script src="/' + paths['site-components.js']
                assert marker in result
                result = result.replace(marker, '\n    '.join(tags) + '\n    ' + marker, 1)
            target = OUT / code / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(result, 'utf8')
    (OUT / 'locale-version.txt').write_text(version, 'utf8')
    print(f'Built {len(PAGES) * len(LOCALES)} localized pages')


def load(file, default):
    return json.loads(file.read_text('utf8')) if file.exists() else default


def build(online):
    WORK.mkdir(exist_ok=True)
    pages = {name: Page(read(name)) for name in [*PAGES, *SHARED]}
    catalogs = {c: load(HERE / 'strings' / f'{c}.json', {}) for c in LOCALES if c != 'en'}
    source = set().union(*(p.keys for p in pages.values()))
    source.update(EXTRA)
    for name in PAGES:
        source.update(normalize(key) for _, key in JS_TEXT.findall(script_source(name)) if not KEEP.fullmatch(key))
    covers = {} if online else load(WORK / 'covers.json', {})
    public = fetch_public(covers) if online else load(WORK / 'public.json', {})
    version = digest(os.environ.get('GITHUB_SHA', 'local') + compact(public) + compact(covers))
    if os.environ.get('GITHUB_EVENT_NAME') == 'schedule':
        try:
            with urlopen('https://zhukov.studio/locale-version.txt?rev=' + version, timeout=15) as response:
                if response.read().decode().strip() == version:
                    print('Already published, no text or cover changes.')
                    return
        except OSError:
            pass
    for keys in public.values():
        source.update(keys)
    cache_file = WORK / 'translations.json'
    generated = load(cache_file, {})
    pending = {c: sorted(source - set(cat) - set(generated.get(c, {}))) for c, cat in catalogs.items()}
    todo = sum(map(len, pending.values()))
    print(f'{len(source)} current messages, {todo} new translations')
    if todo and online:
        from translate import translate
        translate(pending, generated)
        cache_file.write_text(compact(generated), 'utf8')
    elif todo:
        (WORK / 'missing.json').write_text(compact(pending), 'utf8')
    output(pages, catalogs, public, generated, version, covers)
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
            f.write('publish=true\n')
            if todo:
                f.write('translated=true\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--online', action='store_true', help='Refresh public copy and translate new English text')
    build(parser.parse_args().online)
