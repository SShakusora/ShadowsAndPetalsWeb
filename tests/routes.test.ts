import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
    CORE_MOD_GITHUB_URL,
    PAGE_HASH,
    pageTitleFor,
    parsePageFromHash,
} from '../src/wiki/routes.ts'

test('parsePageFromHash maps empty, home, and unknown hashes to home', () => {
    for (const hash of ['', '#', '#/', '#home', '#/home', '#top', '#unknown']) {
        assert.equal(parsePageFromHash(hash), 'home', `Expected home for "${hash}"`)
    }
})

test('parsePageFromHash maps wiki routes and legacy catalog hashes to wiki', () => {
    for (const hash of ['#/wiki', '#/wiki/', '#wiki', '#catalog', '#/catalog', '#items', '#/wiki?q=red', '#/wiki/bonsai']) {
        assert.equal(parsePageFromHash(hash), 'wiki', `Expected wiki for "${hash}"`)
    }
})

test('route constants and titles match expected targets', () => {
    assert.equal(PAGE_HASH.home, '#/')
    assert.equal(PAGE_HASH.wiki, '#/wiki')
    assert.equal(CORE_MOD_GITHUB_URL, 'https://github.com/SShakusora/ShadowsAndPetals')
    assert.equal(pageTitleFor('home'), '织影落花 · Shadows and Petals')
    assert.equal(pageTitleFor('wiki'), '织影落花 · Wiki')
})
