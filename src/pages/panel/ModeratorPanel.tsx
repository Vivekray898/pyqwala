import { useEffect, useState } from "react";
import Icon from "../../components/Icon";
import { useAuth } from "../../auth/AuthProvider";
import { loadAdminStats, type AdminPaperRow } from "../../lib/papers";
import { PanelIntro, PanelPage, PanelStat } from "./paperUi";
import PendingSubmissions from "./PendingSubmissions";
import ModeratorPublished from "./ModeratorPublished";
import RequestQueue from "./RequestQueue";

export default function ModeratorPanel() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<{ pending: number; published: number; pendingToday: number } | null>(null);

  useEffect(() => {
    let alive = true;
    loadAdminStats()
      .then((next) => {
        if (alive) setStats(next);
      })
      .catch(() => {
        /* The queue below still works without the counters. */
      });
    return () => {
      alive = false;
    };
  }, []);

  function handleDone(_paper: AdminPaperRow) {
    setStats((current) =>
      current ? { ...current, pending: Math.max(0, current.pending - 1) } : current
    );
  }

  return (
    <PanelPage
      trail={[{ label: "Home", to: "/" }, { label: "Moderator" }]}
      back="/"
    >
      <PanelIntro
        icon="shield"
        eyebrow={`Moderator · ${profile?.display_name ?? "Moderator"}`}
        title="Pending queue"
        lede="Anonymous submissions yahan aate hain. Check karo, phir Approve ya Reject. Reject pe chhota reason likh sakte ho."
      >
        <div className="panelStats">
          <PanelStat label="Pending" value={stats?.pending ?? 0} />
          <PanelStat label="Aaj aaye" value={stats?.pendingToday ?? 0} />
        </div>
      </PanelIntro>

      <PendingSubmissions onDone={handleDone} />

      <ModeratorPublished
        onChanged={() =>
          setStats((current) =>
            current
              ? { ...current, pending: current.pending + 1, published: Math.max(0, current.published - 1) }
              : current
          )
        }
      />

      <RequestQueue />

      <p className="libHint panelHint">
        <Icon name="lock" size={14} />
        Pending paper approve hone tak site pe nahi dikhta. Reject karte hi PDF R2 se
        delete ho jati hai.
      </p>
    </PanelPage>
  );
}
