"use client";
import { ThemeProvider as NextThemes } from "next-themes";

/** Light/dark via a class on <html>; follows the OS until the visitor picks one. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemes
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      // The no-flash script only needs to run from the server HTML. When React renders it on the client it can't
      // execute and logs "Encountered a script tag…"; marking it a data block there keeps the console clean.
      scriptProps={typeof window === "undefined" ? undefined : { type: "application/json" }}
    >
      {children}
    </NextThemes>
  );
}
