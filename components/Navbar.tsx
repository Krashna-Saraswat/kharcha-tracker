"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import BarChartIcon from "@mui/icons-material/BarChart";
import LogoutIcon from "@mui/icons-material/Logout";
import MoneyOffIcon from "@mui/icons-material/MoneyOff";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";

const NAV_ITEMS = [
  { href: "/expenses",        label: "Expenses",        Icon: ReceiptLongIcon  },
  { href: "/actual-expenses", label: "Actual Expenses", Icon: MoneyOffIcon     },
  { href: "/income",          label: "Income",          Icon: TrendingUpIcon   },
  { href: "/upiSaving",       label: "UPI Saving",      Icon: PhoneAndroidIcon },
  { href: "/compare",         label: "Compare",         Icon: BarChartIcon     },
  { href: "/fakepage",        label: "Import",          Icon: UploadFileIcon   },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname === "/login") return null;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        {/* Brand */}
        <Link
          href="/expenses"
          className="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-50"
        >
          <AccountBalanceWalletIcon fontSize="small" className="text-zinc-700 dark:text-zinc-300" />
          Kharcha Tracker
        </Link>

        <div className="flex items-center gap-1">
          {/* Nav links */}
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map(({ href, label, Icon }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={[
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900"
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50",
                  ].join(" ")}
                >
                  <Icon style={{ fontSize: 16 }} />
                  <span className="hidden sm:inline">{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="ml-2 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
            title="Sign out"
          >
            <LogoutIcon style={{ fontSize: 16 }} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
