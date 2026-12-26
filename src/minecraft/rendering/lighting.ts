import {
    Color,
    Matrix4,
    ShaderMaterial,
    SRGBColorSpace,
    Texture,
    Vector3,
} from 'three'
import type {RenderLayer} from '../models/types'

export const MINECRAFT_LIGHT_POWER = 0.6
export const MINECRAFT_AMBIENT_LIGHT = 0.4

export type GuiLight = 'front' | 'side'

// From Minecraft 1.21.1 com.mojang.blaze3d.platform.Lighting
const DIFFUSE_LIGHT_0 = new Vector3(0.2, 1.0, -0.7).normalize()
const DIFFUSE_LIGHT_1 = new Vector3(-0.2, 1.0, 0.7).normalize()

function makeRotY(angle: number): Matrix4 {
    return new Matrix4().makeRotationY(angle)
}

function makeRotX(angle: number): Matrix4 {
    return new Matrix4().makeRotationX(angle)
}

// From com.mojang.blaze3d.platform.GlStateManager:
// setupGui3DDiffuseLighting: scaling(1, -1, 1) * rotateYXZ(1.0821041, 3.2375858, 0) * rotateYXZ(-PI/8, 3*PI/4, 0)
// GuiGraphics.renderItem applies pose.scale(16, -16, 16), flipping normal Y via PoseStack.Pose.normal.
// In Three.js Y-up space, that Y-flip cancels the leading scaling(1, -1, 1).
const SIDE_LIGHT_MATRIX = new Matrix4()
    .multiply(makeRotY(1.0821041))
    .multiply(makeRotX(3.2375858))
    .multiply(makeRotY(-Math.PI / 8))
    .multiply(makeRotX((Math.PI * 3) / 4))

// setupGuiFlatDiffuseLighting: rotationY(-PI/8) * rotateX(3*PI/4)
// Apply scaling(1, -1, 1) to account for GuiGraphics.renderItem's Y-flip into Three.js Y-up space.
const FRONT_LIGHT_MATRIX = new Matrix4()
    .makeScale(1, -1, 1)
    .multiply(makeRotY(-Math.PI / 8))
    .multiply(makeRotX((Math.PI * 3) / 4))

const SIDE_LIGHT_0 = DIFFUSE_LIGHT_0.clone().transformDirection(SIDE_LIGHT_MATRIX)
const SIDE_LIGHT_1 = DIFFUSE_LIGHT_1.clone().transformDirection(SIDE_LIGHT_MATRIX)

const FRONT_LIGHT_0 = DIFFUSE_LIGHT_0.clone().transformDirection(FRONT_LIGHT_MATRIX)
const FRONT_LIGHT_1 = DIFFUSE_LIGHT_1.clone().transformDirection(FRONT_LIGHT_MATRIX)

export function getMinecraftGuiLights(guiLight: GuiLight): { light0: Vector3; light1: Vector3 } {
    if (guiLight === 'front') {
        return {light0: FRONT_LIGHT_0.clone(), light1: FRONT_LIGHT_1.clone()}
    }
    return {light0: SIDE_LIGHT_0.clone(), light1: SIDE_LIGHT_1.clone()}
}

export function computeMinecraftMixLight(worldNormal: Vector3, guiLight: GuiLight): number {
    const n = worldNormal.clone()
    if (n.lengthSq() === 0) {
        n.set(0, 0, 1)
    } else {
        n.normalize()
    }
    const {light0, light1} = getMinecraftGuiLights(guiLight)
    const l0 = Math.max(0, light0.dot(n))
    const l1 = Math.max(0, light1.dot(n))
    return Math.min(1, (l0 + l1) * MINECRAFT_LIGHT_POWER + MINECRAFT_AMBIENT_LIGHT)
}

export function parseSrgbColor(cssColor: string): Vector3 {
    const color = new Color(cssColor)
    const rgb = {r: 0, g: 0, b: 0}
    color.getRGB(rgb, SRGBColorSpace)
    return new Vector3(rgb.r, rgb.g, rgb.b)
}

const VERTEX_SHADER = `
uniform vec3 uLight0Direction;
uniform vec3 uLight1Direction;
varying vec2 vUv;
varying float vLight;

void main() {
  vUv = uv;
  vec3 transformedNormal = normalMatrix * normal;
  float normalLen = length(transformedNormal);
  vec3 worldNormal = normalLen > 0.0 ? transformedNormal / normalLen : vec3(0.0, 0.0, 1.0);
  float light0 = max(0.0, dot(uLight0Direction, worldNormal));
  float light1 = max(0.0, dot(uLight1Direction, worldNormal));
  vLight = min(1.0, (light0 + light1) * 0.6 + 0.4);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const FRAGMENT_SHADER = `
uniform sampler2D uMap;
uniform vec3 uTint;
uniform float uAlphaTest;
varying vec2 vUv;
varying float vLight;

void main() {
  vec4 texel = texture2D(uMap, vUv);
  if (texel.a < uAlphaTest) {
    discard;
  }
  gl_FragColor = vec4(texel.rgb * uTint * vLight, texel.a);
}
`

export function createMinecraftGuiMaterial(options: {
    map: Texture
    tint: string
    layer: RenderLayer
    guiLight: GuiLight
}): ShaderMaterial {
    const {light0, light1} = getMinecraftGuiLights(options.guiLight)
    return new ShaderMaterial({
        uniforms: {
            uMap: {value: options.map},
            uTint: {value: parseSrgbColor(options.tint)},
            uLight0Direction: {value: light0},
            uLight1Direction: {value: light1},
            uAlphaTest: {value: options.layer === 'cutout' ? 0.1 : 0.0},
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        toneMapped: false,
        transparent: options.layer === 'translucent',
        depthWrite: options.layer !== 'translucent',
    })
}
