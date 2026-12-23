export default {
  async fetch(req) {
    const mode = new URL(req.url).pathname.slice(1);
    await req.json();
    if (mode === "slow") await new Promise((r) => setTimeout(r, 3500));
    return mode === "fail"
      ? new Response("Service unavailable", { status: 503 })
      : Response.json({ received: req.headers.get("X-Relay-Event") });
  },
};
