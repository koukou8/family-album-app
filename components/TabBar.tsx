"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlbumIcon,
  CalendarIcon,
  HeartIcon,
  HomeIcon,
  SettingsIcon,
} from "./icons";

const TABS = [
  { href: "/", label: "ホーム", Icon: HomeIcon },
  { href: "/calendar", label: "カレンダー", Icon: CalendarIcon },
  { href: "/wishlist", label: "行きたい", Icon: HeartIcon },
  { href: "/album", label: "アルバム", Icon: AlbumIcon },
  { href: "/settings", label: "設定", Icon: SettingsIcon },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 82,
        background: "var(--bg-app)",
        borderTop: "1px solid var(--bg-outer)",
        display: "flex",
        alignItems: "flex-start",
        padding: "9px 8px 0",
        zIndex: 35,
      }}
    >
      {TABS.map(({ href, label, Icon }) => {
        const active =
          href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className="tapscale"
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
              color: active ? "var(--accent)" : "var(--text-fainter)",
            }}
          >
            <Icon size={24} />
            <span style={{ fontSize: 10, fontWeight: 700 }}>{label}</span>
          </Link>
        );
      })}
    </div>
  );
}
