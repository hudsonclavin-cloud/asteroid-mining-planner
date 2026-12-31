const defaultViolationHandler = (violation) => {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
        console.error('[v2-core invariant]', violation);
    }
};
let invariantRuntimeMode = 'throw';
let invariantViolationHandler = defaultViolationHandler;
export class AssertError extends Error {
    invariantId;
    details;
    constructor(invariantId, message, details) {
        super(`${invariantId}: ${message}`);
        this.name = 'AssertError';
        this.invariantId = invariantId;
        this.details = details;
    }
}
export function configureInvariantRuntime(options = {}) {
    if (options.mode) {
        invariantRuntimeMode = options.mode;
    }
    if (options.onViolation) {
        invariantViolationHandler = options.onViolation;
    }
}
export function resetInvariantRuntime() {
    invariantRuntimeMode = 'throw';
    invariantViolationHandler = defaultViolationHandler;
}
export function failInvariant(invariantId, message, details, fatal = true) {
    const violation = {
        invariantId,
        message,
        details,
        fatal,
    };
    if (invariantRuntimeMode === 'throw' || fatal) {
        throw new AssertError(invariantId, message, details);
    }
    invariantViolationHandler(violation);
}
