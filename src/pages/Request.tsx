import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Breadcrumbs from "../components/Breadcrumbs";
import Icon from "../components/Icon";
import { submitRequest, RequestError } from "../lib/requests";

export default function Request() {
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = "Request karo — bina login ke - PYQwala";
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (message.trim().length < 3) {
      setError("Detail me likho, kya chahiye?");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitRequest({
        message: message.trim(),
        name: name.trim(),
        honeypot,
      });
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      setError(
        cause instanceof RequestError
          ? cause.message
          : "Kuch galat ho gaya. Thodi der baad try karo."
      );
    } finally {
      setBusy(false);
    }
  }

  const trail = [
    { label: "Home", to: "/" },
    { label: "Request", to: "/request" },
  ];

  if (sent) {
    return (
      <section className="submitPage">
        <Breadcrumbs trail={trail} />
        <div className="submitDone">
          <span className="submitDone_badge">
            <Icon name="check" size={26} />
          </span>
          <h1>Shukriya!</h1>
          <p>
            Tumhari request mil gayi. Admin dekhega aur paper milte hi site pe
            daal dega.
          </p>
          <Link to="/" className="submitBigButton">
            <Icon name="home" size={18} />
            Home pe wapas jao
          </Link>
          <button
            type="button"
            className="submitLinkButton"
            onClick={() => {
              setSent(false);
              setMessage("");
              setName("");
            }}
          >
            Ek aur request bhejo
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="submitPage">
      <Breadcrumbs trail={trail} />

      <div className="submitHead">
        <span className="submitHead_kicker">
          <Icon name="help" size={16} />
          Bina login ke
        </span>
        <h1>Request karo</h1>
        <p>
          Paper, syllabus ya notes nahi mila? Yahan likh do — admin dekhega aur
          milte hi site pe daal dega. Koi discussion nahi, seedha request.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="submitStep">
          <h2>Detail me likho</h2>
          <div className="field">
            <textarea
              rows={5}
              value={message}
              maxLength={1000}
              onChange={(event) => {
                setMessage(event.target.value);
                setError(null);
              }}
              placeholder="Jaise: 5th Sem Education ka 2024 ka paper chahiye"
              aria-label="Detail me likho"
            />
          </div>

          <h2>
            Tumhara naam <span className="submitStep_optional">(optional hai)</span>
          </h2>
          <div className="field">
            <input
              type="text"
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
              placeholder="Naam nahi dena hai to khali chhodo — Anonymous rahega"
              aria-label="Tumhara naam (optional)"
            />
          </div>

          {/* honeypot — bots fill this, students never see it */}
          <input
            type="text"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hpField"
          />

          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="button button--primary submitBigButton"
            disabled={busy}
          >
            <Icon name="check" size={18} />
            {busy ? "Bhej rahe hain…" : "Request bhejo"}
          </button>
          <p className="libHint">
            <Icon name="lock" size={14} />
            Login ki zaroorat nahi. Email, phone ya password kuch nahi maangte.
          </p>
        </div>
      </form>
    </section>
  );
}
