import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { AppProviders } from "@/components/providers/AppProviders";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "AgendaPerla",
    template: "%s · AgendaPerla",
  },
  description: "Agenda universitaria y coordinación privada para el grupo.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "AgendaPerla",
  },
  icons: {
    icon: "/icons/icon-192x192.png",
    apple: "/icons/icon-192x192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('agendaperla-theme') || 'pastel-green';
    var d = localStorage.getItem('agendaperla-dark') === 'true';
    var fixedDark = ['cyberpunk','steampunk','tech-matrix','midnight-obsidian','sunset-synthwave','crimson-velvet','oceanic-abyss','solar-amber'];
    var fixedLight = ['minimalist-paper','nordic-frost','matcha-zen'];
    if (fixedDark.indexOf(t) !== -1) d = true;
    if (fixedLight.indexOf(t) !== -1) d = false;
    var root = document.documentElement;
    root.setAttribute('data-theme', t);
    if (d) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-canvas text-primary antialiased selection:bg-accent selection:text-accent-contrast">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
