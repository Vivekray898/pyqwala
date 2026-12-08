import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../components/Icon";
import { usePublicLibrary } from "../lib/usePaperLibrary";
import {
  catalogFor,
  courseHint,
  isPlaceholder,
  kindLabel,
  paperCount,
  semesterLabel,
  type PaperKind,
  type PaperLibrary,
  type PaperListItem,
} from "../lib/papers";

export type Mode = "pyq" | "syllabus" | "notes";

type ModeConfig = {
  kind: PaperKind;
  root: string;
  nav: string;
  libraryName: string;
  icon: "book" | "cap";
  /** PYQ and Notes are tied to an exam year; syllabus is not. */
  hasYear: boolean;
  /** singular / plural for one course's items */
  courseUnit: [string, string];
  /** singular / plural for one year's items */
  yearUnit: [string, string];
  /** singular / plural for one semester's items */
  semUnit: [string, string];
  /** singular / plural for one subject's items */
  subjectUnit: [string, string];
  /** empty note-list heading — Notes has its own exact Hinglish line */
  emptyHeading: string;
  emptyLine: (subject: string) => string;
  introLine: string;
  listLine: string;
  openCta: string;
};

const PYQ: ModeConfig = {
  kind: "pyq",
  root: "/pyqs",
  nav: "PYQs",
  libraryName: "PYQ Library",
  icon: "book",
  hasYear: true,
  courseUnit: ["paper", "papers"],
  yearUnit: ["paper", "papers"],
  semUnit: ["paper", "papers"],
  subjectUnit: ["paper", "papers"],
  emptyHeading: "Abhi is subject ka koi paper nahi hai",
  emptyLine: (subject) =>
    `${subject} ke PYQ abhi upload nahi hue. Baad mein wapas aana.`,
  introLine:
    "Course chuno, phir year, semester aur subject. Paper seedha khulega.",
  listLine:
    "Neeche se paper kholo. File hai to yahin khulega, Drive hai to naye tab mein.",
  openCta: "Paper kholo",
};

const SYLLABUS: ModeConfig = {
  kind: "syllabus",
  root: "/syllabus",
  nav: "Syllabus",
  libraryName: "Syllabus Library",
  icon: "cap",
  hasYear: false,
  courseUnit: ["syllabus doc", "syllabus docs"],
  yearUnit: ["syllabus doc", "syllabus docs"],
  semUnit: ["syllabus doc", "syllabus docs"],
  subjectUnit: ["syllabus link", "syllabus links"],
  emptyHeading: "Abhi is subject ke koi syllabus links nahi hain",
  emptyLine: (subject) =>
    `${subject} ke syllabus links abhi upload nahi hue. Baad mein wapas aana.`,
  introLine:
    "Course chuno, phir semester aur subject. Syllabus seedha khulega.",
  listLine:
    "Neeche se syllabus kholo. File hai to yahin khulega, Drive hai to naye tab mein.",
  openCta: "Syllabus kholo",
};

const NOTES: ModeConfig = {
  kind: "notes",
  root: "/notes",
  nav: "Notes",
  libraryName: "Notes Library",
  icon: "book",
  hasYear: true,
  courseUnit: ["note", "notes"],
  yearUnit: ["note", "notes"],
  semUnit: ["note", "notes"],
  subjectUnit: ["note", "notes"],
  emptyHeading: "Abhi is subject ke notes nahi hain.",
  emptyLine: (subject) =>
    `${subject} ke notes abhi upload nahi hue. Baad mein wapas aana.`,
  introLine:
    "Course chuno, phir year, semester aur subject. Note seedha khulega.",
  listLine:
    "Neeche se note kholo. File hai to yahin khulega, Drive hai to naye tab mein.",
  openCta: "Note kholo",
};

const CONFIG: Record<Mode, ModeConfig> = {
  pyq: PYQ,
  syllabus: SYLLABUS,
  notes: NOTES,
};

function unit(count: number, [one, many]: [string, string]): string {
  return count === 1 ? one : many;
}

type Crumb = { label: string; to: string };

function Crumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav className="libCrumbs" aria-label="Breadcrumb">
      {trail.map((crumb, index) => {
        const last = index === trail.length - 1;
        return (
          <span key={`${crumb.to}-${index}`} className="libCrumbs_item">
            {last ? (
              <span aria-current="page">{crumb.label}</span>
            ) : (
              <Link to={crumb.to}>{crumb.label}</Link>
            )}
            {!last && <Icon name="chevron-right" size={13} />}
          </span>
        );
      })}
    </nav>
  );
}

function Actions({ back }: { back: string }) {
  return (
    <div className="libActions">
      <Link to={back} className="button button--ghost">
        <Icon name="arrow-left" size={17} />
        Wapas jao
      </Link>
      <Link to="/" className="button button--ghost">
        <Icon name="home" size={17} />
        Home
      </Link>
    </div>
  );
}

function Missing({ mode }: { mode: Mode }) {
  const cfg = CONFIG[mode];
  return (
    <>
      <Crumbs
        trail={[
          { label: "Home", to: "/" },
          { label: cfg.nav, to: cfg.root },
          { label: "Nahi mila", to: "#" },
        ]}
      />
      <Actions back={cfg.root} />
      <div className="libEmpty">
        <span className="libEmpty_icon">
          <Icon name="compass" size={30} />
        </span>
        <h1>Yeh page nahi mila</h1>
        <p>Link purana lag raha hai. Neeche se phir se chuno.</p>
        <Link to={cfg.root} className="button button--primary">
          {cfg.nav} kholo
        </Link>
      </div>
    </>
  );
}

function LibraryLoading() {
  return (
    <div className="libPage" aria-busy="true">
      <div className="libLoading">
        <span className="libEmpty_icon">
          <Icon name="book" size={26} />
        </span>
        <h1>Papers load ho rahe hain…</h1>
        <p>Ek second, library khul rahi hai.</p>
        <span className="skeleton skeleton--title" />
        <span className="skeleton" />
      </div>
    </div>
  );
}

function LibraryError({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div className="libPage">
      <div className="libEmpty">
        <span className="libEmpty_icon">
          <Icon name="alert" size={30} />
        </span>
        <h1>Library load nahi hui</h1>
        <p>{message || "Network thoda slow lag raha hai. Phir try karo."}</p>
        <div className="libActions">
          <button type="button" className="button button--primary" onClick={retry}>
            Phir try karo
          </button>
          <Link to="/" className="button button--ghost">
            Home jao
          </Link>
        </div>
      </div>
    </div>
  );
}

function CourseCards({ mode, data }: { mode: Mode; data: PaperLibrary }) {
  const cfg = CONFIG[mode];
  return (
    <div className="libGrid libGrid--courses">
      {data.courses.map((course) => {
        const count = paperCount(data, {
          kind: cfg.kind,
          course: course.code,
        });
        return (
          <Link
            key={course.code}
            to={`${cfg.root}/${course.code.toLowerCase()}`}
            className="libCard libCard--big"
          >
            <span className="libCard_icon">
              <Icon name="cap" size={24} />
            </span>
            <span className="libCard_body">
              <strong>{course.name}</strong>
              <span>{courseHint(course.code)}</span>
              <span className="libCard_meta">
                {count} {unit(count, cfg.courseUnit)} total
              </span>
            </span>
            <Icon name="arrow-right" size={20} className="libCard_arrow" />
          </Link>
        );
      })}
    </div>
  );
}

function YearCards({
  mode,
  course,
  data,
}: {
  mode: Mode;
  course: string;
  data: PaperLibrary;
}) {
  const cfg = CONFIG[mode];
  // data.years is already sorted oldest-to-newest; keep that order.
  return (
    <div className="libGrid">
      {data.years.map((row) => {
        const count = paperCount(data, {
          kind: cfg.kind,
          course,
          year: row.year,
        });
        return (
          <Link
            key={row.year}
            to={`${cfg.root}/${course.toLowerCase()}/${row.year}`}
            className="libCard"
          >
            <span className="libCard_icon">
              <Icon name={cfg.icon} size={22} />
            </span>
            <span className="libCard_body">
              <strong>{row.year}</strong>
              <span>
                {count} {unit(count, cfg.yearUnit)}
              </span>
            </span>
            <Icon name="chevron-right" size={19} className="libCard_arrow" />
          </Link>
        );
      })}
    </div>
  );
}

function SemesterCards({
  mode,
  course,
  year,
  data,
}: {
  mode: Mode;
  course: string;
  year?: number;
  data: PaperLibrary;
}) {
  const cfg = CONFIG[mode];
  return (
    <div className="libGrid libGrid--sem">
      {data.semesters.map((row) => {
        const count = paperCount(data, {
          kind: cfg.kind,
          course,
          year: cfg.hasYear ? year : undefined,
          semester: row.number,
        });
        const base = cfg.hasYear
          ? `${cfg.root}/${course.toLowerCase()}/${year}/sem-${row.number}`
          : `${cfg.root}/${course.toLowerCase()}/sem-${row.number}`;
        return (
          <Link key={row.number} to={base} className="libCard">
            <span className="libCard_icon">
              <Icon name="grid" size={21} />
            </span>
            <span className="libCard_body">
              <strong>{semesterLabel(row.number)}</strong>
              <span>
                {count} {unit(count, cfg.semUnit)}
              </span>
            </span>
            <Icon name="chevron-right" size={19} className="libCard_arrow" />
          </Link>
        );
      })}
    </div>
  );
}

function SubjectCards({
  mode,
  course,
  year,
  semester,
  data,
}: {
  mode: Mode;
  course: string;
  year?: number;
  semester: number;
  data: PaperLibrary;
}) {
  const cfg = CONFIG[mode];
  const subjects = catalogFor(data, course, semester);

  if (subjects.length === 0) {
    return (
      <div className="libEmpty">
        <span className="libEmpty_icon">
          <Icon name="book" size={30} />
        </span>
        <h2>Is semester ke subjects abhi add nahi hue</h2>
        <p>Thoda time do. Admin naye subjects add kar raha hai.</p>
      </div>
    );
  }

  const base = cfg.hasYear
    ? `${cfg.root}/${course.toLowerCase()}/${year}/sem-${semester}`
    : `${cfg.root}/${course.toLowerCase()}/sem-${semester}`;

  return (
    <div className="libGrid">
      {subjects.map((subject) => {
        const count = paperCount(data, {
          kind: cfg.kind,
          course,
          year: cfg.hasYear ? year : undefined,
          semester,
          subject,
        });
        return (
          <Link
            key={subject}
            to={`${base}/${encodeURIComponent(subject)}`}
            className="libCard"
          >
            <span className="libCard_icon">
              <Icon name="book" size={21} />
            </span>
            <span className="libCard_body">
              <strong>{subject}</strong>
              <span>
                {count > 0
                  ? `${count} ${unit(count, cfg.subjectUnit)}`
                  : "Abhi kuch nahi"}
              </span>
            </span>
            <Icon name="chevron-right" size={19} className="libCard_arrow" />
          </Link>
        );
      })}
    </div>
  );
}

function PaperList({
  mode,
  course,
  year,
  semester,
  subject,
  data,
}: {
  mode: Mode;
  course: string;
  year?: number;
  semester: number;
  subject: string;
  data: PaperLibrary;
}) {
  const cfg = CONFIG[mode];
  const rows: PaperListItem[] = data.papers;

  if (rows.length === 0) {
    const back = cfg.hasYear
      ? `${cfg.root}/${course.toLowerCase()}/${year}/sem-${semester}`
      : `${cfg.root}/${course.toLowerCase()}/sem-${semester}`;
    return (
      <div className="libEmpty">
        <span className="libEmpty_icon">
          <Icon name="book" size={30} />
        </span>
        <h2>{cfg.emptyHeading}</h2>
        <p>{cfg.emptyLine(subject)}</p>
        <Link to={back} className="button button--primary">
          Doosra subject chuno
        </Link>
      </div>
    );
  }

  return (
    <div className="libPaperList">
      {rows.map((paper) => {
        const meta = cfg.hasYear
          ? `${paper.course} · ${paper.year} · ${semesterLabel(semester)} · ${paper.subject}`
          : `${paper.course} · ${semesterLabel(semester)} · ${paper.subject}`;
        const inner = (
          <>
            <span className="libPaper_icon">
              <Icon name={paper.type === "file" ? "book" : "external"} size={22} />
            </span>
            <span className="libPaper_body">
              <strong>{paper.title}</strong>
              <span className="libPaper_meta">{meta}</span>
              <span className="libPaper_tags">
                <span className="libTag">
                  {paper.type === "file" ? "PDF" : "Drive"}
                </span>
                <span className="libTag">{kindLabel(paper.kind)}</span>
                {isPlaceholder(paper.drive_url) && (
                  <span className="libTag libTag--warn">PLACEHOLDER</span>
                )}
              </span>
            </span>
            <span className="libPaper_cta">
              {paper.type === "file" ? cfg.openCta : "Drive par kholo"}
              <Icon name="arrow-right" size={17} />
            </span>
          </>
        );

        return paper.type === "drive" &&
          paper.drive_url &&
          !isPlaceholder(paper.drive_url) ? (
          <a
            key={paper.id}
            href={paper.drive_url}
            target="_blank"
            rel="noopener noreferrer"
            className="libPaper"
          >
            {inner}
          </a>
        ) : (
          <Link key={paper.id} to={`/paper/${paper.id}`} className="libPaper">
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

/** One component, teeno libraries ke saare steps. URL hi state hai. */
export default function Library({ mode }: { mode: Mode }) {
  const cfg = CONFIG[mode];
  const params = useParams<{
    course?: string;
    year?: string;
    semester?: string;
    subject?: string;
  }>();
  const courseParam = params.course;
  const semesterMatch = params.semester?.match(/^sem-(\d+)$/);
  const semester = semesterMatch ? Number(semesterMatch[1]) : undefined;
  const yearParam = params.year ? Number(params.year) : undefined;
  const subjectParam = params.subject;

  const filter = useMemo(() => {
    if (!courseParam || semester === undefined || !subjectParam) return null;
    return {
      kind: cfg.kind,
      course: courseParam.toUpperCase(),
      year: cfg.hasYear ? yearParam : undefined,
      semester,
      subject: subjectParam,
    };
  }, [courseParam, cfg, semester, subjectParam, yearParam]);

  const { data, loading, error, reload } = usePublicLibrary(filter);

  const root = cfg.root;
  const course = data?.courses.find(
    (entry) => entry.code.toLowerCase() === (params.course ?? "").toLowerCase()
  );
  const year = yearParam;
  const yearExists = data?.years.some((entry) => entry.year === year) ?? false;
  const semesterExists =
    data?.semesters.some((entry) => entry.number === semester) ?? false;

  if (loading && !data) return <LibraryLoading />;
  if (error || !data) {
    return <LibraryError message={error ?? "Data nahi aaya"} retry={reload} />;
  }

  if (!course) {
    if (params.course) return <Missing mode={mode} />;
    return (
      <div className="libPage">
        <Crumbs
          trail={[
            { label: "Home", to: "/" },
            { label: cfg.nav, to: root },
          ]}
        />
        <Actions back="/" />
        <header className="libIntro">
          <span className="eyebrow">
            <Icon name={cfg.icon} size={16} />
            {cfg.libraryName}
          </span>
          <h1>Konsa course hai tumhara?</h1>
          <p>{cfg.introLine}</p>
        </header>
        {data.courses.length === 0 ? (
          <div className="libEmpty">
            <span className="libEmpty_icon">
              <Icon name="cap" size={30} />
            </span>
            <h2>Abhi koi course add nahi hua</h2>
            <p>Admin pehla course add karega, phir yahan dikhega.</p>
          </div>
        ) : (
          <CourseCards mode={mode} data={data} />
        )}
      </div>
    );
  }

  if (cfg.hasYear && (year === undefined || !yearExists)) {
    if (params.year) return <Missing mode={mode} />;
    return (
      <div className="libPage">
        <Crumbs
          trail={[
            { label: "Home", to: "/" },
            { label: cfg.nav, to: root },
            { label: course.name, to: `${root}/${course.code.toLowerCase()}` },
          ]}
        />
        <Actions back={root} />
        <header className="libIntro">
          <span className="eyebrow">
            <Icon name={cfg.icon} size={16} />
            {course.name} · {cfg.nav}
          </span>
          <h1>Year select karo</h1>
          <p>Kis saal ka chahiye? Year pe tap karo.</p>
        </header>
        <YearCards mode={mode} course={course.code} data={data} />
      </div>
    );
  }

  if (semester === undefined || !semesterExists) {
    if (params.semester) return <Missing mode={mode} />;
    const back = cfg.hasYear
      ? `${root}/${course.code.toLowerCase()}`
      : root;
    return (
      <div className="libPage">
        <Crumbs
          trail={[
            { label: "Home", to: "/" },
            { label: cfg.nav, to: root },
            {
              label: course.name,
              to: `${root}/${course.code.toLowerCase()}`,
            },
            ...(cfg.hasYear && year
              ? [
                  {
                    label: String(year),
                    to: `${root}/${course.code.toLowerCase()}/${year}`,
                  },
                ]
              : []),
            { label: "Semester", to: "#" },
          ]}
        />
        <Actions back={back} />
        <header className="libIntro">
          <span className="eyebrow">
            <Icon name="grid" size={16} />
            {course.name}
            {cfg.hasYear && year ? ` · ${year}` : ""}
          </span>
          <h1>Semester chuno</h1>
          <p>Apna semester select karo. Uske baad subject aa jayega.</p>
        </header>
        <SemesterCards
          mode={mode}
          course={course.code}
          year={year}
          data={data}
        />
      </div>
    );
  }

  const subjectBase = cfg.hasYear
    ? `${root}/${course.code.toLowerCase()}/${year}/sem-${semester}`
    : `${root}/${course.code.toLowerCase()}/sem-${semester}`;

  if (!subjectParam) {
    return (
      <div className="libPage">
        <Crumbs
          trail={[
            { label: "Home", to: "/" },
            { label: cfg.nav, to: root },
            { label: course.name, to: `${root}/${course.code.toLowerCase()}` },
            ...(cfg.hasYear && year
              ? [
                  {
                    label: String(year),
                    to: `${root}/${course.code.toLowerCase()}/${year}`,
                  },
                ]
              : []),
            { label: semesterLabel(semester), to: subjectBase },
          ]}
        />
        <Actions
          back={
            cfg.hasYear
              ? `${root}/${course.code.toLowerCase()}/${year}`
              : `${root}/${course.code.toLowerCase()}`
          }
        />
        <header className="libIntro">
          <span className="eyebrow">
            <Icon name="book" size={16} />
            {course.name}
            {cfg.hasYear && year ? ` · ${year}` : ""} ·{" "}
            {semesterLabel(semester)}
          </span>
          <h1>Subject chuno</h1>
          <p>Jis subject ka chahiye, uspe tap karo.</p>
        </header>
        <SubjectCards
          mode={mode}
          course={course.code}
          year={year}
          semester={semester}
          data={data}
        />
      </div>
    );
  }

  const knownSubject = catalogFor(data, course.code, semester).find(
    (entry) => entry.toLowerCase() === subjectParam.toLowerCase()
  );
  if (!knownSubject) return <Missing mode={mode} />;

  const rows = data.papers;

  return (
    <div className="libPage">
      <Crumbs
        trail={[
          { label: "Home", to: "/" },
          { label: cfg.nav, to: root },
          { label: course.name, to: `${root}/${course.code.toLowerCase()}` },
          ...(cfg.hasYear && year
            ? [
                {
                  label: String(year),
                  to: `${root}/${course.code.toLowerCase()}/${year}`,
                },
              ]
            : []),
          { label: semesterLabel(semester), to: subjectBase },
          {
            label: knownSubject,
            to: `${subjectBase}/${encodeURIComponent(knownSubject)}`,
          },
        ]}
      />
      <Actions back={subjectBase} />
      <header className="libIntro">
        <span className="eyebrow">
          <Icon name="book" size={16} />
          {course.name}
          {cfg.hasYear && year ? ` · ${year}` : ""} · {semesterLabel(semester)}
        </span>
        <h1>{knownSubject}</h1>
        {rows.length > 0 && <p>{cfg.listLine}</p>}
      </header>
      <PaperList
        mode={mode}
        course={course.code}
        year={year}
        semester={semester}
        subject={knownSubject}
        data={data}
      />
    </div>
  );
}
