import "./globals.css";

export const metadata = {
  title: "Intonation Lab — Análisis de Entonación en Inglés",
  description:
    "Herramienta educativa en tiempo real para que profesores de inglés proyecten y analicen el ritmo, acento léxico y contorno de entonación de cualquier oración.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 selection:bg-blue-200 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}
