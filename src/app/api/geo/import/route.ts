import { z } from "zod";
import { requireToolAccess } from "@/lib/auth/guard";
import { rateLimit } from "@/lib/net/rate-limit";
import { FetchPageError, fetchPage } from "@/lib/net/fetch-page";
import { htmlToDraft } from "@/lib/seo/html-to-draft";
import { analyzePage } from "@/lib/seo/analyze-page";

const Body = z.object({ url: z.string().min(1).max(2048) });

/**
 * GEO Optimization "Quick optimize": fetch a page (SSRF-safe) and return its main copy as a draft plus
 * facts for the schema builder and the live page's GEO score. Free; only the AI rewrite is Premium.
 */
export async function POST(request: Request) {
  const access = await requireToolAccess();
  if (access.error) return access.error;
  const limited = await rateLimit(request, "geoImport");
  if (limited) return limited;
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Paste a page URL." }, { status: 400 });
  try {
    const page = await fetchPage(parsed.data.url);
    if (page.status >= 400) return Response.json({ error: `That page returned HTTP ${page.status}.` }, { status: 422 });
    const draft = htmlToDraft(page.html, page.url);
    if (draft.words < 20) {
      return Response.json({ error: "Couldn't find much text on that page. If it's built with JavaScript, paste its copy into the box instead." }, { status: 422 });
    }
    const live = analyzePage(page.html, { url: page.url });
    return Response.json({ ...draft, liveGeoScore: live.geo?.summary.score ?? null, liveSeoScore: live.summary.score });
  } catch (e) {
    if (e instanceof FetchPageError) return Response.json({ error: e.message }, { status: e.status });
    console.error("[geo-import]", e);
    return Response.json({ error: "Something went wrong loading that page." }, { status: 500 });
  }
}
