import { Link } from "react-router-dom";
import Breadcrumbs, { BreadcrumbsBottom } from "../components/Breadcrumbs";
import Icon from "../components/Icon";

const ROUTES = [
  {
    icon: "flag" as const,
    title: "Galat material report karo",
    body: "Paper ka link aur kya galat hai — dono likho. Link wali reports ek din mein handle hoti hain.",
    action: { label: "Reporting kaise kaam karti hai", to: "/guidelines" },
  },
  {
    icon: "book" as const,
    title: "Notes galat ya missing",
    body: "Request page se material maango, ya course code aur kya galat hai batao.",
    action: { label: "Request karo", to: "/request" },
  },
  {
    icon: "shield" as const,
    title: "Copyright ya takedown",
    body: "Kaam, exact link aur contact address daalo. Claim check hone tak material hata diya jayega.",
    action: { label: "Policy padho", to: "/privacy" },
  },
  {
    icon: "user" as const,
    title: "Account access",
    body: "Ho sake to pehle login karo, phir usi account se likho taaki request profile se match ho sake.",
    action: { label: "Login karo", to: "/login" },
  },
];

export default function Contact() {
  const trail = [
    { label: "Home", to: "/" },
    { label: "Contact", to: "/contact" },
  ];

  return (
    <div className="page">
      <Breadcrumbs trail={trail} />

      <header className="pageHeader">
        <span className="eyebrow">
          <Icon name="mail" size={16} />
          Har message padhte hain
        </span>
        <h1>Contact aur reports</h1>
        <p>
          Papers aur requests seedha site pe solve ho jaate hain. Private baat ke
          liye team ko email karo aur link daalo taaki check ho sake.
        </p>
      </header>

      <div className="contactGrid">
        {ROUTES.map((route) => (
          <article className="card contactCard" key={route.title}>
            <span className="contactIcon">
              <Icon name={route.icon} size={20} />
            </span>
            <h2>{route.title}</h2>
            <p>{route.body}</p>
            <Link to={route.action.to} className="textLink">
              {route.action.label} <Icon name="arrow-right" size={15} />
            </Link>
          </article>
        ))}
      </div>

      <div className="contactSplit">
        <div className="card contactEmail">
          <span className="contactIcon">
            <Icon name="mail" size={20} />
          </span>
          <h2>Team ko email karo</h2>
          <p>
            Account, privacy ya safety issues ke liye. Term mein do working days
            ke andar reply karte hain; exam weeks mein thoda zyada time.
          </p>
          <a className="button button--primary" href="mailto:contact@PYQwala.net">
            contact@PYQwala.net
            <Icon name="external" size={16} />
          </a>
          <span className="contactFinePrint">
            Email pe password ya private student documents kabhi mat bhejo.
          </span>
        </div>

        <div className="card contactTimes">
          <h2>Reply time</h2>
          <dl className="detailList">
            <div>
              <dt>Link wali reports</dt>
              <dd>Aaj hi</dd>
            </div>
            <div>
              <dt>Copyright claims</dt>
              <dd>24 ghante mein</dd>
            </div>
            <div>
              <dt>General mail</dt>
              <dd>2 working days</dd>
            </div>
            <div>
              <dt>Safety emergency</dt>
              <dd>Turant</dd>
            </div>
          </dl>
        </div>
      </div>

      <BreadcrumbsBottom trail={trail} />
    </div>
  );
}
