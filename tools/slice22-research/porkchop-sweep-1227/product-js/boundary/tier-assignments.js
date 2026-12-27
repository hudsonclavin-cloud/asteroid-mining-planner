const TIER_FILENAME = 'tier-sizing-per-body.json';
function resolveTierAssignmentsUrl() {
    const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
    return base.endsWith('/') ? `${base}${TIER_FILENAME}` : `${base}/${TIER_FILENAME}`;
}
export async function loadTierAssignments() {
    const url = resolveTierAssignmentsUrl();
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to load fidelity tier assignments: ${response.status} ${response.statusText}`);
    }
    const artifact = (await response.json());
    const entries = Object.entries(artifact.records ?? {});
    if (entries.length !== 41_906) {
        throw new Error(`Fidelity tier artifact count mismatch: expected 41906, got ${entries.length}`);
    }
    return new Map(entries);
}
