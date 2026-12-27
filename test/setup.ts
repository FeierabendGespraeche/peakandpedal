import 'fake-indexeddb/auto';
if (!Blob.prototype.arrayBuffer) Blob.prototype.arrayBuffer = function () { return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as ArrayBuffer); r.onerror = () => no(r.error); r.readAsArrayBuffer(this); }); };
Object.defineProperty(window, 'matchMedia', { value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
// The map itself needs a real browser and is covered by the browser tests.
import { vi } from 'vitest';
vi.mock('maplibre-contour', () => ({ default: { DemSource: class { manager = {}; } } }));
vi.mock('maplibre-gl', () => ({ Map: class {}, Marker: class {}, AttributionControl: class {}, addProtocol() {}, setWorkerUrl() {} }));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: '' }));
