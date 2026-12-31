import "./globals.css";
import Nav from "@/components/nav";
export const metadata = { title: "ELORA Studio CRM" };
export default function Layout({ children }: { children: React.ReactNode }) {
  // Runs before the page is drawn, so dark mode does not flash white.
  const theme = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: theme }} /></head><body className="md:flex"><Nav /><div className="min-w-0 flex-1">{children}</div></body></html>;
}
