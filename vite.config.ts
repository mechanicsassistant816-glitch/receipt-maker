import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { receiptPrintPlugin } from "./print/plugin";

export default defineConfig({
  /** GitHub Pages project site: /receipt-maker/ */
  base:
    process.env.GITHUB_PAGES === "true" ? "/receipt-maker/" : "/",
  plugins: [react(), receiptPrintPlugin()],
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ["**/release/**", "**/scans/incoming/**"],
    },
  },
  preview: {
    port: 5173,
    strictPort: true,
  },
});
