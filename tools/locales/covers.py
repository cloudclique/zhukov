"""Early hints for public editorial covers. Never copy a photo to the static site."""
import base64
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import html
import json
from pathlib import Path
import re
import shutil
import subprocess

HERE = Path(__file__).parent
WORK = HERE.parents[1] / '.locale-work'
HOST = 'https://zhukov-studio.dener4826.workers.dev/'
# Never follow redirects, query strings, moodboard or private collection paths.
PUBLIC = re.compile(
    r'(?:' + re.escape(HOST) + r'(?:(?!moodboard)|collections/v1/free/[a-f0-9-]{36}/)'
    r'|https://i\.ibb\.co/[\w-]+/|/_images/)[\w.-]+\.(?:webp|jpe?g|png)', re.I)


def public_covers(settings, promotions):
    result = {}
    for key, url in [('home', settings.get('heroImage')),
                     ('about', settings.get('aboutHeroImage') or settings.get('profileImage'))]:
        if isinstance(url, str) and PUBLIC.fullmatch(url):
            result[key] = url
    offers = {}
    for promo in promotions:
        slug = promo.get('slug')
        if not slug or any(promo.get(k) for k in ('archived', 'private', 'draft')) or promo.get('published') is False:
            continue
        rows = promo.get('pageData') or []
        columns = rows[0].get('columns') if rows else None
        blocks = columns[0].get('blocks') if columns and len(columns) == 1 else None
        if not blocks or blocks[0].get('type') != 'hero':
            continue
        block = blocks[0]
        url = block.get('imageUrl') or '/_images/theme_main.jpg'
        if not isinstance(url, str) or not PUBLIC.fullmatch(url):
            continue
        x = block.get('imageAlign')
        y = block.get('imageValign')
        position = (x if x in ('left', 'right') else 'center') + ' ' + (
            y if y in ('top', 'bottom', 'center') else '20%')
        offers[slug] = [url, position]
        if promo.get('isDefault'):
            offers[''] = offers[slug]
    result['promotions'] = offers
    return result


@lru_cache(maxsize=32)
def sample(url):
    # Only ever sample the anonymous display response. Re-encode at most
    # 8x8 colours without EXIF, matching the public locked-preview ceiling.
    if not PUBLIC.fullmatch(url) or not url.startswith('https://'):
        return ''
    try:
        body = subprocess.run(['curl', '-fsS', '--max-time', '10', '--max-filesize', '4000000', url],
                              check=True, capture_output=True, timeout=12).stdout
        result = subprocess.run(['node', str(HERE / 'cover-sample.cjs')], input=body,
                                check=True, capture_output=True, timeout=10).stdout
        if result[:4] == b'RIFF' and result[8:12] == b'WEBP' and len(result) <= 512:
            return 'data:image/webp;base64,' + base64.b64encode(result).decode()
    except (OSError, subprocess.SubprocessError):
        print('Cover sample unavailable, keeping direct preload.')
    return ''


def prepare(covers):
    # The scheduled no-change path never installs or runs the image codec.
    urls = {covers[k] for k in ('home', 'about') if k in covers}
    urls.update(value[0] for value in covers.get('promotions', {}).values())
    if not urls:
        return {}
    if not (WORK / 'node_modules/sharp').is_dir():
        npm = shutil.which('npm')
        if not npm:
            return {}
        try:
            subprocess.run([npm, 'install', '--prefix', str(WORK), '--no-save', '--ignore-scripts',
                            '--no-audit', '--no-fund', 'sharp@0.34.5'], check=True, timeout=50)
        except (OSError, subprocess.SubprocessError):
            return {}
    with ThreadPoolExecutor(4) as pool:
        return dict(zip(urls, pool.map(sample, urls)))


def embed(name, page, covers, samples):
    if name == 'promotion/index.html':
        offers = {key: [url, pos, samples.get(url, '')]
                  for key, (url, pos) in sorted(covers.get('promotions', {}).items())}
        payload = json.dumps(offers, separators=(',', ':')).replace('<', '\\u003c')
        return page.replace('id="hero-hints" type="application/json">{}',
                            'id="hero-hints" type="application/json">' + payload)
    key = {'index.html': 'home', 'about/index.html': 'about'}.get(name)
    if not key or key not in covers:
        return page
    url = covers[key]
    for attr in ['id="hero-preload-link" href', 'id="' + ('about-' if key == 'about' else '') + 'hero-img" src']:
        page = page.replace(f'{attr}="/_images/theme_main.jpg"', f'{attr}="{html.escape(url, quote=True)}"', 1)
    thumb = samples.get(url)
    if thumb:
        pos = '15%' if key == 'about' else '20%'
        page = page.replace('class="hero-diagonal-cut-wrapper"',
                            f'class="hero-diagonal-cut-wrapper" style="background-image:url({thumb});'
                            f'background-position:center {pos};background-size:cover"', 1)
    return page
