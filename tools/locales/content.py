"""Read the same public content as the portfolio, without Firebase credentials."""
import json
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE = "https://firestore.googleapis.com/v1/projects/zhukovphotograpy/databases/(default)/documents/"
PROMO_FIELDS = (
    "tag", "text", "title", "subtitle", "subdeck", "badge", "badgeText", "extraNote",
    "label", "caption", "kicker", "period", "desc", "note", "buttonLabel", "secButtonLabel",
)
# Ignore credit lines, rich links and social handles. Metadata, images, user
# accounts and the moodboard collection are never translation sources.
CREDIT = re.compile(r"^(?:model|mua|muah|makeup|make-up|photographer|styling|stylist|credits?|hair|photo|by)\s*[:@–—-]", re.I)


def decode(value):
    if 'mapValue' in value:
        return fields(value['mapValue'])
    if 'arrayValue' in value:
        return [decode(x) for x in value['arrayValue'].get('values', [])]
    return next(iter(value.values()), None)


def fields(doc):
    return {k: decode(v) for k, v in doc.get('fields', {}).items()}


def documents(collection, mask):
    token = ''
    while True:
        params = {'mask.fieldPaths': mask, 'pageSize': 100}
        if token:
            params['pageToken'] = token
        with urlopen(BASE + collection + '?' + urlencode(params, doseq=True), timeout=30) as resp:
            page = json.load(resp)
        for doc in page.get('documents', []):
            yield fields(doc)
        token = page.get('nextPageToken')
        if not token:
            break


def add(lines, text):
    if not isinstance(text, str):
        return
    for part in text.splitlines():
        key = ' '.join(part.split())
        if key and re.search('[a-zA-Z]{2}', key) and not CREDIT.search(key) and not re.search(r'@|https?://|www\.|<[^>]+>', key):
            lines.add(key)


def collect(promotions, galleries):
    promos, photos = set(), set()
    for doc in promotions:
        if not doc.get('slug') or doc.get('archived') or doc.get('private') or doc.get('draft') or doc.get('published') is False:
            continue
        for row in doc.get('pageData') or []:
            for column in row.get('columns') or []:
                for block in column.get('blocks') or []:
                    for key in PROMO_FIELDS:
                        add(promos, block.get(key))
                    if block.get('type') == 'hero':
                        words = block.get('titleWords') or []
                        if words:
                            title = ' '.join((w if isinstance(w, str) else w.get('text', '')) for w in words)
                        else:
                            title = ' '.join(block.get(k, '') for k in ('titleTop', 'titleItalic', 'titlePlain'))
                        add(promos, title)
                    for button in block.get('buttons') or []:
                        add(promos, button.get('label'))
                    for item in block.get('items') or []:
                        if isinstance(item, dict):
                            for key in ('title', 'desc', 'q', 'a', 'question', 'answer'):
                                add(promos, item.get(key))
                    features = block.get('features') or []
                    for line in features.splitlines() if isinstance(features, str) else features:
                        if isinstance(line, str):
                            add(promos, line.strip().removeprefix('✓').strip())
    for gallery in galleries:
        if gallery.get('archived') or gallery.get('private') or gallery.get('draft') or gallery.get('published') is False:
            continue
        for key in ('theme', 'description'):
            add(photos, gallery.get(key))
        if isinstance(gallery.get('theme'), str):
            for theme in gallery['theme'].split(' & '):
                add(photos, theme.strip())
    return {'promotions': sorted(promos), 'galleries': sorted(photos)}


def public_galleries(mask):
    # Firestore verifies the query itself before returning any documents.
    # An unfiltered collection listing would also include archived sets.
    query = {
        "from": [{"collectionId": "photo_sets"}],
        "select": {"fields": [{"fieldPath": key} for key in mask]},
        "where": {"fieldFilter": {"field": {"fieldPath": "archived"},
                                  "op": "EQUAL", "value": {"booleanValue": False}}},
    }
    request = Request(BASE.rstrip('/') + ':runQuery', json.dumps({"structuredQuery": query}).encode(),
                      {'Content-Type': 'application/json'})
    with urlopen(request, timeout=30) as resp:
        for row in json.load(resp):
            if 'document' in row:
                yield fields(row['document'])


def fetch_public(covers=None):
    flags = ['archived', 'private', 'draft', 'published']
    promotions = list(documents('promotions', ['pageData', 'slug', 'isDefault', *flags]))
    if covers is not None:
        from covers import public_covers
        mask = urlencode({'mask.fieldPaths': ['heroImage', 'aboutHeroImage', 'profileImage']}, doseq=True)
        with urlopen(BASE + 'settings/home_gallery?' + mask, timeout=20) as response:
            covers.update(public_covers(fields(json.load(response)), promotions))
    return collect(promotions, public_galleries(['theme', 'description', *flags]))


if __name__ == '__main__':
    data = fetch_public()
    with open('.locale-work/public.json', 'w', encoding='utf-8') as file:
        json.dump(data, file, ensure_ascii=False)
    print({key: len(lines) for key, lines in data.items()})
