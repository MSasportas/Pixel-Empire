import { defineConfig } from 'vitest/config';

// Economy simulation only (npm run sim:economy); not part of the normal unit tests.
export default defineConfig({ test: { include: ['tests/sim/**/*.sim.ts'], testTimeout: 600_000 } });
