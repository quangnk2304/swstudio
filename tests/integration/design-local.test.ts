import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { parse } from "yaml";
import { afterEach, describe, expect, it } from "vitest";
import { studio } from "../helpers/studio.js";
import { tempDir, writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";
import { validArtifact } from "../helpers/fixtures.js";
import { loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";

const CLI = path.join(import.meta.dirname, "../../dist/cli/index.js");

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const SCREENS = `schema_version: 1
kit: ios
product: Students reserve a café table near campus.
screens:
  - id: explore
    name: Khám phá
    brief: Nearby cafés.
    states: [default, empty]
  - id: held
    name: Đã giữ bàn
    brief: Countdown.
    expects: { text: [Đã giữ bàn] }
    states: [holding]
flows:
  - { from: explore, to: held, action: Giữ bàn }
`;

/** A frame the fake model draws; "bad" frames put a button under the home indicator. */
const frameFor = (user: string) => {
  const id = /Frame "([^"]+)"/.exec(user)?.[1] ?? "?";
  const revised = user.includes("Revise the current frame") ? " REVISED" : "";
  const dark = user.includes("must be in dark mode") ? " dark" : "";
  const bad = id === "held-holding" && !revised ? '<button class="btn btn-destructive" style="position:absolute;bottom:6px;left:120px;width:160px">Huỷ giữ bàn</button>' : "";
  const title = id.startsWith("held-") && revised ? "Đã giữ bàn" : id;
  return `Here it is:\n<div class="phone${dark}"><div class="statusbar"></div><div class="content"><div class="headline">${title}${revised}</div></div>${bad}<div class="home-indicator"></div></div>`;
};

function reply(user: string) {
  return JSON.stringify({ choices: [{ message: { content: frameFor(user) } }], timings: { predicted_n: 42 } });
}

/** A llama-server stand-in: answers /health and chat, logs each request next to the model file. */
function fakeServerBinary(dir: string): { server: string; model: string; log: string } {
  const model = writeFile(dir, "model.gguf", "not a real model");
  const log = `${model}.log`;
  const server = writeFile(
    dir,
    "llama-server",
    `#!/usr/bin/env node
const http = require("node:http"); const fs = require("node:fs");
const args = process.argv.slice(2); const port = +args[args.indexOf("--port") + 1]; const model = args[args.indexOf("-m") + 1];
const frameFor = ${frameFor.toString()};
http.createServer((req, res) => {
  if (req.url === "/health") return res.end("{}");
  let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
    const user = JSON.parse(body).messages[1].content; fs.appendFileSync(model + ".log", JSON.stringify({ user }) + "\\n");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ choices: [{ message: { content: frameFor(user) } }], timings: { predicted_n: 42 } }));
  });
}).listen(port, "127.0.0.1");
`,
  );
  chmodSync(server, 0o755);
  return { server, model, log };
}

let servers: Server[] = [];
afterEach(() => {
  for (const s of servers) s.close();
  servers = [];
});

async function urlServer(requests: string[]): Promise<string> {
  const srv = createServer((req, res) => {
    if (req.url === "/health") return res.end("{}");
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const user = (JSON.parse(body) as { messages: { content: string }[] }).messages[1]!.content;
      requests.push(user);
      res.setHeader("Content-Type", "application/json");
      res.end(reply(user));
    });
  });
  servers.push(srv);
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
  return `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
}

async function project(provider = "local-model") {
  const s = studio([REPO_WORKFLOWS]);
  expect((await s.run(["new", "-w", "software@2.0.0", "-n", "Cafe Spot", "-i", "idea=Find quiet cafes"])).stderr).toBe("");
  const root = s.project("cafe-spot");
  const run = (argv: string[]) => s.run(argv, { cwd: root });
  expect((await run(["config", "set", "design-provider", provider, "--project"])).code).toBe(0);
  writeFile(root, "docs/spec/design/screens.yaml", SCREENS);
  writeFile(root, "docs/spec/design/tokens.json", JSON.stringify({ color: { primary: { $type: "color", $value: "#6B4F3A" } } }));
  return { s, root, run };
}

describe("design provider local-model", () => {
  it("draws every frame through a running server, keeps the layout of each screen's first state, and writes the design files", async () => {
    const { root, run } = await project();
    const requests: string[] = [];
    expect((await run(["config", "set", "local-model.url", await urlServer(requests)])).code).toBe(0);
    expect((await run(["config", "set", "local-model.browser", "/nonexistent/browser"])).code).toBe(0);

    const r = await run(["design", "generate"]);
    expect(r.stderr).toBe("");
    expect(r.stdout).toContain("[3/3]");
    expect(r.stdout).toContain("3/3 frames drawn");
    expect(r.stdout).toContain("No images or layout check");
    // The expectation of screens.yaml is checked without a browser (D-108).
    expect(r.stdout).toContain('held-holding: must show the text "Đã giữ bàn"');
    expect(requests[1]).toContain('This frame must have: the text "Đã giữ bàn"');
    // Primary states first; the empty state gets the default state's frame as the layout to keep.
    expect(requests.map((u) => /Frame "([^"]+)"/.exec(u)![1])).toEqual(["explore-default", "held-holding", "explore-empty"]);
    expect(requests[2]).toContain("Keep exactly the layout");
    expect(requests[2]).toContain("explore-default</div>");

    const design = path.join(root, "docs/spec/design");
    expect(readFileSync(path.join(design, "mockup/fragments/explore-empty.html"), "utf8")).toMatch(/^<div class="phone">/);
    const gallery = readFileSync(path.join(design, "mockup/gallery.html"), "utf8");
    expect(gallery).toContain("--tint:#6B4F3A");
    expect(gallery).toContain("Giữ bàn");
    const ref = parse(readFileSync(path.join(design, "design-reference.yaml"), "utf8"));
    expect(ref.provider).toEqual({ id: "local-model", integration: "api" });
    expect(ref.screens.map((s: { id: string; states: string[] }) => [s.id, s.states])).toEqual([["explore", ["default", "empty"]], ["held", ["holding"]]]);

    // Revise one frame with a note; the others stay as they are.
    const before = readFileSync(path.join(design, "mockup/fragments/explore-default.html"), "utf8");
    const rev = await run(["design", "revise", "held-holding", "make the countdown bigger"]);
    expect(rev.stderr).toBe("");
    expect(requests.at(-1)).toContain("make the countdown bigger");
    expect(readFileSync(path.join(design, "mockup/fragments/held-holding.html"), "utf8")).toContain("REVISED");
    expect(readFileSync(path.join(design, "mockup/fragments/explore-default.html"), "utf8")).toBe(before);

    // Assemble only: no model call.
    const count = requests.length;
    expect((await run(["design", "generate", "--assemble-only"])).code).toBe(0);
    expect(requests.length).toBe(count);
  });

  it("starts the configured server binary on demand and stops it afterwards", async () => {
    const { run } = await project();
    const bin = fakeServerBinary(tempDir("fake llama "));
    await run(["config", "set", "local-model.server", bin.server]);
    await run(["config", "set", "local-model.model", bin.model]);
    await run(["config", "set", "local-model.browser", "/nonexistent/browser"]);
    const r = await run(["design", "generate", "explore"]);
    expect(r.stderr).toBe("");
    expect(r.stdout).toContain("Starting the local model (model.gguf)");
    expect(r.stdout).toContain("Model stopped.");
    expect(r.stdout).toContain("2/3 frames drawn");
    expect(r.stdout).toContain("Not drawn yet: held-holding");
    expect(readFileSync(bin.log, "utf8").trim().split("\n")).toHaveLength(2);
  });

  it.skipIf(!existsSync(CHROME))("renders every frame to PNG and finds content under the home indicator", async () => {
    const { root, run } = await project();
    await run(["config", "set", "local-model.url", await urlServer([])]);
    const r = await run(["design", "generate"]);
    expect(r.stderr).toBe("");
    for (const f of ["explore-default", "explore-empty", "held-holding"]) {
      const png = readFileSync(path.join(root, `docs/spec/design/screens/${f}.png`));
      expect(png.subarray(1, 4).toString()).toBe("PNG");
    }
    expect(r.stdout).toContain('held-holding: "Huỷ giữ bàn" sits under .home-indicator');
    const report = JSON.parse(readFileSync(path.join(root, "docs/spec/design/mockup/layout-report.json"), "utf8"));
    expect(report.issues.map((i: { frame: string; kind: string }) => `${i.frame}:${i.kind}`)).toEqual(["held-holding:brief", "held-holding:under-bar"]);
    // --fix-issues sends the measured problem to the model; the redrawn frame is clean.
    const fix = await run(["design", "revise", "held-holding", "--fix-issues"]);
    expect(fix.stdout).toContain("Layout check: no problems found.");
  }, 60_000);

  it("draws a change's new and changed screens into its delta, starting from the product's frames (D-109)", async () => {
    const s = studio([REPO_WORKFLOWS]);
    expect((await s.run(["new", "-n", "Cafe Spot", "-i", "idea=Quiet cafes"])).code).toBe(0);
    const root = s.project("cafe-spot");
    const run = (argv: string[]) => s.run(argv, { cwd: root });
    const product = resolveWorkflow(loadRegistry([REPO_WORKFLOWS]), { id: "software", version: "2.0.0" });
    for (const stage of product.stages) {
      for (const output of stage.outputs) writeFile(root, output, validArtifact(stage.id));
      expect((await run(["next"])).code).toBe(0);
      if (stage.gate) expect((await run(["approve"])).code).toBe(0);
    }
    expect((await run(["config", "set", "design-provider", "local-model", "--project"])).code).toBe(0);
    const requests: string[] = [];
    await run(["config", "set", "local-model.url", await urlServer(requests)]);
    await run(["config", "set", "local-model.browser", "/nonexistent/browser"]);
    // The released product's design is locked by its gate.
    writeFile(root, "docs/spec/design/screens.yaml", SCREENS);
    writeFile(root, "docs/spec/design/tokens.json", JSON.stringify({ color: { primary: { $type: "color", $value: "#112233" } } }));
    expect((await run(["design", "generate"])).stderr).toContain('approved at gate "design"');

    const productFrame = '<div class="phone"><div class="content">PRODUCT HELD FRAME</div></div>';
    writeFile(root, "docs/spec/design/mockup/fragments/held-holding.html", productFrame);
    const git = (...args: string[]) => execFileSync("git", args, { cwd: root, env: s.env as NodeJS.ProcessEnv });
    git("add", "-A");
    git("commit", "-qm", "design files");
    const opened = await run(["change", "new", "Dark mode"]);
    expect(opened.code, opened.stderr).toBe(0);
    // The change branch starts from the release tag, before this test set the provider and wrote real design files.
    expect((await run(["config", "set", "design-provider", "local-model", "--project"])).code).toBe(0);
    writeFile(root, "docs/spec/design/mockup/fragments/held-holding.html", productFrame);
    writeFile(root, "docs/spec/design/tokens.json", JSON.stringify({ color: { primary: { $type: "color", $value: "#112233" } } }));
    const delta = path.join(root, "docs/changes/ch-001/spec-delta/design");
    expect((await run(["design", "generate"])).stderr).toContain("docs/changes/ch-001/spec-delta/design/screens.yaml does not exist");
    writeFile(delta, "screens.yaml", SCREENS.replace(/  - id: explore[\s\S]*?(?=  - id: held)/, "").replace(/flows:[\s\S]*$/, ""));

    const r = await run(["design", "generate"]);
    expect(r.stderr).toBe("");
    expect(r.stdout).toContain("1/1 frames drawn");
    expect(requests[0]).toContain("already exists in the product");
    expect(requests[0]).toContain("PRODUCT HELD FRAME");
    expect(existsSync(path.join(delta, "mockup/fragments/held-holding.html"))).toBe(true);
    const gallery = readFileSync(path.join(delta, "mockup/gallery.html"), "utf8");
    expect(gallery).toContain("change: Dark mode");
    expect(gallery).toContain("--tint:#112233"); // the product's tokens, as the change has none
    expect(parse(readFileSync(path.join(delta, "design-reference.yaml"), "utf8")).provider_metadata.delta_of).toBe("docs/spec/design");
    expect(readFileSync(path.join(root, "docs/spec/design/mockup/fragments/held-holding.html"), "utf8")).toBe(productFrame);
  });

  it("explains what is missing or wrong", async () => {
    const stitch = await project("stitch");
    expect((await stitch.run(["prompt", "design"])).stdout).toContain("its adapter skill is `swstudio-design-stitch`");
    const other = await project("manual");
    expect((await other.run(["design", "generate"])).stderr).toContain('design provider is "manual", not "local-model"');

    const { root, run } = await project();
    expect((await run(["prompt", "design"])).stdout).toContain("its adapter skill is `swstudio-design-local`");
    const noModel = await run(["design", "generate"]);
    expect(noModel.stderr).toContain("local-model.server, local-model.model missing");

    await run(["config", "set", "local-model.server", "/Volumes/NotPlugged/llama-server"]);
    await run(["config", "set", "local-model.model", "/Volumes/NotPlugged/model.gguf"]);
    expect((await run(["design", "generate"])).stderr).toContain("may be on a drive that is not connected");

    await run(["config", "set", "local-model.url", "http://127.0.0.1:9"]);
    expect((await run(["design", "generate"])).stderr).toContain("No model server answers");

    expect((await run(["config", "set", "local-model.url", "not a url"])).stderr).toContain("is not valid");
    expect((await run(["config", "set", "local-model.colour", "x"])).stderr).toContain('Unknown setting "local-model.colour"');
    expect((await run(["config", "set", "local-model.url", "http://x", "--project"])).stderr).toContain("per machine");
    expect((await run(["design", "revise", "nowhere-default", "x"])).stderr).toContain('Unknown frame or screen "nowhere-default"');

    writeFileSync(path.join(root, "docs/spec/design/screens.yaml"), SCREENS.replace("expects: { text: [Đã giữ bàn] }", "expects: { contains: [glow-card] }"));
    expect((await run(["design", "generate"])).stderr).toContain("expects components the kit does not have: glow-card");

    writeFileSync(path.join(root, "docs/spec/design/screens.yaml"), "schema_version: 1\nkit: android-xl\nproduct: p\nscreens: [{ id: a, name: A, brief: b, states: [x] }]\n");
    expect((await run(["design", "generate"])).stderr).toContain('Kit "android-xl" does not exist');
  });
});
