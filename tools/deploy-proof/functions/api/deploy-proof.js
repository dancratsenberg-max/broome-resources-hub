export async function onRequest(context) {
  return Response.json({ ok: true, route: "github-actions", commit: context.env.CF_PAGES_COMMIT_SHA || "unknown", at: new Date().toISOString() });
}
