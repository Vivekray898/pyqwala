export const config = { runtime: "edge" };

export default function handler(): Response {
  return new Response(JSON.stringify({ ok: true, fn: "health-edge" }), {
    headers: { "content-type": "application/json" },
  });
}
