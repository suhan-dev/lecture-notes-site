// node engine/test/models.mjs <port>    A stand-in for the two providers: streams a short answer and keeps what it was asked (GET /asked).
// A question with SAY-REFUSED, SAY-CUT or SAY-BROKEN in it is refused, cut short, or breaks off.
import http from "node:http";
const asked = [];
http.createServer((q, r) => {
  let body = "";
  q.on("data", (c) => (body += c)).on("end", () => {
    if (q.url === "/asked") return r.end(JSON.stringify(asked.splice(0)));
    const key = q.headers["x-api-key"] || (q.headers.authorization || "").replace("Bearer ", ""), b = JSON.parse(body || "{}");
    asked.push({ url: q.url, key, beta: q.headers["anthropic-beta"] || "", body: b });
    const claude = q.url.startsWith("/v1/messages");
    if (/bad/.test(key)) { r.writeHead(401, { "Content-Type": "application/json" }); return r.end(JSON.stringify(claude ? { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } : { error: { code: "invalid_api_key", message: "Incorrect API key" } })); }
    r.writeHead(200, { "Content-Type": "text/event-stream" });
    const say = (o) => r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
    const words = "바닥 상태에서는 $\\ev{x^2}$이 가장 작습니다. 1.2절의 정리 1.2와 식 (1.1)을 보세요.\n\n$$E_0=\\tfrac12\\hbar\\omega$$\n\n- 하나\n- **둘** <img src=x onerror=alert(1)> [밖](https://evil.example)\n".match(/[\s\S]{1,9}/g);
    if (claude) say({ type: "message_start", message: { id: "m", type: "message", role: "assistant", content: [], model: b.model, usage: { input_tokens: 9, output_tokens: 1 } } }), say({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
    const how = /SAY-(REFUSED|CUT|BROKEN)/.exec(body)?.[1];
    let i = 0;
    const t = setInterval(() => {
      if (i < words.length) return say(claude ? { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: words[i++] } } : { type: "response.output_text.delta", delta: words[i++] });
      clearInterval(t);
      if (how === "BROKEN") return r.end();
      if (claude) say({ type: "content_block_stop", index: 0 }), say({ type: "message_delta", delta: { stop_reason: { REFUSED: "refusal", CUT: "max_tokens" }[how] || "end_turn" }, usage: { output_tokens: 40 } }), say({ type: "message_stop" }); else say({ type: how === "CUT" ? "response.incomplete" : "response.completed", response: { usage: { input_tokens: 9, output_tokens: 40 } } });
      r.end();
    }, 25);
  });
}).listen(+process.argv[2] || 8799);
