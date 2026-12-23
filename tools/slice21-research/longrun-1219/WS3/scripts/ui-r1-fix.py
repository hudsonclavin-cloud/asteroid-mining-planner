# UI-R1 prototype (ruling: no new propagation request while one is pending; on a reply, send the newest target time).
import sys, os
root=sys.argv[1]; p=os.path.join(root,'src/v2/app/solar-system/runtime.ts'); s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1, a[:70]; s=s.replace(a,b)
rep("export function rotateEclipticDirectionToIcrf(direction: Direction3): Direction3 {",
"""/**
 * UI-R1 (Slice 21): the asteroid worker gets at most one propagation request at a time. While one is in flight the
 * runtime only records the newest wanted target; when the reply lands, that newest target (if it moved) is sent.
 * Returns the target to send now, or null to send nothing.
 */
export function nextAsteroidPropagationTarget(state: {
  readonly pendingRequestId: number;
  readonly positionsEpochTdbSeconds: number;
  readonly wantedTdbSeconds: number | null;
}): number | null {
  if (state.pendingRequestId >= 0) {
    return null;
  }
  if (state.wantedTdbSeconds === null || state.wantedTdbSeconds === state.positionsEpochTdbSeconds) {
    return null;
  }
  return state.wantedTdbSeconds;
}

export function rotateEclipticDirectionToIcrf(direction: Direction3): Direction3 {""")
rep("""  let asteroidRequestedTdbSeconds: number | null = null;
  let asteroidPropagationRevision = 0;""","""  let asteroidRequestedTdbSeconds: number | null = null;
  let asteroidWantedTdbSeconds: number | null = null; // UI-R1: newest target asked for while a request was in flight
  let asteroidPropagationRevision = 0;""")
rep("""      asteroidRequestedTdbSeconds = null;
      asteroidPendingWorkerRequestId = -1;
      asteroidPropagationRevision += 1;
      updateVisibleState();
    }
  };""","""      asteroidRequestedTdbSeconds = null;
      asteroidPendingWorkerRequestId = -1;
      asteroidPropagationRevision += 1;
      updateVisibleState();
      // UI-R1: on a reply, send the newest target time (if it moved while this request was in flight).
      if (asteroidWantedTdbSeconds !== null) {
        requestAsteroidPropagation(asteroidWantedTdbSeconds);
      }
    }
  };""")
rep("""    if (targetTdbSeconds === asteroidPositionsEpochTdbSeconds && asteroidPendingWorkerRequestId < 0) {
      return;
    }
    if (targetTdbSeconds === asteroidRequestedTdbSeconds) {
      return;
    }

    asteroidWorkerRequestId += 1;
    asteroidPendingWorkerRequestId = asteroidWorkerRequestId;
    asteroidRequestedTdbSeconds = targetTdbSeconds;
    asteroidWorker.postMessage({
      type: 'propagate',
      requestId: asteroidWorkerRequestId,
      targetTdbSeconds,
    });""","""    // UI-R1: no new request while one is pending; the newest target is remembered and sent on the reply.
    asteroidWantedTdbSeconds = targetTdbSeconds;
    const sendTdbSeconds = nextAsteroidPropagationTarget({
      pendingRequestId: asteroidPendingWorkerRequestId,
      positionsEpochTdbSeconds: asteroidPositionsEpochTdbSeconds,
      wantedTdbSeconds: asteroidWantedTdbSeconds,
    });
    if (sendTdbSeconds === null) {
      return;
    }

    asteroidWorkerRequestId += 1;
    asteroidPendingWorkerRequestId = asteroidWorkerRequestId;
    asteroidRequestedTdbSeconds = sendTdbSeconds;
    asteroidWorker.postMessage({
      type: 'propagate',
      requestId: asteroidWorkerRequestId,
      targetTdbSeconds: sendTdbSeconds,
    });""")
open(p,'w').write(s); print('UI-R1 fix applied to', p)
