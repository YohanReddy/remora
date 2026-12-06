import Link from "next/link";
import { Building2, MapPin, Wallet } from "lucide-react";
import { CompanyLogo } from "./company-logo";
import { SaveJobButton } from "./save-job-button";
import { logoFor } from "@/lib/companies";
import { formatSalary, levelName, remoteLabel, skillName, timeAgo, isRecent } from "@/lib/format";
import { jobPath, type JobCard as Job } from "@/lib/jobs";

export function JobCard({ job, saved, showSave = true }: { job: Job; saved?: boolean; showSave?: boolean }) {
  const salary = formatSalary(job);
  const isNew = isRecent(job.postedAt ?? job.firstSeenAt, 36);
  return (
    <div className="group relative flex gap-4 rounded-xl border bg-card px-4 py-3.5 transition-colors hover:border-foreground/20 hover:bg-subtle">
      <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={jobPath(job)} className="line-clamp-2 text-[15px] font-medium leading-snug after:absolute after:inset-0 sm:line-clamp-1">
              {job.title}
            </Link>
            <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <Building2 className="size-3.5" />
              <span className="truncate">{job.company.name}</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
            {isNew && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">New</span>}
            <span className="tabular text-xs text-muted-foreground">{timeAgo(job.postedAt ?? job.firstSeenAt)}</span>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" />
            {remoteLabel(job)}
          </span>
          {salary && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
              <Wallet className="size-3.5" />
              {salary}
            </span>
          )}
          {levelName(job.experienceLevel) && <span>{levelName(job.experienceLevel)}</span>}
          {job.skills.slice(0, 3).map((s) => (
            <span key={s} className="rounded-md border px-1.5 py-px text-[11.5px]">
              {skillName(s)}
            </span>
          ))}
        </div>
      </div>
      {showSave && (
        <div className="relative z-10 self-center">
          <SaveJobButton jobId={job.id} saved={!!saved} />
        </div>
      )}
    </div>
  );
}
