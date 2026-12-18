import "./globals.css";
export const metadata = { title: "Start Smart • Marketing command center" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/workspace.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
