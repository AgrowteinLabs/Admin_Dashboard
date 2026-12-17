import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command, isPreview, mode }) => {
  const local = command === "serve" && !isPreview;
  const hostedDev = command === "build" && mode === "ec2";
  const apiTarget = mode === "ec2" ? "http://127.0.0.1:4501" : "http://127.0.0.1:4500";
  return {
    plugins: [react()],
    ...((local || hostedDev) && {
      define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("/api/v1") },
    }),
    server: {
      host: "localhost",
      port: 5174,
      strictPort: true,
      proxy: {
        "/api/": {
          target: local ? apiTarget : "https://apiv2.agrowtein.com",
          changeOrigin: !local,
          secure: false,
          cookieDomainRewrite: "localhost",
        },
        ...(local && { "/uploads/": apiTarget }),
      },
    },
  };
});
