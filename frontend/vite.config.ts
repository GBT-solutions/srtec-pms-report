import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import path from "path";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        babel({ presets: [reactCompilerPreset()] }),
    ],
    server: {
        host: true,
        port: 5173,
        open: true,
    },
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    optimizeDeps: {
        include: ["react-is"],
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes("node_modules")) {
                        if (id.includes("recharts")) {
                            return "vendor-recharts";
                        }
                        if (id.includes("framer-motion")) {
                            return "vendor-framer-motion";
                        }
                        if (id.includes("lucide-react") || id.includes("react-icons")) {
                            return "vendor-icons";
                        }
                        if (
                            id.includes("react") ||
                            id.includes("react-dom") ||
                            id.includes("react-router")
                        ) {
                            return "vendor-react";
                        }
                        if (
                            id.includes("date-fns") ||
                            id.includes("react-day-picker") ||
                            id.includes("timepicker-ui")
                        ) {
                            return "vendor-dates";
                        }
                        return "vendor";
                    }
                },
            },
        },
    },
});
