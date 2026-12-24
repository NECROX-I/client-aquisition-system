import "./globals.css";
import Link from "next/link";
export const metadata = { title: "ELORA Studio CRM" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>
    <nav className="mx-auto flex max-w-5xl gap-4 px-6 pt-4 font-medium"><Link href="/">Dashboard</Link><Link href="/leads">Leads</Link><Link href="/approvals">Approval queue</Link><Link href="/summary">Summary</Link></nav>
    {children}</body></html>;
}
