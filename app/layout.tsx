import "./globals.css";
export const metadata = { title: "ELORA Studio CRM" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
