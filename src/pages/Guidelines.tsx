import { Link } from "react-router-dom";
import Breadcrumbs, { BreadcrumbsBottom } from "../components/Breadcrumbs";
import Icon from "../components/Icon";

const PRINCIPLES = [
  {
    icon: "book" as const,
    title: "Sirf study material",
    body: "PYQ, syllabus aur notes isi site pe hain. Koi discussion nahi, koi timepass nahi — seedha material milti hai.",
  },
  {
    icon: "upload" as const,
    title: "Jo share karo, source do",
    body: "Course, semester aur source likho. Apna summary hai to batao. Textbook se hai to reference limit ke andar raho.",
  },
  {
    icon: "shield" as const,
    title: "Logon ki privacy bachao",
    body: "Roll numbers, phone numbers, addresses ya private chats ke screenshots nahi. Contact page se report karo.",
  },
];

const RULES = [
  "PYQ, syllabus aur notes sirf library mein hain — browse karo, kholo, padho.",
  "Paper bhejna ho to /submit-paper se bhejo. Moderator approve karega, phir sabko dikhega.",
  "Koi paper, syllabus ya notes mila hi nahi? /request pe request bhej do — admin dekhega.",
  "Attachment ka naam course_sem_subject.pdf rakho. Bina naam ki file temp folder mein ek hafta padi rehti hai.",
  "Ek line likho material kis cheez ka hai, ek line likho kya missing hai.",
  "Reading lists aur summaries apni likho. Chapter extracts reference limit ke andar rakho.",
  "Upload mein personal details nahi — roll number, phone number, address hata diye jaate hain.",
];

export default function Guidelines() {
  const trail = [
    { label: "Home", to: "/" },
    { label: "Community rules", to: "/guidelines" },
  ];

  return (
    <div className="page page--reading">
      <Breadcrumbs trail={trail} />

      <header className="pageHeader">
        <span className="eyebrow">
          <Icon name="book" size={16} />
          Pehli baar aaye ho? Yeh padh lo
        </span>
        <h1>Community rules</h1>
        <p>
          Yeh wahi rules hain jo moderators actually use karte hain. Chhote
          rakhe hain — PYQ, Syllabus, Notes aur Request, bas itna hi.
        </p>
      </header>

      <div className="principlesGrid">
        {PRINCIPLES.map((principle) => (
          <div className="card principleCard" key={principle.title}>
            <span className="principleIcon">
              <Icon name={principle.icon} size={20} />
            </span>
            <h2>{principle.title}</h2>
            <p>{principle.body}</p>
          </div>
        ))}
      </div>

      <section className="card proseCard">
        <h2>Rules</h2>
        <ol className="ruleList">
          {RULES.map((rule, index) => (
            <li key={rule}>
              <span className="ruleNumber">{String(index + 1).padStart(2, "0")}</span>
              <p>{rule}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card proseCard">
        <h2>Rule toote to kya hota hai</h2>
        <div className="enforcement">
          <div>
            <span className="enforcementStep">Pehli baar</span>
            <h3>Edit ya hataana</h3>
            <p>
              Upload se private data hata diya jaata hai, ya galat jagah wala
              material sahi section mein move kiya jaata hai.
            </p>
          </div>
          <div>
            <span className="enforcementStep">Dobara</span>
            <h3>Review ke liye hold</h3>
            <p>
              Naye submissions dikhne se pehle review ke liye hold hoti hain.
              Library browse karna band nahi hota.
            </p>
          </div>
          <div>
            <span className="enforcementStep">Serious</span>
            <h3>Suspend</h3>
            <p>
              Harassment, doxxing ya repeat copyright abuse account suspend kar
              sakta hai. Har suspension reason ke saath log hota hai.
            </p>
          </div>
        </div>
      </section>

      <div className="noticeCard">
        <Icon name="flag" size={22} />
        <div>
          <strong>Kuch galat material dikh raha hai?</strong>
          <p>
            Contact page se batao. Likh rahe ho to paper ka link daalo — link
            wali reports ek din mein handle hoti hain.
          </p>
        </div>
        <Link to="/contact" className="button button--ghost">
          Team se baat karo
        </Link>
      </div>

      <BreadcrumbsBottom trail={trail} />
    </div>
  );
}
