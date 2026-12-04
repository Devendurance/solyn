import { ExternalLink } from "@/components/icons";
import { CopyButton } from "@/components/copy-button";
import type { ApiEvidenceStep } from "@/lib/api-types";
import { formatDateTime } from "@/lib/target-status";
import { shortHash } from "@/lib/format";

const tone: Record<ApiEvidenceStep["status"], string> = {
  confirmed: "chip-ok",
  failed: "chip-danger",
  requested: "chip-warn",
  info: "chip-muted",
};

function detailLines(step: ApiEvidenceStep): string[] {
  const details = step.details ?? {};
  const lines: string[] = [];
  const oldExpiry = details.oldExpiry;
  const newExpiry = details.newExpiry;
  if (typeof oldExpiry === "string" && typeof newExpiry === "string") {
    lines.push(`${formatDateTime(oldExpiry)} → ${formatDateTime(newExpiry)}`);
  }
  if (details.amount) lines.push(`Amount ${String(details.amount)}`);
  if (details.reason) lines.push(`Reason ${String(details.reason)}`);
  if (details.cycleExpiry) lines.push(`Cycle ${formatDateTime(String(details.cycleExpiry))}`);
  return lines;
}

export function EvidenceTimeline({ steps }: { steps: ApiEvidenceStep[] }) {
  if (steps.length === 0) {
    return <p className="app-page-sub">No evidence steps have been indexed for this target yet.</p>;
  }

  return (
    <ol className="evidence-timeline">
      {steps.map((step, index) => (
        <li className="evidence-step" key={`${step.txHash}-${index}`}>
          <span className={`evidence-step-dot ${tone[step.status]}`} aria-hidden="true" />
          <div className="evidence-step-body">
            <div className="evidence-step-head">
              <strong>{step.label}</strong>
              <span className="evidence-step-time">{formatDateTime(step.timestamp)}</span>
            </div>
            <div className="evidence-step-meta">
              <span>{step.chain}</span>
              <span className={`chip chip-light ${tone[step.status]}`} style={{ height: 22, padding: "0 8px", fontSize: 9 }}>
                {step.status}
              </span>
            </div>
            {detailLines(step).map((line) => (
              <p className="evidence-step-detail" key={line}>
                {line}
              </p>
            ))}
            <div className="evidence-step-hash">
              <a href={step.explorerUrl} target="_blank" rel="noreferrer" className="hash-link">
                {shortHash(step.txHash, 6)}
                <ExternalLink size={11} style={{ display: "inline", marginLeft: 4 }} />
              </a>
              <CopyButton value={step.txHash} label={`Copy ${step.label} hash`} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
