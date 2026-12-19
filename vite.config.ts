import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import babel from "vite-plugin-babel";
import { defineConfig } from "vite";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./app"),
    },
    tsconfigPaths: true,
  },
  plugins: [
    tailwindcss(),
    reactRouter(),
    babel({
      include: [/\.[jt]sx?$/],
      babelConfig: {
        presets: [
          ["@babel/preset-typescript", { allExtensions: true, isTSX: true }],
          ["@babel/preset-react", { runtime: "automatic" }],
        ],
        plugins: [["babel-plugin-react-compiler", {}]],
      },
    }),
  ],
});
