# WS3 selected-body mark prototype: the selected asteroid is drawn no smaller than SELECTED_ASTEROID_MIN_DIAMETER_PX
# CSS px across (not to scale). Usage: mark-patch.py <asteroid-renderer.ts> [diag]
# 'diag' adds TEMP DIAGNOSTIC overrides used only for the screenshots (__asterDiagMarkPx, __asterDiagHideOrbit).
import sys
p = sys.argv[1]; diag = len(sys.argv) > 2 and sys.argv[2] == 'diag'
s = open(p, encoding='utf8').read()
anchor = "export function classifyAsteroidRenderMode("
add = '''// Slice 21 UI-R2 (prototype): the selected body is drawn no smaller than this many CSS px across. Below that size the
// mark is not to scale, and the HUD must say so.
export const SELECTED_ASTEROID_MIN_DIAMETER_PX = 10;

// Radius that makes a sphere at distanceM subtend minDiameterPx: the inverse of computeApparentDiameterPx.
export function minimumMarkRadiusM(
  distanceM: number,
  viewportHeightPx: number,
  fovRad: number,
  minDiameterPx: number,
): number {
  return distanceM * Math.tan((minDiameterPx * fovRad) / (2 * viewportHeightPx));
}

'''
assert s.count(anchor) == 1; s = s.replace(anchor, add + anchor)
old = '''      if (asteroid.bodyId === this.focusedAsteroidBodyId) {
        focusedApparentDiameterPx = apparentDiameterPx;
        focusedRenderMode = nextMode;
      }
'''
minpx = "(globalThis as unknown as { __asterDiagMarkPx?: number }).__asterDiagMarkPx ?? SELECTED_ASTEROID_MIN_DIAMETER_PX /* TEMP DIAGNOSTIC override, screenshots only */" if diag else "SELECTED_ASTEROID_MIN_DIAMETER_PX"
new = old + f'''
      // UI-R2 prototype: a selected body smaller than the minimum is drawn by the focused mesh at the minimum size,
      // not by the instanced cells (it would otherwise be a sub-pixel true-size sphere).
      const minMarkDiameterPx = {minpx};
      if (asteroid.bodyId === this.focusedAsteroidBodyId && minMarkDiameterPx > 0 && apparentDiameterPx < minMarkDiameterPx) {{
        this.focusedMesh.position.copy(world);
        this.focusedMesh.scale.setScalar(Math.max(
          asteroid.estimatedRadiusM,
          minimumMarkRadiusM(distM, viewport.height, fovRad, minMarkDiameterPx),
        ));
        this.focusedMesh.visible = true;
        this.focusedMeshBodyId = asteroid.bodyId;
        hasFocusedMesh = true;
        continue;
      }}
'''
assert s.count(old) == 1; s = s.replace(old, new)
if diag:
    old2 = '''      this.focusedOrbitLine.visible = true;
'''
    new2 = old2 + '''      // TEMP DIAGNOSTIC (WS3 screenshots only): hide the orbit lines.
      if ((globalThis as unknown as { __asterDiagHideOrbit?: boolean }).__asterDiagHideOrbit) {
        this.focusedOrbitLine.visible = false;
        this.orbitBatch.lineSegments.visible = false;
      }
'''
    assert s.count(old2) == 1; s = s.replace(old2, new2)
open(p, 'w', encoding='utf8', newline='\n').write(s)
print('patched', p, 'diag' if diag else 'clean')
