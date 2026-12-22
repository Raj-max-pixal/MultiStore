import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "MultiStore", short_name: "MultiStore", start_url: "/", display: "standalone", background_color: "#1d1a4d", theme_color: "#3d35d6",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }] };
}
