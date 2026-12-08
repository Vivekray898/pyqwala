import type { ReactNode } from "react";
import Avatar from "./Avatar";
import Icon from "./Icon";

const proof = [
  { name: "Aarav Mehta", color: "#4f46e5", note: "shared 14 DBMS notes" },
  { name: "Priya Nair", color: "#0f766e", note: "answered 42 questions" },
  { name: "Rohan Das", color: "#b45309", note: "helped 9 first-years" },
];

/** Split auth surface: story on the left, focused form on the right. */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth auth--embedded">
      <div className="auth_grid">
        <section className="auth_story">
          <span className="auth_storyLabel">
            <Icon name="spark" size={16} />
            Students ka adda
          </span>
          <h2>
            Wo notes jo last sem
            <br />
            chahiye the.
          </h2>
          <p>
            PYQwala pe students notes exchange karte hain, syllabus decode karte
            hain, aur wo questions solve karte hain jo class mein puchne ka time
            nahi mila. Google se join karo — naya password yaad rakhne ki
            zaroorat nahi.
          </p>

          <ul className="auth_points">
            <li>
              <Icon name="check" size={16} />
              Papers save karo aur apna semester sorted rakho
            </li>
            <li>
              <Icon name="check" size={16} />
              Request karo jab koi paper ya notes na mile
            </li>
            <li>
              <Icon name="check" size={16} />
              Free hai, students chalate hain, aur yahin padhne wale moderate karte hain
            </li>
          </ul>

          <div className="auth_proof">
            <div className="auth_proofAvatars">
              {proof.map((person) => (
                <Avatar key={person.name} name={person.name} color={person.color} size={32} />
              ))}
            </div>
            <p>
              <strong>1,200+ students</strong> is sem notes aur answers share
              kar rahe hain.
            </p>
          </div>
        </section>

        <div className="auth_main">{children}</div>
      </div>
    </div>
  );
}
