import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Breadcrumbs, { BreadcrumbsBottom } from "../components/Breadcrumbs";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import { timeAgo } from "../lib/format";
import { searchTopics } from "../lib/topics";
import {
  kindLabel,
  searchPublicPapers,
  semesterLabel,
  type PaperListItem,
} from "../lib/papers";
import { categories, fmtCount } from "../seed";
import type { DbTopic } from "../lib/supabase";

type Hit = {
  id: string;
  title: string;
  forumName: string;
  forumSlug: string;
  starter: string;
  starterColor?: string;
  replies: number;
  views: number;
  time: string;
  isDb?: boolean;
};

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
  const needle = q.toLowerCase();
  const [live, setLive] = useState<DbTopic[]>([]);
  const [paperResults, setPaperResults] = useState<PaperListItem[]>([]);
  const [searching, setSearching] = useState(false);

  // 500ms debounce: one request after typing stops, never one per keystroke.
  useEffect(() => {
    if (!q) {
      setLive([]);
      setPaperResults([]);
      return;
    }
    let alive = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      Promise.all([searchTopics(q), searchPublicPapers(q)])
        .then(([topics, papers]) => {
          if (!alive) return;
          setLive(topics);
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

  const results = useMemo<Hit[]>(() => {
    if (!q) return [];

    const liveHits: Hit[] = live.map((topic) => ({
      id: topic.id,
      title: topic.title,
      forumName:
        categories
          .flatMap((category) => category.forums)
          .find((forum) => forum.slug === topic.forum_slug)?.name ?? "Discussion",
      forumSlug: topic.forum_slug,
      starter: topic.author?.display_name ?? "Member",
      replies: topic.replies?.[0]?.count ?? 0,
      views: topic.views,
      time: timeAgo(topic.created_at),
      isDb: true,
    }));

    const seedHits: Hit[] = [];
    for (const category of categories) {
      for (const forum of category.forums) {
        for (const topic of forum.topics) {
          const inTitle = topic.title.toLowerCase().includes(needle);
          const inBody = topic.posts.some((post) =>
            post.body.join(" ").toLowerCase().includes(needle)
          );
          if (inTitle || inBody) {
            seedHits.push({
              id: topic.id,
              title: topic.title,
              forumName: forum.name,
              forumSlug: forum.slug,
              starter: topic.starter.name,
              starterColor: topic.starter.color,
              replies: topic.posts.length - 1,
              views: topic.views,
              time: topic.started,
            });
          }
        }
      }
    }

    return [...liveHits, ...seedHits].slice(0, 20);
  }, [q, needle, live]);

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

  const total = paperResults.length + results.length;

  return (
    <div className="page">
      <Breadcrumbs trail={trail} />

      <header className="searchHeader">
        <span className="eyebrow">
          <Icon name="search" size={16} />
          Papers pehle, phir forum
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
              <li>Papers pehle aayenge, forum ke threads neeche.</li>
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
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link to={`/category/${category.slug}`}>
                    <span>{category.name}</span>
                    <span>{category.forums.length} forums</span>
                  </Link>
                </li>
              ))}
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
            <span className="searchResults_scope">Papers pehle · Forum baad mein</span>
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
                Subject ka chhota naam try karo, ya library browse karo. Forum
                mein bhi dekh sakte ho.
              </p>
              <div className="emptyState_actions">
                <Link to="/pyqs" className="button button--primary">
                  PYQs kholo
                </Link>
                <Link to="/syllabus" className="button button--ghost">
                  Syllabus kholo
                </Link>
                <Link to="/notes" className="button button--ghost">
                  Notes kholo
                </Link>
              </div>
            </div>
          ) : (
            results.length > 0 && (
              <>
                <h3 className="searchGroupTitle">
                  Forum ke threads ({results.length})
                </h3>
                <div className="card resultList">
                  {results.map((hit) => (
                    <Link
                      to={`/topic/${hit.id}`}
                      className="resultRow"
                      key={`${hit.isDb ? "db" : "seed"}-${hit.id}`}
                    >
                      {hit.starterColor ? (
                        <Avatar
                          name={hit.starter}
                          color={hit.starterColor}
                          size={38}
                        />
                      ) : (
                        <span className="resultRow_avatar">
                          <Icon name="message" size={17} />
                        </span>
                      )}
                      <span className="resultRow_main">
                        <strong>
                          <Highlight text={hit.title} needle={q} />
                        </strong>
                        <span className="resultRow_meta">
                          <span>{hit.forumName}</span> mein · {hit.starter} ·{" "}
                          {hit.time}
                        </span>
                      </span>
                      <span className="resultRow_stats">
                        <span>{hit.replies} replies</span>
                        <span>{fmtCount(hit.views)} views</span>
                      </span>
                      <Icon name="chevron-right" size={18} />
                    </Link>
                  ))}
                </div>
              </>
            )
          )}
        </section>
      )}

      <BreadcrumbsBottom trail={trail} />
    </div>
  );
}
