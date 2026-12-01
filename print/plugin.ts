import type { Plugin } from "vite";
import { handleReceiptApi } from "./api";

export function receiptPrintPlugin(): Plugin {
  return {
    name: "receipt-print",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleReceiptApi(req, res)
          .then((handled) => {
            if (!handled) next();
          })
          .catch(next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleReceiptApi(req, res)
          .then((handled) => {
            if (!handled) next();
          })
          .catch(next);
      });
    },
  };
}
