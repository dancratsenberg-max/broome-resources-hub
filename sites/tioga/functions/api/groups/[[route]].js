import { handleCommunity } from "../../lib/community-full.js";
export async function onRequest(context) { return handleCommunity(context.request, context.env); }
