import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kasa — Personal Finance Ledger",
    short_name: "Kasa",
    description:
      "Mobile-first personal finance PWA for liquid cashflow, credit installments, external loans, and net liquid worth.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F6F2",
    theme_color: "#0F5D46",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
