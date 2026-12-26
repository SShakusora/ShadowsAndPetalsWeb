import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Euler, Matrix4, Vector3} from 'three'
import {
    computeMinecraftMixLight,
    getMinecraftGuiLights,
    parseSrgbColor,
} from '../src/minecraft/rendering/lighting.ts'

function assertClose(actual: number, expected: number, tolerance: number, label: string) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `${label}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
    )
}

function rotateGuiNormal(normal: [number, number, number]): Vector3 {
    const deg = Math.PI / 180
    const matrix = new Matrix4().makeRotationFromEuler(new Euler(30 * deg, 225 * deg, 0, 'XYZ'))
    return new Vector3(...normal).transformDirection(matrix)
}

test('getMinecraftGuiLights matches Minecraft 1.21.1 JOML side and front light vectors', () => {
    const side = getMinecraftGuiLights('side')
    assertClose(side.light0.x, -0.933439, 1e-5, 'side.light0.x')
    assertClose(side.light0.y, 0.262695, 1e-5, 'side.light0.y')
    assertClose(side.light0.z, -0.244300, 1e-5, 'side.light0.z')
    assertClose(side.light1.x, -0.103571, 1e-5, 'side.light1.x')
    assertClose(side.light1.y, 0.976607, 1e-5, 'side.light1.y')
    assertClose(side.light1.z, 0.188446, 1e-5, 'side.light1.z')

    const front = getMinecraftGuiLights('front')
    assertClose(front.light0.x, -0.222519, 1e-5, 'front.light0.x')
    assertClose(front.light0.y, 0.171499, 1e-5, 'front.light0.y')
    assertClose(front.light0.z, 0.959726, 1e-5, 'front.light0.z')
    assertClose(front.light1.x, -0.215012, 1e-5, 'front.light1.x')
    assertClose(front.light1.y, 0.971825, 1e-5, 'front.light1.y')
    assertClose(front.light1.z, 0.096568, 1e-5, 'front.light1.z')
})

test('computeMinecraftMixLight matches standard block face brightness for side gui_light', () => {
    assertClose(computeMinecraftMixLight(rotateGuiNormal([0, 1, 0]), 'side'), 1.0, 1e-5, 'side up')
    assertClose(computeMinecraftMixLight(rotateGuiNormal([1, 0, 0]), 'side'), 0.6505, 1e-3, 'side east/left')
    assertClose(computeMinecraftMixLight(rotateGuiNormal([0, 0, -1]), 'side'), 0.4, 1e-5, 'side north/right')
})

test('computeMinecraftMixLight matches flat sprite and 3D cube brightness for front gui_light', () => {
    assertClose(computeMinecraftMixLight(new Vector3(0, 0, 1), 'front'), 1.0, 1e-5, 'front flat sprite')
    assertClose(computeMinecraftMixLight(rotateGuiNormal([0, 1, 0]), 'front'), 1.0, 1e-5, 'front up')
    assertClose(computeMinecraftMixLight(rotateGuiNormal([1, 0, 0]), 'front'), 0.8107, 1e-3, 'front east/left')
    assertClose(computeMinecraftMixLight(rotateGuiNormal([0, 0, -1]), 'front'), 0.6218, 1e-3, 'front north/right')
})

test('parseSrgbColor returns raw sRGB channels without linear conversion', () => {
    const gray = parseSrgbColor('#808080')
    assertClose(gray.x, 128 / 255, 1e-4, 'gray.r')
    assertClose(gray.y, 128 / 255, 1e-4, 'gray.g')
    assertClose(gray.z, 128 / 255, 1e-4, 'gray.b')

    const white = parseSrgbColor('#ffffff')
    assertClose(white.x, 1, 1e-5, 'white.r')
    assertClose(white.y, 1, 1e-5, 'white.g')
    assertClose(white.z, 1, 1e-5, 'white.b')
})
