import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";

export default defineConfig({
  // A new id per build; src/lib/edge-cache.ts keys cached pages by it, so a deploy never serves the last build's HTML
  // (which points at JS chunks the new deploy no longer has).
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  plugins: [
    vinext({
      // unstable_cache (src/lib/shared-cache.ts) is stored in Workers KV. Pages are cached by src/lib/edge-cache.ts.
      cache: { data: kvDataAdapter() },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
