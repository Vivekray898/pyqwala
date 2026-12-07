// SVG data-URI avatar — same construction as the source site's
// letter avatars: solid field, white initial, 1024 viewBox.

type Props = {
  name: string;
  color?: string;
  size?: number;
  title?: string;
  /** Real avatar URL (e.g. from profiles.avatar_url); falls back to the letter avatar. */
  src?: string | null;
};

export default function Avatar({ name, color = "#4f46e5", size = 40, title, src }: Props) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" style="background:${color}">` +
    `<g><text text-anchor="middle" dy=".35em" x="512" y="512" fill="#ffffff" font-size="700" ` +
    `font-family="-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif">${initial}</text></g></svg>`;

  return (
    <img
      className="cAvatar"
      src={src || `data:image/svg+xml,${encodeURIComponent(svg)}`}
      alt={name}
      title={title ?? name}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      loading="lazy"
    />
  );
}
