// Dec 29 Sarge (Deeds filing: pages.dev -> canonical). Only the production pages.dev host is sent to the county
// domain with a 301, same path and query. Preview hosts (preview., deploy-proof., hash.) are left alone.
const PROD = 'broome-resources-hub.pages.dev';
export async function onRequest(ctx) {
  const u = new URL(ctx.request.url);
  if (u.hostname === PROD) {
    return Response.redirect('https://broome.resourcehubs.org' + u.pathname + u.search, 301);
  }
  return ctx.next();
}
