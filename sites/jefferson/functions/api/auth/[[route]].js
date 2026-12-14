import { handleAuth } from "../../lib/community-auth.js";
export async function onRequest(context) {
  return handleAuth(context.request, context.env);
}
