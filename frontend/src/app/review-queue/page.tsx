import { getI18n } from "@/i18n/server";
import Link from "next/link";
import {
  ArrowUpRight,
  CircleCheck,
  ClipboardList,
  ArrowRight,
  FileSearch,
} from "lucide-react";
import { SearchField } from "@/components/ui/search-field";
import { getReviewQueue, listClaims, dataMode, isMockClaim } from "@/lib/api";

export default async function ReviewQueue() {
  const { t: tr } = await getI18n();
  const [claims, result] = await Promise.all([listClaims(), getReviewQueue()]);
  const queue = result.ok ? result.data : [],
    live = dataMode() === "live";
  return (
    <div className="cs-stack">
      <section className="staff-heading">
        <div className="staff-kicker">{tr("Investigation")}</div>
        <h1>{tr("Review queue")}</h1>
        <p>{tr("Open a claim to inspect its evidence, recommendation and decision history.")}</p>
      </section>
      <div className="staff-columns">
        <section className="staff-panel">
          <div className="staff-title">
            <ClipboardList size={20} />
            <h2>{tr("Awaiting review")}</h2>
            {result.ok && <span>{queue.length}</span>}
          </div>
          {!result.ok ? (
            <p role="alert" className="cs-error">{tr("The review queue could not be loaded. Refresh to retry.")}</p>
          ) : !queue.length ? (
            <div className="staff-clear">
              <CircleCheck />
              <strong>{tr("Queue clear")}</strong>
              <p>{tr("No open reviews in your assignment.")}</p>
            </div>
          ) : (
            <ul>
              {queue.map((item) => (
                <li className="staff-case" key={item.claim_id}>
                  <div>
                    <div className="staff-casehead">
                      <span className={"staff-priority " + item.priority}>
                        {item.priority}{" "}{tr("priority")}</span>
                      <small>{tr("Version")}{" "}{item.version}</small>
                    </div>
                    <strong>
                      {live || isMockClaim(item.claim_id) ? (
                        <Link
                          href={
                            "/claims/" +
                            encodeURIComponent(item.claim_id) +
                            "?tab=decision"
                          }
                        >
                          {item.claim_id} <ArrowUpRight size={16} />
                        </Link>
                      ) : (
                        item.claim_id
                      )}
                    </strong>
                    <p>{item.reason}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="staff-panel">
          <div className="staff-title">
            <FileSearch size={20} />
            <h2>{tr("Find a claim")}</h2>
          </div>
          <form action="/claims" className="staff-search">
            <label htmlFor="find-claim">{tr("Claim reference")}</label>
            <SearchField
              id="find-claim"
              name="id"
              required
              placeholder={tr("Enter claim ID, e.g. CLM-…")}
              pattern="[A-Za-z0-9_\-]{1,128}"
              shortcut
            >
              <button className="ui-search-go" aria-label={tr("Open claim")}>{tr("Open")}<ArrowRight size={15} />
              </button>
            </SearchField>
          </form>
        </section>
      </div>
      <section className="staff-panel">
        <div className="staff-title">
          <h2>{tr("Claim register")}</h2>
          <span>{claims.length}</span>
        </div>
        {claims.length ? (
          <ul>
            {claims.map((c) => (
              <li key={c.claim_id}>
                <Link
                  className="staff-register"
                  href={"/claims/" + encodeURIComponent(c.claim_id)}
                >
                  <span>
                    <strong>{c.claim_id}</strong>
                    {c.label !== c.claim_id && <small>{c.label}</small>}
                  </span>
                  <ArrowUpRight size={17} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="cs-empty">{tr("There are no claims to display.")}</p>
        )}
      </section>
    </div>
  );
}
