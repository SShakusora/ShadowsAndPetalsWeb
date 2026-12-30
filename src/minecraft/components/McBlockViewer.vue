<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {
  AmbientLight,
  Box3,
  DirectionalLight,
  GridHelper,
  NoToneMapping,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer
} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import type {BuiltScene} from '../rendering/scene'
import {buildModelScene} from '../rendering/scene'
import type {PreviewRequest} from '../models/types'

const props = withDefaults(defineProps<{
  request: PreviewRequest;
  autoRotate?: boolean;
  showGrid?: boolean
}>(), {autoRotate: false, showGrid: true})
const emit = defineEmits<{ loaded: [vertices: number]; error: [message: string] }>()
const host = ref<HTMLDivElement>(), status = ref(''), failure = ref('')
let renderer: WebGLRenderer | undefined, controls: OrbitControls | undefined, camera: PerspectiveCamera | undefined,
    scene: Scene | undefined
let grid: GridHelper | undefined, current: BuiltScene | undefined, resize: ResizeObserver | undefined,
    visibility: IntersectionObserver | undefined
let token = 0, frame = 0, visible = true, disposed = false, dragging = false, distanceScale = 1, animStart = 0
let loadedId = '', loadedKind = '', loadedSize = ''
const draw = () => {
  if (renderer && scene && camera) renderer.render(scene, camera)
}

function needsLoop() {
  return visible && !disposed && ((props.autoRotate && !dragging) || !!current?.update)
}

function animate(now: number) {
  frame = 0;
  if (!needsLoop()) return;
  if (props.autoRotate && !dragging) controls?.update();
  if (current?.update) current.update((now - animStart) / 1000);
  draw();
  frame = requestAnimationFrame(animate)
}

function schedule() {
  if (!frame && needsLoop()) frame = requestAnimationFrame(animate)
}

function onDragStart() {
  dragging = true
  if (controls) controls.autoRotate = false
  if (!current?.update) {
    cancelAnimationFrame(frame)
    frame = 0
  }
}

function onDragEnd() {
  dragging = false
  if (controls) controls.autoRotate = props.autoRotate
  schedule()
}

function resetView() {
  camera?.position.set(1.9 * distanceScale, 1.45 * distanceScale, 2.2 * distanceScale);
  controls?.target.set(0, 0, 0);
  controls?.update();
  draw()
}

defineExpose({resetView})

async function load() {
  if (!scene) return
  const generation = ++token;
  const targetId = props.request.id;
  const targetKind = props.request.kind;
  const targetSize = props.request.properties?.size ?? '';
  const sameModel = loadedId === targetId && loadedKind === targetKind && loadedSize === targetSize;
  status.value = '';
  failure.value = ''
  if (!sameModel && current) {
    scene.remove(current.group);
    current.dispose();
    current = undefined;
    draw()
  }
  try {
    const built = await buildModelScene(props.request)
    if (disposed || generation !== token) {
      built.dispose();
      return
    }
    if (current) {
      scene.remove(current.group);
      current.dispose();
    }
    current = built;
    loadedId = targetId;
    loadedKind = targetKind;
    loadedSize = targetSize;
    if (!sameModel || !animStart) animStart = performance.now();
    scene.add(built.group)
    const bounds = new Box3().setFromObject(built.group), center = bounds.getCenter(new Vector3()),
        size = bounds.getSize(new Vector3())
    built.group.position.sub(center);
    if (grid) grid.position.y = -size.y / 2 - .003
    distanceScale = Math.max(1, Math.max(...size.toArray()) / 1.4)
    if (!sameModel) resetView();
    if (built.update) built.update((performance.now() - animStart) / 1000);
    status.value = built.warnings.join(' ');
    emit('loaded', built.group.userData.vertexCount as number);
    draw();
    schedule()
  } catch (reason) {
    if (disposed || generation !== token) return;
    loadedId = '';
    loadedKind = '';
    loadedSize = '';
    failure.value = reason instanceof Error ? reason.message : String(reason);
    status.value = '';
    emit('error', failure.value)
  }
}

watch(() => props.request, load, {deep: true})
watch(() => props.showGrid, value => {
  if (grid) grid.visible = value;
  draw()
})
watch(() => props.autoRotate, value => {
  if (controls) controls.autoRotate = value && !dragging;
  if (needsLoop()) schedule(); else {
    cancelAnimationFrame(frame);
    frame = 0
  }
})

function onKey(event: KeyboardEvent) {
  if (!camera || !controls) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    camera.position.applyAxisAngle(new Vector3(0, 1, 0), event.key === 'ArrowLeft' ? -.15 : .15)
  } else if (event.key === '+' || event.key === '=') {
    event.preventDefault();
    camera.position.multiplyScalar(.9)
  } else if (event.key === '-') {
    event.preventDefault();
    camera.position.multiplyScalar(1.1)
  } else if (event.key === 'Home') {
    event.preventDefault();
    resetView()
  } else return
  camera.position.clampLength(1.2, 12);
  controls.update();
  draw()
}

onMounted(() => {
  try {
    renderer = new WebGLRenderer({alpha: true, antialias: false});
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NoToneMapping;
    renderer.setClearColor(0, 0)
    renderer.domElement.setAttribute('aria-label', '可拖动旋转、滚轮缩放的 Minecraft 模型');
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.tabIndex = 0
    host.value!.append(renderer.domElement);
    scene = new Scene();
    scene.add(new AmbientLight(0xffffff, 1.4))
    const light = new DirectionalLight(0xffffff, 2.2);
    light.position.set(-3, 5, 5);
    scene.add(light)
    const fill = new DirectionalLight(0xc2d8ff, .5);
    fill.position.set(3, 1, -3);
    scene.add(fill)
    grid = new GridHelper(4, 16, 0x56615b, 0x313b35);
    grid.visible = props.showGrid;
    scene.add(grid)
    camera = new PerspectiveCamera(35, 1, .01, 100);
    controls = new OrbitControls(camera, renderer.domElement)
    controls.enablePan = false;
    controls.minDistance = 1.2;
    controls.maxDistance = 12;
    controls.autoRotate = props.autoRotate;
    controls.autoRotateSpeed = 1.4;
    controls.addEventListener('change', draw)
    controls.addEventListener('start', onDragStart)
    controls.addEventListener('end', onDragEnd)
    renderer.domElement.addEventListener('keydown', onKey)
    resize = new ResizeObserver(() => {
      const width = host.value!.clientWidth, height = host.value!.clientHeight;
      if (!width || !height || !renderer || !camera) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      draw()
    });
    resize.observe(host.value!)
    visibility = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible) {
        draw();
        schedule()
      } else {
        cancelAnimationFrame(frame);
        frame = 0
      }
    });
    visibility.observe(host.value!)
    resetView();
    void load()
  } catch (reason) {
    failure.value = `无法启动 WebGL：${reason instanceof Error ? reason.message : String(reason)}`;
    emit('error', failure.value)
  }
})
onBeforeUnmount(() => {
  disposed = true;
  token++;
  cancelAnimationFrame(frame);
  resize?.disconnect();
  visibility?.disconnect();
  renderer?.domElement.removeEventListener('keydown', onKey);
  controls?.removeEventListener('start', onDragStart);
  controls?.removeEventListener('end', onDragEnd);
  controls?.dispose();
  current?.dispose();
  grid?.geometry.dispose();
  if (grid) {
    const materials = Array.isArray(grid.material) ? grid.material : [grid.material];
    materials.forEach(m => m.dispose())
  }
  renderer?.dispose();
  renderer?.forceContextLoss()
})
</script>
<template>
  <div class="model-viewer">
    <div ref="host" class="canvas-host"></div>
    <div v-if="failure" class="viewer-message error" role="alert">{{ failure }}</div>
    <div v-else-if="status" class="viewer-message" role="status">{{ status }}</div>
  </div>
</template>
<style scoped>
.model-viewer {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 320px
}

.canvas-host {
  position: absolute;
  inset: 0;
  touch-action: none
}

.canvas-host :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
  outline-offset: -4px
}

.viewer-message {
  position: absolute;
  bottom: 18px;
  left: 20px;
  right: 20px;
  padding: 12px;
  background: #17241fe8;
  border: 1px solid #415b4d;
  color: #cbdacc;
  font-size: 13px;
  pointer-events: none
}

.error {
  color: #ffbfae;
  border-color: #985c4e
}
</style>
