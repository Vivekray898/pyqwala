import { useEffect, useState } from "react";
import Icon from "../../components/Icon";
import {
  deleteRequest,
  loadPendingRequests,
  markRequestDone,
  type RequestRow,
} from "../../lib/requests";
import { PanelError, PanelLoading } from "./paperUi";

const TYPE_LABEL: Record<string, string> = {
  pyq: "PYQ",
  syllabus: "Syllabus",
  notes: "Notes",
  other: "Dusra",
};

/** "general" / blank rows carry no type pill — the detail text says it all. */
function typeLabel(type: string | null): string | null {
  if (!type || !(type in TYPE_LABEL)) return null;
  return TYPE_LABEL[type];
}

function requestLine(row: RequestRow): string {
  const bits: string[] = [];
  if (row.course) bits.push(row.course);
  if (row.year) bits.push(String(row.year));
  if (row.semester) bits.push(`${row.semester}${row.semester === 1 ? "st" : row.semester === 2 ? "nd" : row.semester === 3 ? "rd" : "th"} sem`);
  if (row.subject) bits.push(row.subject);
  return bits.join(" · ");
}

function requestDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** The staff Requests queue: read, mark done, delete. No replies, ever. */
export default function RequestQueue({ onDone }: { onDone?: () => void }) {
  const [rows, setRows] = useState<RequestRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadPendingRequests()
      .then((next) => {
        if (alive) setRows(next);
      })
      .catch((cause) => {
        if (alive) setError(cause instanceof Error ? cause.message : "Queue load nahi hui");
      });
    return () => {
      alive = false;
    };
  }, []);

  async function act(row: RequestRow, action: "done" | "delete") {
    if (busyId) return;
    setBusyId(row.id);
    setError(null);
    try {
      if (action === "done") {
        await markRequestDone(row.id);
        setRows((current) => (current ?? []).filter((item) => item.id !== row.id));
      } else {
        await deleteRequest(row.id);
        setRows((current) => (current ?? []).filter((item) => item.id !== row.id));
      }
      onDone?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Action nahi chala");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="panelSection" id="requests">
      <div className="panelSection_head">
        <h2>Requests</h2>
        <span>{rows?.length ?? 0}</span>
      </div>

      {error ? (
        <PanelError message={error} />
      ) : rows === null ? (
        <PanelLoading label="Requests load ho rahi hain…" />
      ) : rows.length === 0 ? (
        <div className="panelEmptyRow">
          <Icon name="help" size={22} />
          <div>
            <strong>Koi pending request nahi</strong>
            <span>Naye requests yahan aayenge — students ne jo maanga hoga.</span>
          </div>
        </div>
      ) : (
        <div className="panelList">
          {rows.map((row) => (
            <article className="panelPaper" key={row.id}>
              <div className="panelPaper_main">
                <div className="panelPaper_tags">
                  {typeLabel(row.type) && (
                    <span className="libTag">{typeLabel(row.type)}</span>
                  )}
                  <span className="panelPaper_meta">{requestDate(row.created_at)}</span>
                  {row.name && row.name !== "Anonymous" ? (
                    <span className="panelPaper_meta">· {row.name}</span>
                  ) : (
                    <span className="panelPaper_meta">· Anonymous</span>
                  )}
                </div>
                <strong>{row.message}</strong>
                {requestLine(row) && (
                  <span className="panelPaper_meta">{requestLine(row)}</span>
                )}
              </div>
              <div className="panelPaperActions">
                <button
                  type="button"
                  className="button button--primary button--sm"
                  disabled={busyId === row.id}
                  onClick={() => act(row, "done")}
                >
                  <Icon name="check" size={15} />
                  Done karo
                </button>
                <button
                  type="button"
                  className="button button--ghost button--sm panelDanger"
                  disabled={busyId === row.id}
                  onClick={() => act(row, "delete")}
                >
                  <Icon name="trash" size={15} />
                  Delete karo
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
