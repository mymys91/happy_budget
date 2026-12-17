import type { MetadataRoute } from "next";

/**
 * Web app manifest: lets people install HappyBudget on their phone or computer
 * ("Add to Home Screen") so it opens full screen like a normal app.
 * Icons live in public/icons (PNG for Android/desktop); the iPhone icon is src/app/apple-icon.png.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "HappyBudget",
    short_name: "HappyBudget",
    description: "Lên kế hoạch chi tiêu, tiết kiệm và đầu tư. Budget, savings and investment tracker.",
    lang: "vi",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fff8f3",
    theme_color: "#e5679a",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
