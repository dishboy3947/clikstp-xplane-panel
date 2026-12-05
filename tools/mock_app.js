// A pretend CLIKSTP app for testing the panel without it (node tools/mock_app.js): a status with tools, and it
// records the encoder clicks and tool-order saves (GET /test/calls). Listens on 8791: put port=8791 in panel.ini.
const http = require("http");
let order = ["com1", "com2", "nav1", "nav2", "xpdr", "alt", "fd-hdg", "secret"];
const label = { com1: "COM 1", com2: "COM 2", nav1: "NAV 1", nav2: "NAV 2", xpdr: "XPDR", alt: "Altimeter", "fd-hdg": "HDG", secret: "Hidden one" };
const hidden = new Set(["secret"]), offered = new Set(["com1", "com2", "nav1", "nav2", "xpdr", "alt"]);
let etag = 1, calls = [];
http.createServer((q, s) => {
  let b = ""; q.on("data", d => b += d); q.on("end", () => {
    const json = (o, code = 200, h = {}) => { s.writeHead(code, { "Content-Type": "application/json", ...h }); s.end(JSON.stringify(o)); };
    const u = q.url;
    if (u === "/api/status") return json({ app: { running: true }, sim: { name: "X-Plane 12.4.4", connected: true, aircraft: "Aircraft/C172.acf" },
      pad: { connected: true }, tool: { id: "com1", screen: "COM 1", readout: "121.500 / 118.000" },
      tools: order.map(id => ({ id, label: label[id], available: offered.has(id) && !hidden.has(id) })), units: [] });
    if (u === "/api/input" && q.method === "POST") { calls.push({ t: Date.now(), input: JSON.parse(b) }); return json({ ok: true }); }
    if (u === "/api/tools/layout" && q.method === "GET") return json({ etag: `"${etag}"`, order, tools: order.map(id => ({ id, label: label[id], hidden: hidden.has(id) })) });
    if (u === "/api/tools/layout" && q.method === "PUT") {
      const body = JSON.parse(b);
      calls.push({ t: Date.now(), put: body, ifMatch: q.headers["if-match"] });
      if (q.headers["if-match"] !== `"${etag}"`) return json({ error: "changed" }, 412);
      order = body.order; etag++; return json({ saved: true, etag: `"${etag}"` });
    }
    if (u === "/test/calls") { const c = calls; calls = []; return json({ calls: c, order }); }
    if (/\/select$/.test(u)) { calls.push({ select: u }); return json({ ok: true }); }
    json({ error: "nope " + u }, 404);
  });
}).listen(8791, () => console.log("mock app on 8791"));
