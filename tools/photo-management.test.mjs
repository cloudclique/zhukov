// Run with node --test tools/photo-management.test.mjs. No credentials or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mediaKeys, cleanReferences, updateTags } from '../photoshoots/media-cleanup.js';
import { tags, tagEditor } from '../photoshoots/tags.js';
import { filterSets } from '../photoshoots/collection.js';

const origin = 'https://studio.example';
const media = mediaKeys(origin);
const set = (id, urls, fields) => ({ id, single: false, data: { urls, ...fields } });
const a = origin + '/a.webp', b = origin + '/b.webp', cover = origin + '/cover.webp';
const thumb = origin + '/a_thumb_123.webp';
const paid = origin + '/collections/v1/paid/' + 'a'.repeat(36) + '/' + 'b'.repeat(36) + '.webp';

test('multi-tag suggestions, trimming and per-theme filtering', () => {
    const field = tagEditor('Maya & Jean & ');
    assert.equal(field.matches('maya'), false);
    assert.equal(field.matches('Alex'), true);
    assert.equal(field.pick('Alex'), 'Maya & Jean & Alex');
    assert.equal(tagEditor('Maya & je').pick('Jean'), 'Maya & Jean');
    assert.deepEqual(tags(['Maya & maya', 'R&B & Jazz &']), ['Maya','R&B','Jazz']);
    const combined = { categoryId: 'A', theme: 'Street & Glamour' };
    const single = { categoryId: 'single-shots', urls: [a,b], photoThemes: { [a]: 'Glamour & Nature' } };
    assert.deepEqual(filterSets([combined, single], 't:glamour'), [combined, { ...single, urls: [a] }]);
    assert.deepEqual(filterSets([combined, single], '-'), [{ ...single, urls: [b] }]);
});

test('one image cleans flags, aliases, legacy metadata and nested references', () => {
    const shoot = set('A', [a,b], { thumbUrls: { [a]: thumb }, archived_photos: [a], archivedUrls: [a],
        adultUrls: [a], sale: { adult: true }, aspectRatios: { [a]: .8, [b]: .6 }, setCoverUrl: cover });
    const plan = media.plan([shoot], 'A', [a]);
    assert.deepEqual(plan.writes.get(shoot), { urls: [b], thumbUrls: {}, archived_photos: [], archivedUrls: [],
        adultUrls: [], sale: { adult: false }, aspectRatios: { [b]: .6 }, setCoverUrl: cover });
    const match = media.match(plan.unused);
    assert.ok(match(thumb) && match(a + '?v=1') && !match(b) && !match(cover));
    assert.deepEqual(cleanReferences({ slots: [{ url: a }, { url: b }], elements: [
        { type: 'image', content: thumb }, { type: 'text', content: 'Keep' }] }, match),
    { slots: [null, { url: b }], elements: [{ type: 'text', content: 'Keep' }] });
    assert.throws(() => media.plan([shoot], 'A', [a,cover]));
    assert.throws(() => media.plan([shoot], 'missing'));
});

test('a thumbnail cannot select a second photo or remove its preview', () => {
    const shared = set('A', [a,b], { thumbUrls: { [a]: thumb, [b]: a } });
    const plan = media.plan([shared], 'A', [a]);
    assert.deepEqual(plan.writes.get(shared), { urls: [b], thumbUrls: { [b]: a } });
    assert.deepEqual(media.storageTargets(plan.unused), ['a_thumb_123.webp']);
    assert.throws(() => media.plan([shared], 'A', [thumb]));
    const other = media.plan([shared], 'A', [b]);
    assert.deepEqual(other.writes.get(shared), { urls: [a], thumbUrls: { [a]: thumb } });
    assert.deepEqual(media.storageTargets(other.unused), ['b.webp', 'b_thumb.webp']);
});

test('preserve archived, shared and same-ID single photos, including private variants', () => {
    const source = set('A', [a,b,paid], { setCoverUrl: cover, thumbUrls: { [a]: thumb } });
    const archived = set('B', [a,paid.replace('/paid/', '/free/').replace('.webp','_thumb.webp')],
        { archived: true, thumbUrls: { [a]: thumb } });
    const single = { id: 'A', single: true, data: { url: b } };
    const plan = media.plan([source, archived, single], 'A');
    assert.equal(plan.writes.size, 1);
    assert.deepEqual(media.storageTargets(plan.unused), ['cover.webp','cover_thumb.webp']);
    assert.equal(media.plan([source], 'A', [a,b,paid]).writes.get(source), null);
    assert.equal(media.plan([source, single], 'single-shots', [b]).unused.length, 0);
    assert.deepEqual(media.storageTargets([paid, paid.replace('.webp','_thumb.webp')]), [paid.slice(origin.length + 1)]);
    assert.deepEqual(media.storageTargets(['https://i.ibb.co/example/a.webp', origin + '.example/a.webp']), []);
});

test('only remove names and themes on their last use, including combined and repeated names', () => {
    const deleted = set('A', [a], { modelName: 'Ada & Jane', theme: 'Studio & Portrait', categoryName: 'City' });
    const kept = set('B', [b], { modelName: 'JANE & Erin', theme: 'Portrait', categoryName: 'City' });
    const metadata = { categories: [{id:'A', name:'City'}], models: ['Ada','Jane','Erin'], themes: ['Studio & Portrait'] };
    assert.deepEqual(updateTags(metadata, [deleted.data], [kept], deleted), {
        categories: [{ id:'B', name:'City' }], models: ['Jane','Erin'], themes: ['Portrait']
    });
});
