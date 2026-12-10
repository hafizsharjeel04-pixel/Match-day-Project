import type { MetadataRoute } from "next";

// Makes MatchDay installable as an app (PWA) on Android, iPhone and desktop.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MatchDay — Find a Turf. Build Your Squad.",
    short_name: "MatchDay",
    description: "Book sports venues in Karachi, build your squad and track RSVPs.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#039855",
    categories: ["sports", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Find a venue", url: "/search" },
      { name: "My bookings", url: "/bookings" },
      { name: "Squads", url: "/squads" },
    ],
  };
}
