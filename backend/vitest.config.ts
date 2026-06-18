import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // the persistence test restarts the Redis container; run files one at a time
    fileParallelism: false,
    testTimeout: 40_000,
  },
})
