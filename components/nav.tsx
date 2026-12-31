"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const NAV = [["/", "Home"], ["/leads", "Leads"], ["/approvals", "Drafts"], ["/settings", "Settings"]];
export default function Nav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  return <aside className="bg-[#14213d] text-white md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0">
    <p className="px-5 pt-4 pb-2 text-lg font-semibold tracking-wide">ELORA <span className="text-[#e8a317]">Studio</span></p>
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">{NAV.map(([href, label]) => {
      const on = href === "/" ? path === "/" : path === href || path.startsWith(href + "/") || (href === "/leads" && path === "/lead");
      return <Link key={href} href={href} aria-current={on ? "page" : undefined}
        className={`whitespace-nowrap rounded px-3 py-2 text-sm ${on ? "bg-[#e8a317] font-semibold text-[#14213d]" : "text-slate-200 hover:bg-white/10"}`}>{label}</Link>;
    })}
      <button type="button" className="whitespace-nowrap rounded px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/10 md:mt-4"
        onClick={() => {
          const dark = document.documentElement.classList.toggle("dark");
          try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
        }}>Light / Dark</button></nav></aside>;
}
