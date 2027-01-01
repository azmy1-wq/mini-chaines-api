import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Pendant le développement, les appels à /api vont au serveur Node.js.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:3000" } },
});
