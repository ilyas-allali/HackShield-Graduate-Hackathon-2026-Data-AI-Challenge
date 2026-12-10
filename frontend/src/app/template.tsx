import { StaggerIn } from "@/components/ui/stagger";

/* A template re-mounts on every route change, so the staff pages
   (/claims, /review-queue, /analytics, /intake) get the same entrance as the
   portal views: a progress bar runs and the new page rises in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="ui-route-bar" aria-hidden />
      <StaggerIn className="ui-route-in">{children}</StaggerIn>
    </>
  );
}
