"use client";
import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { deleteAlert, deleteSavedSearch, setAlertActive } from "@/app/actions";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";

export function AlertRowActions({ id, active }: { id: number; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-3">
      <Switch checked={active} disabled={pending} onCheckedChange={(v) => start(() => setAlertActive(id, v).then(() => {}))} aria-label="Alert active" />
      <Button variant="ghost" size="icon-sm" aria-label="Delete alert" disabled={pending} onClick={() => start(() => deleteAlert(id).then(() => {}))} className="text-muted-foreground hover:text-destructive">
        <Trash2 />
      </Button>
    </div>
  );
}

export function DeleteSavedSearch({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <Button variant="ghost" size="icon-sm" aria-label="Delete saved search" disabled={pending} onClick={() => start(() => deleteSavedSearch(id).then(() => {}))} className="text-muted-foreground hover:text-destructive">
      <Trash2 />
    </Button>
  );
}
