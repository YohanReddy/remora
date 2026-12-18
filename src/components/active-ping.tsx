"use client";
import { useEffect } from "react";

const KEY = "remora:active-day";

/** Tells /api/active this browser was here today, at most once per UTC day. */
export function ActivePing() {
  useEffect(() => {
    const day = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(KEY) === day) return;
    } catch {}
    fetch("/api/active", { method: "POST", keepalive: true })
      .then((r) => {
        if (r.ok) localStorage.setItem(KEY, day);
      })
      .catch(() => {});
  }, []);
  return null;
}
