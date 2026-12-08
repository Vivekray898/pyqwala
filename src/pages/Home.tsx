import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import { usePublicLibrary } from "../lib/usePaperLibrary";
import { categories } from "../seed";

export default function Home() {
  const { data } = usePublicLibrary();
  const papers = data?.stats.papers ?? 0;
  const syllabus = data?.stats.syllabus ?? 0;
  const notes = data?.stats.notes ?? 0;
  const courseCount = data?.courses.length ?? 0;
  const yearCount = data?.years.length ?? 0;

  return (
    <div className="page home home--library">
      <section className="libHero">
        <span className="heroLabel">
          <Icon name="cap" size={16} />
          Siliguri / NBU students ke liye
        </span>
        <h1>
          Paper chahiye?
          <br />
          Seedha kholo.
        </h1>
        <p className="libHero_lede">
          PYQ aur syllabus, bina thread padhe, bina reply ka wait kiye. Course
          chuno, paper kholo. Bas.
        </p>

        <Link to="/submit-paper" className="libHero_give">
          <Icon name="upload" size={18} />
          Paper bhejo — bina login ke
        </Link>

        <div className="libHero_cards">
          <Link to="/pyqs" className="libHeroCard libHeroCard--primary">
            <span className="libHeroCard_icon">
              <Icon name="book" size={26} />
            </span>
            <span className="libHeroCard_text">
              <strong>PYQs</strong>
              <span>Purane question papers. PDF ya Drive.</span>
            </span>
            <span className="libHeroCard_cta">
              Apna paper chuno
              <Icon name="arrow-right" size={18} />
            </span>
          </Link>

          <Link to="/syllabus" className="libHeroCard">
            <span className="libHeroCard_icon">
              <Icon name="cap" size={26} />
            </span>
            <span className="libHeroCard_text">
              <strong>Syllabus</strong>
              <span>Semester ka pura syllabus. Ek tap mein.</span>
            </span>
            <span className="libHeroCard_cta">
              Syllabus kholo
              <Icon name="arrow-right" size={18} />
            </span>
          </Link>

          <Link to="/notes" className="libHeroCard">
            <span className="libHeroCard_icon">
              <Icon name="book" size={26} />
            </span>
            <span className="libHeroCard_text">
              <strong>Notes</strong>
              <span>Class notes aur study material. Seedha kholo.</span>
            </span>
            <span className="libHeroCard_cta">
              Notes kholo
              <Icon name="arrow-right" size={18} />
            </span>
          </Link>
        </div>

        <p className="libHero_note">
          {papers} papers · {syllabus} syllabus links · {notes} notes ·{" "}
          {courseCount} courses · {yearCount} years
        </p>
      </section>

      <section className="libHow" aria-labelledby="how-title">
        <h2 id="how-title">Kaise kaam karta hai?</h2>
        <div className="libHow_grid">
          <div className="libHow_step">
            <span>1</span>
            <strong>Course chuno</strong>
            <p>BA, BSc ya BCom. Jo tumhara hai.</p>
          </div>
          <div className="libHow_step">
            <span>2</span>
            <strong>Year, sem, subject</strong>
            <p>Bas tap karte jao. Koi form nahi.</p>
          </div>
          <div className="libHow_step">
            <span>3</span>
            <strong>Paper kholo</strong>
            <p>PDF yahin khulega. Drive naye tab mein.</p>
          </div>
        </div>
      </section>

      <section id="browse" className="section">
        <div className="sectionHead">
          <h2>Study space chuno</h2>
          <p>PYQ, syllabus aur notes upar hain, forum neeche. Jo chahiye wahi kholo.</p>
        </div>
        <div className="libQuickGrid">
          <Link to="/pyqs" className="libQuick">
            <span className="libQuick_icon">
              <Icon name="book" size={22} />
            </span>
            <span>
              <strong>PYQs</strong>
              <span>Course → year → sem → subject</span>
            </span>
            <Icon name="arrow-right" size={18} />
          </Link>
          <Link to="/syllabus" className="libQuick">
            <span className="libQuick_icon">
              <Icon name="cap" size={22} />
            </span>
            <span>
              <strong>Syllabus</strong>
              <span>Course → sem → subject</span>
            </span>
            <Icon name="arrow-right" size={18} />
          </Link>
          <Link to="/notes" className="libQuick">
            <span className="libQuick_icon">
              <Icon name="book" size={22} />
            </span>
            <span>
              <strong>Notes</strong>
              <span>Course → year → sem → subject</span>
            </span>
            <Icon name="arrow-right" size={18} />
          </Link>
          <a href="#forum" className="libQuick libQuick--muted">
            <span className="libQuick_icon">
              <Icon name="message" size={22} />
            </span>
            <span>
              <strong>Forum</strong>
              <span>Doubts aur PYQwala support</span>
            </span>
            <Icon name="arrow-right" size={18} />
          </a>
        </div>
      </section>

      <section id="forum" className="section">
        <div className="sectionHead">
          <h2>Forum (optional)</h2>
          <p>
            Sirf doubts aur baat-cheet ke liye. Notes, papers aur syllabus
            library mein hain, forum mein nahi.
          </p>
        </div>
        <div className="forumMiniGrid">
          {categories.map((category) => (
            <Link
              key={category.slug}
              to={`/category/${category.slug}`}
              className="forumMini"
            >
              <strong>{category.name}</strong>
              <span>{category.forums.length} forums</span>
              <Icon name="chevron-right" size={18} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
