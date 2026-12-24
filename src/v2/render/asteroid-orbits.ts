import * as THREE from 'three';
import type { AsteroidBody, AsteroidBodyId } from '../core/constants/asteroids.js';
import {
  sampleOrbitEllipse,
  type KeplerianElements,
  type OrbitSamplePoint,
} from '../core/propagators/keplerian.js';

// S-S17-FRONTB-BATCH-2026-08-11-A (B0 orbit-contrast toning): base color
// 0x8ea0b8 -> 0xaebbd0, base opacity 0.12 -> 0.18 so unfocused orbit lines
// read at default zoom without going neon.
//
// Focused opacity 0.6 -> 0.75 (cold-reader gate): the focused body's own
// orbit rendered as a thin dim diagonal that was hard to trace — a
// PRE-EXISTING defect, not a regression from the base-opacity change above.
// The focused line has to stay clearly separable from the 0.18 field it sits
// in, which is the whole point of highlighting it.
export const ASTEROID_ORBIT_BASE_COLOR_HEX = 0xaebbd0;
export const ASTEROID_ORBIT_BASE_OPACITY = 0.18;
export const ASTEROID_ORBIT_FOCUSED_OPACITY = 0.75;
export const ASTEROID_ORBIT_MAIN_BELT_SEGMENTS = 64;
export const ASTEROID_ORBIT_HIGH_DETAIL_SEGMENTS = 128;
/** S21 UI-R2 / LR-R4: the drawn line may leave the true ellipse by at most this many CSS px at the current camera. */
export const ASTEROID_ORBIT_MAX_SAG_PX = 0.5;
// Halvings allowed per starting segment. The sag bound is met far earlier: the camera's near distance floors it.
const MAX_ORBIT_SPLIT_DEPTH = 40;
const VIEW_KEY_LENGTH = 10;

export interface AsteroidOrbitRange {
  readonly bodyId: AsteroidBodyId;
  readonly vertexOffset: number;
  readonly vertexCount: number;
  readonly segmentCount: number;
  readonly samples: readonly OrbitSamplePoint[];
}

// The batch as created is the fixed-count polygon below, before any camera is known. AsteroidRenderer hands its geometry
// to an AdaptiveOrbitLines on the first update, before the first frame is drawn; from then on the ranges describe only
// the starting polygon, not the vertices on screen.
export interface AsteroidOrbitBatch {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.LineBasicMaterial;
  readonly lineSegments: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  readonly rangesByBodyId: ReadonlyMap<AsteroidBodyId, AsteroidOrbitRange>;
}

export function getAsteroidOrbitSegmentCount(asteroid: Pick<AsteroidBody, 'elements' | 'isCuratedNea'>): number {
  return asteroid.isCuratedNea || asteroid.elements.e >= 0.35
    ? ASTEROID_ORBIT_HIGH_DETAIL_SEGMENTS
    : ASTEROID_ORBIT_MAIN_BELT_SEGMENTS;
}

export function createAsteroidOrbitBatch(
  asteroids: readonly AsteroidBody[],
): AsteroidOrbitBatch {
  if (asteroids.length === 0) {
    throw new Error('Asteroid orbit batch requires at least one asteroid');
  }

  const rangesByBodyId = new Map<AsteroidBodyId, AsteroidOrbitRange>();
  const totalVertexCount = asteroids.reduce(
    (sum, asteroid) => sum + getAsteroidOrbitSegmentCount(asteroid) * 2,
    0,
  );
  const positions = new Float32Array(totalVertexCount * 3);
  let vertexOffset = 0;

  for (const asteroid of asteroids) {
    const segmentCount = getAsteroidOrbitSegmentCount(asteroid);
    const samples = sampleOrbitEllipse(asteroid.elements, segmentCount);
    const orbitVertexOffset = vertexOffset;

    for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex += 1) {
      const start = samples[segmentIndex];
      const end = samples[segmentIndex + 1];
      const base = vertexOffset * 3;
      positions[base] = Math.fround(start.x);
      positions[base + 1] = Math.fround(start.y);
      positions[base + 2] = Math.fround(start.z);
      positions[base + 3] = Math.fround(end.x);
      positions[base + 4] = Math.fround(end.y);
      positions[base + 5] = Math.fround(end.z);
      vertexOffset += 2;
    }

    rangesByBodyId.set(asteroid.bodyId, {
      bodyId: asteroid.bodyId,
      vertexOffset: orbitVertexOffset,
      vertexCount: segmentCount * 2,
      segmentCount,
      samples,
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();

  const material = new THREE.LineBasicMaterial({
    color: ASTEROID_ORBIT_BASE_COLOR_HEX,
    opacity: ASTEROID_ORBIT_BASE_OPACITY,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const lineSegments = new THREE.LineSegments(geometry, material);
  lineSegments.name = 'asteroid-orbit-batch';

  return {
    geometry,
    material,
    lineSegments,
    rangesByBodyId,
  };
}

interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** What the screen-space rule needs from the camera. Positions are in metres; the camera is relative to the anchor. */
export interface OrbitLineView {
  readonly anchorPositionM: Vec3;
  readonly cameraPositionM: Vec3;
  readonly cameraNearM: number;
  readonly fovRad: number;
  readonly aspect: number;
  readonly viewportHeightPx: number;
}

export interface OrbitLineSource {
  readonly elements: KeplerianElements;
  /** Starting segments, even in eccentric anomaly from the body. The adaptive rule only ever adds to them. */
  readonly minSegments: number;
}

interface OrbitEllipse {
  readonly aM: number;
  readonly bM: number;
  readonly e: number;
  /** Unit vectors in the canonical frame: towards perihelion, and 90 degrees ahead of it in the orbit plane. */
  readonly towardsPerihelion: Vec3;
  readonly aheadOfPerihelion: Vec3;
  readonly minSegments: number;
}

function createOrbitEllipse(source: OrbitLineSource): OrbitEllipse {
  // The kernel's own samples at true anomaly 0 and 90 degrees carry its frame rotation, so it is not repeated here.
  const [perihelion, quadrature] = sampleOrbitEllipse(source.elements, 4);
  const unit = (sample: OrbitSamplePoint): Vec3 => {
    const length = Math.hypot(sample.x, sample.y, sample.z);
    return { x: sample.x / length, y: sample.y / length, z: sample.z / length };
  };
  const { aM, e } = source.elements;
  return {
    aM,
    bM: aM * Math.sqrt(1 - e * e),
    e,
    towardsPerihelion: unit(perihelion),
    aheadOfPerihelion: unit(quadrature),
    minSegments: source.minSegments,
  };
}

/**
 * Largest sag / camera-distance ratio that stays within ASTEROID_ORBIT_MAX_SAG_PX anywhere on screen. An offset d at
 * camera distance R and view depth z moves a point by at most f * d * R / z^2 px, and R / z is largest at the corner of
 * the view, where (R / z)^2 = 1 + tan^2(fov / 2) * (1 + aspect^2).
 */
function maxSagPerDistance(view: OrbitLineView): number {
  const tanHalfFov = Math.tan(view.fovRad / 2);
  const focalLengthPx = view.viewportHeightPx / (2 * tanHalfFov);
  const cornerStretch = 1 + tanHalfFov * tanHalfFov * (1 + view.aspect * view.aspect);
  return ASTEROID_ORBIT_MAX_SAG_PX / (focalLengthPx * cornerStretch);
}

/** Appends one closed orbit to out as x, y, z triples relative to the anchor (Float64), starting and ending at the body. */
function appendOrbitVertices(ellipse: OrbitEllipse, bodyPositionM: Vec3, view: OrbitLineView, out: number[]): void {
  const { aM, bM, e, towardsPerihelion: p, aheadOfPerihelion: q, minSegments } = ellipse;
  const { anchorPositionM: anchor, cameraPositionM: camera, cameraNearM } = view;
  const maxRatio = maxSagPerDistance(view);

  const addSegment = (
    e0: number, x0: number, y0: number, z0: number,
    e1: number, x1: number, y1: number, z1: number,
    depth: number,
  ): void => {
    const halfStep = (e1 - e0) / 2;
    const middle = e0 + halfStep;
    const cosMiddle = Math.cos(middle);
    const sinMiddle = Math.sin(middle);
    // Exact sag of an ellipse chord: the arc is farthest from it at the middle eccentric anomaly. This closed form has
    // no difference of nearly equal positions, so it stays accurate for chords of a few metres.
    const sinQuarter = Math.sin(halfStep / 2);
    const sagM = (2 * sinQuarter * sinQuarter * aM * bM) / Math.hypot(aM * sinMiddle, bM * cosMiddle);

    const chordX = x1 - x0;
    const chordY = y1 - y0;
    const chordZ = z1 - z0;
    const toCameraX = camera.x - x0;
    const toCameraY = camera.y - y0;
    const toCameraZ = camera.z - z0;
    const chordLengthSquared = chordX * chordX + chordY * chordY + chordZ * chordZ;
    const along = chordLengthSquared > 0
      ? Math.min(1, Math.max(0, (toCameraX * chordX + toCameraY * chordY + toCameraZ * chordZ) / chordLengthSquared))
      : 0;
    const chordDistanceM = Math.hypot(
      toCameraX - along * chordX,
      toCameraY - along * chordY,
      toCameraZ - along * chordZ,
    );
    // Every point of the arc lies within one sag of the chord; nothing nearer than the near plane is drawn.
    const nearestDrawnM = Math.max(chordDistanceM - sagM, cameraNearM);

    if (sagM > maxRatio * nearestDrawnM && depth < MAX_ORBIT_SPLIT_DEPTH) {
      const u = aM * (cosMiddle - e);
      const v = bM * sinMiddle;
      const x = u * p.x + v * q.x - anchor.x;
      const y = u * p.y + v * q.y - anchor.y;
      const z = u * p.z + v * q.z - anchor.z;
      addSegment(e0, x0, y0, z0, middle, x, y, z, depth + 1);
      addSegment(middle, x, y, z, e1, x1, y1, z1, depth + 1);
      return;
    }
    out.push(x1, y1, z1);
  };

  const bodyU = bodyPositionM.x * p.x + bodyPositionM.y * p.y + bodyPositionM.z * p.z;
  const bodyV = bodyPositionM.x * q.x + bodyPositionM.y * q.y + bodyPositionM.z * q.z;
  const bodyE = Math.atan2(bodyV / bM, bodyU / aM + e);
  const bodyX = bodyPositionM.x - anchor.x;
  const bodyY = bodyPositionM.y - anchor.y;
  const bodyZ = bodyPositionM.z - anchor.z;
  out.push(bodyX, bodyY, bodyZ);
  let e0 = bodyE;
  let x0 = bodyX;
  let y0 = bodyY;
  let z0 = bodyZ;
  for (let segment = 1; segment <= minSegments; segment += 1) {
    const e1 = bodyE + (segment / minSegments) * 2 * Math.PI;
    let x1 = bodyX;
    let y1 = bodyY;
    let z1 = bodyZ;
    if (segment < minSegments) {
      const u = aM * (Math.cos(e1) - e);
      const v = bM * Math.sin(e1);
      x1 = u * p.x + v * q.x - anchor.x;
      y1 = u * p.y + v * q.y - anchor.y;
      z1 = u * p.z + v * q.z - anchor.z;
    }
    addSegment(e0, x0, y0, z0, e1, x1, y1, z1, 0);
    e0 = e1;
    x0 = x1;
    y0 = y1;
    z0 = z1;
  }
}

/**
 * S21 UI-R2 / LR-R4: keeps a line geometry within ASTEROID_ORBIT_MAX_SAG_PX of its true ellipses at the current camera,
 * with a vertex at each body's current position. Vertices are subtracted from the anchor in Float64 and only then stored
 * as Float32: heliocentric Float32 vertices alone put a body up to tens of thousands of px off its own line.
 *
 * update() compares every input the vertices depend on with the inputs of the last build, by value, so no caller has to
 * announce a change: zoom, pan, orbit drag, focus transition, resize and new positions all rebuild on the next update.
 */
export class AdaptiveOrbitLines {
  private readonly ellipses: readonly OrbitEllipse[];
  private readonly nextInputs: Float64Array;
  private readonly builtInputs: Float64Array;
  private readonly orbitVertices: number[] = [];
  private positions = new Float32Array(0);
  private builds = 0;

  constructor(
    private readonly geometry: THREE.BufferGeometry,
    sources: readonly OrbitLineSource[],
    /** 'strip' for one orbit on a THREE.Line; 'pairs' for any number of orbits on a THREE.LineSegments. */
    private readonly layout: 'strip' | 'pairs',
  ) {
    if (layout === 'strip' && sources.length !== 1) {
      throw new Error('A line strip holds exactly one orbit');
    }
    this.ellipses = sources.map(createOrbitEllipse);
    this.nextInputs = new Float64Array(VIEW_KEY_LENGTH + sources.length * 3);
    this.builtInputs = new Float64Array(this.nextInputs.length).fill(Number.NaN);
  }

  /** Number of times the vertices were rebuilt. */
  getBuildCount(): number {
    return this.builds;
  }

  /** Rebuilds the vertices if any input changed since the last build. Body positions are heliocentric, in source order. */
  update(bodyPositionsM: readonly Vec3[], view: OrbitLineView): boolean {
    if (bodyPositionsM.length !== this.ellipses.length) {
      throw new Error(`Expected ${this.ellipses.length} body positions, received ${bodyPositionsM.length}`);
    }
    const inputs = this.nextInputs;
    inputs[0] = view.anchorPositionM.x;
    inputs[1] = view.anchorPositionM.y;
    inputs[2] = view.anchorPositionM.z;
    inputs[3] = view.cameraPositionM.x;
    inputs[4] = view.cameraPositionM.y;
    inputs[5] = view.cameraPositionM.z;
    inputs[6] = view.cameraNearM;
    inputs[7] = view.fovRad;
    inputs[8] = view.aspect;
    inputs[9] = view.viewportHeightPx;
    for (let index = 0; index < bodyPositionsM.length; index += 1) {
      const base = VIEW_KEY_LENGTH + index * 3;
      inputs[base] = bodyPositionsM[index].x;
      inputs[base + 1] = bodyPositionsM[index].y;
      inputs[base + 2] = bodyPositionsM[index].z;
    }
    if (inputs.every((value, index) => value === this.builtInputs[index])) {
      return false;
    }
    this.builtInputs.set(inputs);
    this.rebuild(bodyPositionsM, view);
    this.builds += 1;
    return true;
  }

  private rebuild(bodyPositionsM: readonly Vec3[], view: OrbitLineView): void {
    let floatCount = 0;
    for (let index = 0; index < this.ellipses.length; index += 1) {
      const vertices = this.orbitVertices;
      vertices.length = 0;
      appendOrbitVertices(this.ellipses[index], bodyPositionsM[index], view, vertices);
      if (this.layout === 'strip') {
        this.reserve(floatCount, vertices.length);
        this.positions.set(vertices, floatCount);
        floatCount += vertices.length;
        continue;
      }
      this.reserve(floatCount, (vertices.length - 3) * 2);
      for (let start = 0; start + 3 < vertices.length; start += 3) {
        for (let component = 0; component < 6; component += 1) {
          this.positions[floatCount + component] = vertices[start + component];
        }
        floatCount += 6;
      }
    }

    let attribute = this.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (attribute?.array !== this.positions) {
      attribute = new THREE.BufferAttribute(this.positions, 3);
      attribute.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute('position', attribute);
      // The lines are never frustum-culled, and a sphere from an earlier build would be wrong.
      this.geometry.boundingSphere = null;
    }
    attribute.updateRange = { offset: 0, count: floatCount };
    attribute.needsUpdate = true;
    this.geometry.setDrawRange(0, floatCount / 3);
  }

  private reserve(usedFloats: number, addedFloats: number): void {
    const needed = usedFloats + addedFloats;
    if (needed <= this.positions.length) {
      return;
    }
    const grown = new Float32Array(Math.max(needed, this.positions.length * 2));
    grown.set(this.positions.subarray(0, usedFloats));
    this.positions = grown;
  }
}

/** The selected asteroid's own line. Its geometry is empty until an AdaptiveOrbitLines fills it. */
export function createFocusedAsteroidOrbitLine(
  asteroid: Pick<AsteroidBody, 'bodyId'>,
  color: THREE.Color,
): THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> {
  const material = new THREE.LineBasicMaterial({
    color,
    opacity: ASTEROID_ORBIT_FOCUSED_OPACITY,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const line = new THREE.Line(new THREE.BufferGeometry(), material);
  line.name = `asteroid-focused-orbit-${asteroid.bodyId}`;
  return line;
}
