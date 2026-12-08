import { describe, expect, it } from "vitest";
import { htmlToDraft } from "./html-to-draft";
import { parseDraft } from "./geo-optimize";

const HTML = `<!doctype html><html><head>
<title>Aurora 12GB Graphics Card | Example PC</title>
<meta name="description" content="Smooth 1440p gaming.">
<meta property="og:site_name" content="Example PC"><meta property="og:image" content="https://example-pc.com/a.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Aurora 12GB","sku":"AUR-12","brand":{"@type":"Brand","name":"Example PC"},"offers":{"@type":"Offer","price":"549","priceCurrency":"USD"}}</script>
</head><body>
<header><nav><a href="/">Home</a><a href="/gpus">GPUs</a></nav></header>
<div class="cookie-banner"><p>We use cookies.</p></div>
<main>
  <h1>Aurora 12GB Graphics Card</h1>
  <p>A quiet card for 1440p gaming.</p>
  <h2>What can it run?</h2><p>Most games at high settings.</p>
  <ul><li>12 GB GDDR6X</li><li>2,610 MHz boost</li><li>PCIe 4.0 x16</li></ul>
  <table><tr><th>Spec</th><th>Value</th></tr><tr><td>Length</td><td>285 mm</td></tr></table>
  <form><input name="q"><button>Add to cart</button></form>
</main>
<footer><p>© Example PC</p></footer><script>track()</script>
</body></html>`;

describe("htmlToDraft", () => {
  const d = htmlToDraft(HTML, "https://example-pc.com/aurora");

  it("keeps the main content as a parseable draft and drops navigation, banners, forms and footers", () => {
    expect(d.draft).toContain("# Aurora 12GB Graphics Card");
    expect(d.draft).toContain("## What can it run?");
    expect(d.draft).toContain("- 2,610 MHz boost");
    expect(d.draft).toContain("| Length | 285 mm |");
    for (const gone of ["GPUs", "cookies", "Add to cart", "© Example PC", "track()"]) expect(d.draft).not.toContain(gone);
    const parsed = parseDraft(d.draft);
    expect(parsed.blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "heading", "paragraph", "list", "table"]);
  });

  it("extracts the facts the schema builder needs", () => {
    expect(d).toMatchObject({
      keyword: "Aurora 12GB Graphics Card", title: "Aurora 12GB Graphics Card | Example PC", description: "Smooth 1440p gaming.",
      siteName: "Example PC", image: "https://example-pc.com/a.jpg", url: "https://example-pc.com/aurora",
      product: { name: "Aurora 12GB", brand: "Example PC", sku: "AUR-12", price: "549", currency: "USD" },
    });
    expect(d.words).toBeGreaterThan(20);
  });

  it("falls back to the body and the title when there's no main or h1", () => {
    const x = htmlToDraft("<html><head><title>Coffee guide - Bean Co</title></head><body><p>Grind fresh.</p></body></html>");
    expect(x.draft).toBe("Grind fresh.");
    expect(x.keyword).toBe("Coffee guide");
    expect(x.product).toBeNull();
  });

  it("keeps the content when a wrapper's class or the <html> tag looks like noise", () => {
    const body = "<main><h1>Trail shoe</h1><p>" + "Light, grippy and built for long rocky days on the trail. ".repeat(6) + "</p></main>";
    expect(htmlToDraft(`<html><body><div class="layout has-sidebar">${body}</div></body></html>`).words).toBeGreaterThan(40);
    expect(htmlToDraft(`<html class="menu-closed"><body>${body}</body></html>`).words).toBeGreaterThan(40);
    // Real noise next to the content is still dropped.
    const x = htmlToDraft(`<html><body><div class="layout">${body}<aside class="sidebar"><p>Related posts</p></aside></div></body></html>`);
    expect(x.draft).not.toContain("Related posts");
  });

  it("caps very long drafts even without paragraph breaks", () => {
    const items = Array.from({ length: 3000 }, (_, i) => `<li>Spec line number ${i} with some words</li>`).join("");
    const x = htmlToDraft(`<html><body><main><ul>${items}</ul></main></body></html>`);
    expect(x.draft.length).toBeLessThanOrEqual(30000);
    expect(x.draft.length).toBeGreaterThan(20000);
  });
});
