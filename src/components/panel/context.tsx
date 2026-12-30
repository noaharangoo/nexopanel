"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Business, Permission } from "@/lib/domain";
import { date, money, moneyRound } from "@/lib/format";

interface PanelValue { business: Business; userName: string; email: string | null; isAdmin: boolean; anonymous: boolean; permissions: Permission[]; siteUrl: string }
const Ctx = createContext<PanelValue | null>(null);

export const PanelProvider = ({ value, children }: { value: PanelValue; children: ReactNode }) => <Ctx value={value}>{children}</Ctx>;

export function usePanel() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePanel necesita PanelProvider");
  return useMemo(() => ({
    ...v,
    can: (p: Permission) => v.permissions.includes(p),
    money: (n: number | null | undefined, c = v.business.base_currency) => money(n, c),
    moneyRound: (n: number | null | undefined) => moneyRound(n, v.business.base_currency),
    date: (d: string, s?: Parameters<typeof date>[2]) => date(d, v.business.timezone, s),
  }), [v]);
}
