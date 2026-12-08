import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Breadcrumbs, { BreadcrumbsBottom } from "../components/Breadcrumbs";
import Icon from "../components/Icon";
import {
  kindLabel,
  searchPublicPapers,
  semesterLabel,
  type PaperListItem,
} from "../lib/papers";

function Highlight({ text, needle }: { text: string; needle: string }) {
  if (!needle) return <>{text}</>;
  const index = text.toLowerCase().indexOf(needle.toLowerCase());
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  );
}

export default function Search() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const q = (params.get("q") ?? "").trim();
  const [paperResults, setPaperResults] = useState<PaperListItem[]>([]);
  const [searching, setSearching] = useState(false);

  // 500ms debounce: one request after typing stops, never one per keystroke.
  useEffect(() => {
    if (!q) {
      setPaperResults([]);
      return;
    }
    let alive = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchPublicPapers(q)
        .then((papers) => {
          if (!alive) return;
          setPaperResults(papers);
          setSearching(false);
        })
        .catch(() => {
          if (alive) setSearching(false);
        });
    }, 500);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [q]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("q");
    const term = typeof value === "string" ? value.trim() : "";
    navigate(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
  };

  const trail = [
    { label: "Home", to: "/" },
    { label: "Search", to: "/search" },
  ];

  const total = paperResults.length;

  return (
    <div className="page">
      <Breadcrumbs trail={trail} />

      <header className="searchHeader">
        <span className="eyebrow">
          <Icon name="search" size={16} />
          Papers, syllabus aur notes
        </span>
        <h1>Paper dhoondo — subject ya naam se</h1>
        <form className="searchBar" onSubmit={submit} role="search">
          <Icon name="search" size={20} />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Subject, paper ka naam, course ya year…"
            aria-label="Paper ya subject search karo"
            ref={(node) => {
              // Focusing on a phone pops the keyboard over the results.
              if (node && window.matchMedia("(min-width: 820px)").matches) {
                node.focus();
              }
            }}
          />
          <button type="submit" className="button button--primary">
            Search karo
          </button>
        </form>
        <div className="heroQuick">
          <span>Try karo:</span>
          <Link to="/search?q=English">English</Link>
          <Link to="/search?q=Education">Education</Link>
          <Link to="/search?q=BA%202025">BA 2025</Link>
          <Link to="/search?q=syllabus">Syllabus</Link>
        </div>
      </header>

      {q === "" ? (
        <div className="searchEmpty">
          <div className="card sideCard">
            <h2 className="asideTitle">Search ke tips</h2>
            <ul className="tipsList">
              <li>Subject ka naam daalo, jaise &ldquo;English&rdquo;.</li>
              <li>Paper ka title, course ya year bhi chalega.</li>
              <li>Search sirf papers, syllabus aur notes dhoondhta hai.</li>
            </ul>
          </div>
          <div className="card sideCard">
            <h2 className="asideTitle">Ya phir seedha browse karo</h2>
            <ul className="spaceList">
              <li>
                <Link to="/pyqs">
                  <span>PYQ Library</span>
                  <span>Course → year → sem → subject</span>
                </Link>
              </li>
              <li>
                <Link to="/syllabus">
                  <span>Syllabus Library</span>
                  <span>Course → sem → subject</span>
                </Link>
              </li>
              <li>
                <Link to="/notes">
                  <span>Notes Library</span>
                  <span>Course → year → sem → subject</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <section className="searchResults">
          <div className="searchResults_head">
            <h2>
              {searching && paperResults.length === 0
                ? "Dhoondh rahe hain…"
                : `${total} result${total === 1 ? "" : "s"} mile “${q}” ke liye`}
            </h2>
            <span className="searchResults_scope">Sirf papers, syllabus aur notes</span>
          </div>

          {paperResults.length > 0 && (
            <>
              <h3 className="searchGroupTitle">Papers ({paperResults.length})</h3>
              <div className="card resultList">
                {paperResults.map((paper) => (
                  <Link
                    to={`/paper/${paper.id}`}
                    className="resultRow"
                    key={paper.id}
                  >
                    <span className="resultRow_avatar resultRow_avatar--paper">
                      <Icon
                        name={paper.type === "file" ? "book" : "external"}
                        size={17}
                      />
                    </span>
                    <span className="resultRow_main">
                      <strong>
                        <Highlight text={paper.title} needle={q} />
                      </strong>
                      <span className="resultRow_meta">
                        {kindLabel(paper.kind)} ·{" "}
                        {paper.course} ·{" "}
                        {paper.year ? `${paper.year} · ` : ""}
                        {semesterLabel(paper.semester)} · {paper.subject}
                      </span>
                    </span>
                    <span className="resultRow_stats">
                      <span>{paper.type === "file" ? "PDF" : "Drive"}</span>
                    </span>
                    <Icon name="chevron-right" size={18} />
                  </Link>
                ))}
              </div>
            </>
          )}

          {total === 0 && !searching ? (
            <div className="emptyState emptyState--inline card">
              <span className="emptyState_icon">
                <Icon name="search" size={26} />
              </span>
              <h2>Kuch nahi mila abhi</h2>
              <p>
                Subject ka chhota naam try karo, ya library browse karo. Jo
                chahiye woh mila hi nahi? Request bhej do.
              </p>
              <div className="emptyState_actions">
                <Link to="/pyqs" className="button button--primary">
                  PYQs kholo
                </Link>
                <Link to="/syllabus" className="button button--ghost">
                  Syllabus kholo
                </Link>
                <Link to="/request" className="button button--ghost">
                  Request karo
                </Link>
              </div>
            </div>
          ) : null}
        </section>
      )}

      <BreadcrumbsBottom trail={trail} />
    </div>
  );
}
