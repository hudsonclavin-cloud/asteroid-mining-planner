/**
 * The source commit this app was built from, for the return grid export (SS9.27 item 2.2).
 * vite.config.ts replaces __ASTER_BUILD_ID__ with the commit's short SHA at build time. A test
 * build does not go through Vite, so it reads the fixed value below.
 */
declare const __ASTER_BUILD_ID__: string | undefined;

export const TEST_BUILD_ID = 'test-build';

export const BUILD_ID: string = typeof __ASTER_BUILD_ID__ === 'string' ? __ASTER_BUILD_ID__ : TEST_BUILD_ID;
