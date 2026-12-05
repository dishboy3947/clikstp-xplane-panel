// The plugin's smoke test loading the built lin.xpl in the pretend X-Plane (tools/fake_xplane.cpp).
// Running against the pretend app (tools/mock_app.js) and then checks what the app was sent:
//   - the panel's Left + and Right - buttons sent the encoder clicks
//   - the first tool's down arrow saved a new tool order, with If-Match
// and that the panel drew. Exits 1 on any failure. Used by .github/workflows/test.yml.
//
//   node tools/smoke_test.js <build-dir>      (the folder with CLIKSTP/64/lin.xpl and fake_xplane; default: build)
//
// Click positions are window-local boxels at the pretend X-Plane's 1.5x UI scale (screenshot pixels / 1.5): move
// them if the panel's layout changes (the screenshots it writes show where things are).
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const build = path.resolve(process.argv[2] || "build");
const plugin = path.join(build, "CLIKSTP", "64", "lin.xpl");
const fake =
  ["clikstp_fake_xplane", "fake_xplane"]
    .map((n) => path.join(build, n))
    .find((f) => fs.existsSync(f)) || path.join(build, "clikstp_fake_xplane");
for (const f of [plugin, fake])
  if (!fs.existsSync(f)) {
    console.error(
      `missing ${f}: build the plugin and clikstp_fake_xplane first`,
    );
    process.exit(1);
  }

// The pretend app, on 8791; the plugin finds it through panel.ini next to it.
require("./mock_app.js");
fs.writeFileSync(path.join(build, "CLIKSTP", "panel.ini"), "port=8791\n");

// A fresh folder each run: the panel remembers whether it was open, and menu:0 toggles it.
const out = fs.mkdtempSync(path.join(os.tmpdir(), "clikstp-smoke-"));
const LEFT_PLUS = "147,143",
  RIGHT_MINUS = "192,143",
  FIRST_TOOL_DOWN = "301,238";
const script = [
  "menu:0",
  "frames:20",
  "sleep:500",
  "frames:3",
  "shot:open",
  `click:${LEFT_PLUS}`,
  "frames:5",
  "sleep:300",
  `click:${RIGHT_MINUS}`,
  "frames:5",
  "sleep:300",
  `click:${FIRST_TOOL_DOWN}`,
  "frames:5",
  "sleep:800",
  "shot:after",
];

(async () => {
  // Run the pretend X-Plane without blocking the mock app's event loop.
  const run = await new Promise((resolve) => {
    const child = require("child_process").spawn(
      fake,
      [plugin, out, ...script],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let log = "";
    child.stdout.on("data", (d) => (log += d));
    child.stderr.on("data", (d) => (log += d));
    child.on("close", (code) => resolve({ code, log }));
  });
  const { calls, order } = await (
    await fetch("http://127.0.0.1:8791/test/calls")
  ).json();

  let failures = 0;
  const check = (ok, what) => {
    console.log(`${ok ? "  ok  " : "  FAIL"}  ${what}`);
    if (!ok) failures++;
  };
  const inputs = calls.filter((c) => c.input).map((c) => c.input);
  const puts = calls.filter((c) => c.put);

  check(
    run.code === 0,
    `the pretend X-Plane ran the plugin (exit ${run.code})`,
  );
  check(
    fs.existsSync(path.join(out, "open.png")) &&
      fs.existsSync(path.join(out, "after.png")),
    "the panel drew (screenshots written)",
  );
  check(
    inputs.some((i) => i.control === "left" && i.action === "cw"),
    "Left + sent a left clockwise click",
  );
  check(
    inputs.some((i) => i.control === "right" && i.action === "ccw"),
    "Right - sent a right counter-clockwise click",
  );
  check(
    puts.length === 1 && puts[0].ifMatch === '"1"',
    "the down arrow saved the order once, with If-Match",
  );
  check(order[0] === "com2" && order[1] === "com1", "COM 1 moved below COM 2");

  if (failures) {
    console.log(
      "\n--- pretend X-Plane log ---\n" + run.log + `\nScreenshots: ${out}`,
    );
  }
  console.log(failures ? `${failures} check(s) FAILED` : "All checks passed.");
  process.exit(failures ? 1 : 0);
})();
