import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // Evita que o Next infira a raiz errada por causa de package-lock.json em pastas acima
    root: path.join(__dirname),
  },
};

export default nextConfig;
