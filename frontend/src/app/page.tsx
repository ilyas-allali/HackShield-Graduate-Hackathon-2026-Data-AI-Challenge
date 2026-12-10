import { Workspace } from "@/components/portal/workspace";
import "./portal.css";
export const dynamic = "force-dynamic";

const DEMO_POLICIES = [
  { id: "POL-SYN-AUTO-001", label: "Collision, theft, glass · deductible €300" },
  { id: "POL-SYN-AUTO-002", label: "Collision, theft, glass · deductible €500" },
  { id: "POL-SYN-AUTO-003", label: "Collision from 2026-06-01 · deductible €750" },
  { id: "POL-SYN-AUTO-004", label: "Third-party liability only" },
];

export default function Home() {
  // The administrator password is never sent to visitors (security review M4);
  // `make setup` prints it in the operator's terminal instead.
  const demos = ["customer", "investigator"].flatMap(role => {
    const password = process.env[`DEMO_${role.toUpperCase()}_PASSWORD`];
    return password ? [{ role, username: `demo-${role}`, password }] : [];
  });
  // The judge demo indexes these synthetic policies (data/synthetic-dataset/policies.json).
  const demoPolicies = demos.length ? DEMO_POLICIES : [];
  return <Workspace demos={demos} demoPolicies={demoPolicies} />;
}
