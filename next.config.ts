import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["pg", "firebase-admin"],
  // Evita a geração automática de arquivos markdown de regras de agentes durante dev/build
  ...({ agentRules: false } as Record<string, unknown>),
};

export default nextConfig;
