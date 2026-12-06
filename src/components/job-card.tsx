import Link from "next/link";
import { CompanyLogo } from "./company-logo";
import { SaveJobButton } from "./save-job-button";
import { logoFor } from "@/lib/companies";
import { formatSalary, isRecent, levelName, remoteLabel, timeAgo } from "@/lib/format";
import { jobPath, type JobCard as Job } from "@/lib/jobs";

/** One job as a row. Render inside a ListCard so rows share dividers. */
export function JobCard({ job, saved, showSave = true, showCompany = true }: { job: Job; saved?: boolean; showSave?: boolean; showCompany?: boolean }) {
  const salary = formatSalary(job);
  const level = levelName(job.experienceLevel);
  const posted = job.postedAt ?? job.firstSeenAt;
  const isNew = isRecent(posted, 36);
  return (
    <div className="group relative flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-subtle">
      {showCompany && <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={36} />}
      <div className="min-w-0 flex-1">
        <Link href={jobPath(job)} className="line-clamp-2 text-[15px] leading-snug font-medium after:absolute after:inset-0 sm:line-clamp-1">
          {job.title}
        </Link>
        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
          {showCompany && <span className="text-foreground/80">{job.company.name}</span>}
          {showCompany && " · "}
          {remoteLabel(job)}
          {salary && <span className="text-foreground/80"> · {salary}</span>}
          {level && <> · {level}</>}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {isNew && (
          <span className="hidden items-center gap-1.5 text-[12px] font-medium text-brand sm:inline-flex">
            <span className="size-1.5 rounded-full bg-live" aria-hidden />
            New
          </span>
        )}
        <span className="w-12 text-right font-mono text-[11px] text-muted-foreground">{timeAgo(posted).replace(" ago", "")}</span>
        {showSave && (
          <div className="relative z-10">
            <SaveJobButton jobId={job.id} saved={!!saved} />
          </div>
        )}
      </div>
    </div>
  );
}
