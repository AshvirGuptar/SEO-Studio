// Stand-in for the Claude API used only while recording the demo video: it streams pre-written,
// fact-safe answers for the sample page, so the recording costs nothing and is reproducible.
// The app sends it the same requests it sends Claude (ANTHROPIC_BASE_URL points here).
import http from "node:http";

const port = Number(process.argv[2] ?? 4012);
const tag = (p, t) => (p.match(new RegExp(`<${t}>\\n([\\s\\S]*?)\\n</${t}>`)) || [, ""])[1];

const ANSWER_FIRST = `# Trail Runner 2

The Trail Runner 2 is Northpeak's lightest trail shoe: 270 grams, a 6 mm drop and a Vibram outsole with 5 mm lugs that grips wet rock and loose gravel.

## What is the Trail Runner 2 built for?

It is built for long days on rocky paths. At 270 grams with a 6 mm drop it feels quick on climbs without giving up cushioning on the way down, and the mesh upper drains fast after creek crossings.

## What are its main features?

- Vibram outsole with 5 mm lugs
- Breathable, quick-draining mesh upper
- Rock plate under the forefoot

## How does the Trail Runner 2 fit?

It runs true to size. Choose half a size up if you wear thick socks or have wide feet.

## How much does it cost?

The Trail Runner 2 costs $129.`;

function answer(prompt) {
  if (tag(prompt, "original_page")) return { markdown: ANSWER_FIRST, summary: "Added a direct answer up top and turned sections into the questions shoppers ask." };
  if (prompt.startsWith("Write ")) {
    return { variants: [
      { title: "Trail Runner 2: Lightweight Trail Running Shoe | Northpeak", meta: "The Trail Runner 2 weighs 270 grams with a 6 mm drop and a Vibram outsole that grips wet rock. Built for long days on rocky trails.", angle: "benefit-led" },
      { title: "Trail Runner 2 Trail Shoe: 270 g, 6 mm Drop | Northpeak", meta: "Vibram outsole with 5 mm lugs, a rock plate and a quick-draining mesh upper. See sizing and specs for the Trail Runner 2.", angle: "spec-led" },
      { title: "Light Trail Running Shoes for Rocky Paths | Northpeak", meta: "Long days on rocky paths? The Trail Runner 2 stays quick on climbs and drains fast after creek crossings. Runs true to size.", angle: "use-case-led" },
      { title: "Trail Runner 2 with Free Shipping | Northpeak", meta: "Order the Trail Runner 2 today with free shipping and free returns. Our lightest trail shoe, ready for any trail.", angle: "deal-led" },
    ] };
  }
  return { description: tag(prompt, "original_description"), summary: "No changes." };
}

http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const j = JSON.parse(raw || "{}");
    const prompt = typeof j.messages?.[0]?.content === "string" ? j.messages[0].content : "";
    const text = JSON.stringify(answer(prompt));
    const usage = { input_tokens: 2400, output_tokens: 600, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
    const msg = { id: "msg_demo", type: "message", role: "assistant", model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { ...usage, output_tokens: 1 } };
    if (!j.stream) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ...msg, content: [{ type: "text", text }], stop_reason: "end_turn", usage }));
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    send("message_start", { type: "message_start", message: msg });
    send("content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
    send("content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } });
    send("content_block_stop", { type: "content_block_stop", index: 0 });
    send("message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 600 } });
    send("message_stop", { type: "message_stop" });
    res.end();
  });
}).listen(port, () => console.log(`fake Claude on ${port}`));
