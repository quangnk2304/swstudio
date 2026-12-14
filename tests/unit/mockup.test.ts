import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyMacros,
  checkExpectations,
  unknownExpectedClasses,
  buildGallery,
  buildScreenPrompt,
  extractFrame,
  framesOf,
  kitClasses,
  parseKitManifest,
  parseScreensSpec,
  readLayoutReport,
  tokensToCss,
  unknownClasses,
  type KitManifest,
  type ScreensSpec,
} from "../../src/core/mockup/index.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const IOS = path.join(REPO_WORKFLOWS, "software/2.0.0/design-kits/ios");
const kit = (): KitManifest => {
  const parsed = parseKitManifest(JSON.parse(readFileSync(path.join(IOS, "kit.json"), "utf8")));
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.value;
};

const SPEC = {
  schema_version: 1,
  kit: "ios",
  product: "Students reserve a café table near campus.",
  screens: [
    { id: "explore", name: "Explore", brief: "Nearby cafés.", states: ["default", { id: "empty", brief: "No café has a table." }] },
    { id: "held", name: "Held", brief: "Countdown.", states: ["holding"] },
  ],
  flows: [{ from: "explore", to: "held", action: "Hold a table" }],
};

const spec = (): ScreensSpec => {
  const parsed = parseScreensSpec(SPEC);
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.value;
};

describe("screens.yaml", () => {
  it("expands screens into frames, the first state of each screen primary", () => {
    expect(framesOf(spec()).map((f) => [f.id, f.primary])).toEqual([
      ["explore-default", true],
      ["explore-empty", false],
      ["held-holding", true],
    ]);
    expect(framesOf(spec())[1]!.brief).toContain("No café has a table.");
  });

  it.each([
    ["a duplicate screen", { ...SPEC, screens: [SPEC.screens[0], SPEC.screens[0]] }, "listed twice"],
    ["a duplicate state", { ...SPEC, screens: [{ ...SPEC.screens[0], states: ["default", "default"] }] }, "twice"],
    ["a flow to an unknown screen", { ...SPEC, flows: [{ from: "explore", to: "nowhere", action: "x" }] }, "unknown screen"],
    ["a bad id", { ...SPEC, screens: [{ ...SPEC.screens[0], id: "Explore" }] }, "kebab-case"],
  ])("rejects %s", (_label, value, reason) => {
    const parsed = parseScreensSpec(value);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.reason).toContain(reason);
  });
});

describe("expectations (D-108)", () => {
  const withExpects = () => {
    const parsed = parseScreensSpec({
      ...SPEC,
      screens: [
        { id: "explore", name: "Explore", brief: "b", expects: { contains: ["tabbar"], text: ["Khám phá"] }, states: ["default", { id: "night", expects: { dark: true, contains: ["chip"] } }] },
      ],
      flows: [],
    });
    if (!parsed.ok) throw new Error(parsed.reason);
    return parsed.value;
  };

  it("merge the screen's and the state's expectations", () => {
    const [day, night] = framesOf(withExpects());
    expect(day!.expects).toEqual({ contains: ["tabbar"], text: ["Khám phá"] });
    expect(night!.expects).toEqual({ dark: true, contains: ["tabbar", "chip"], text: ["Khám phá"] });
  });

  it("report what a drawn frame misses, and nothing when it has it all", () => {
    const night = framesOf(withExpects())[1]!;
    expect(checkExpectations('<div class="phone"><div class="content">Explore</div></div>', night, kit())).toEqual([
      'must be in dark mode: the root element needs class "dark"',
      'must contain the kit component "tabbar" (see the kit guide)',
      'must contain the kit component "chip" (see the kit guide)',
      'must show the text "Khám phá"',
    ]);
    expect(checkExpectations('<div class="phone dark"><span class="chip">x</span><nav class="tabbar"><div class="tab">Khám   phá</div></nav></div>', night, kit())).toEqual([]);
  });

  it("tell the model what the frame must have, and flag classes the kit lacks", () => {
    const night = framesOf(withExpects())[1]!;
    expect(buildScreenPrompt({ guide: "", spec: withExpects(), frame: night, language: "Vietnamese" }).user).toContain('This frame must have: dark mode (dark class on the root element); the kit component "tabbar"');
    expect(unknownExpectedClasses(withExpects(), new Set(["tabbar"]))).toEqual(["chip"]);
  });
});

describe("kit", () => {
  it("the workflow's iOS kit is valid and its guide only names classes the stylesheet defines", () => {
    const k = kit();
    const known = kitClasses(readFileSync(path.join(IOS, k.stylesheet), "utf8"));
    const guide = readFileSync(path.join(IOS, k.guide), "utf8");
    expect(unknownClasses(guide.replace(/class="([^"]*)"/g, ' class="$1"'), known)).toEqual([]);
    expect(k.frame).toMatchObject({ class: "phone", width: 413, height: 872 });
  });

  it("maps DTCG tokens to the kit's variables, first match wins, unsafe values skipped", () => {
    const { css, used } = tokensToCss(kit(), {
      color: {
        primary: { $type: "color", $value: "#123456" },
        brand: { $type: "color", $value: "#ffffff" },
        surface: { $type: "color", $value: "{color.primary}" },
        danger: { $type: "color", $value: "red;}body{display:none" },
        dark: { background: { $type: "color", $value: "#000000" } },
      },
      font: { family: { body: { $type: "fontFamily", $value: ["Be Vietnam Pro", "sans-serif"] } } },
      radius: { card: { $type: "dimension", $value: { value: 20, unit: "px" } }, md: { $type: "dimension", $value: 10 } },
    });
    expect(css).toContain("--tint:#123456");
    expect(css).toContain("--surface:#123456");
    expect(css).toContain('--font:"Be Vietnam Pro", sans-serif');
    expect(css).toContain("--r-card:20px");
    expect(css).toContain("--r-button:10px");
    expect(css).toContain(".dark{--bg:#000000}");
    expect(css).not.toContain("display:none");
    expect(used["--tint"]).toBe("color.primary");
  });

  it("fills macros", () => {
    expect(applyMacros('<div class="phone"><div class="statusbar"></div></div>', kit())).toContain("9:41");
  });
});

describe("model replies", () => {
  it("keeps only the frame and strips scripts, styles, handlers and remote URLs", () => {
    const reply = 'Sure!\n```html\n<div class="phone dark"><script>alert(1)</script><style>p{}</style><button onclick="x()" class="btn">Go</button><a href="javascript:evil()">x</a><div class="media" style="background:url(https://x.test/a.png)"></div></div>\n```';
    const html = extractFrame(reply, "phone")!;
    expect(html.startsWith('<div class="phone dark">')).toBe(true);
    expect(html).not.toMatch(/script|<style|onclick|javascript:|x\.test/);
    expect(html).toContain('<button class="btn">Go</button>');
    expect(extractFrame("no frame here", "phone")).toBeNull();
  });

  it("lists classes the kit does not define", () => {
    expect(unknownClasses('<div class="phone fancy"><span class="btn glow"></span></div>', new Set(["phone", "btn"]))).toEqual(["fancy", "glow"]);
  });
});

describe("prompts", () => {
  it("gives the model the kit guide, the product, the frame brief and the layout to keep", () => {
    const frames = framesOf(spec());
    const p = buildScreenPrompt({ guide: "KIT GUIDE", spec: spec(), frame: frames[1]!, language: "Vietnamese", reference: { id: "explore-default", html: "<div class=\"phone\">REF</div>" } });
    expect(p.system).toContain("KIT GUIDE");
    expect(p.system).toContain("Students reserve");
    expect(p.system).toContain("Vietnamese");
    expect(p.user).toContain("explore-empty");
    expect(p.user).toContain("REF");
  });

  it("asks a revision with the current frame, the note and the measured issues", () => {
    const p = buildScreenPrompt({ guide: "", spec: spec(), frame: framesOf(spec())[0]!, language: "English", revise: { html: "CURRENT", note: "bigger title", issues: ['"Cancel" sits under .home-indicator'] } });
    expect(p.user).toContain("CURRENT");
    expect(p.user).toContain("bigger title");
    expect(p.user).toContain("home-indicator");
  });
});

describe("gallery", () => {
  it("is one self-contained page with every frame, placeholders for missing ones and the flows", () => {
    const frames = framesOf(spec());
    const html = buildGallery({
      title: "Cafe",
      subtitle: "s",
      kit: kit(),
      kitCss: ".phone{}",
      tokenCss: ":root{--tint:#123456}",
      themeCss: "",
      sprite: "<svg></svg>",
      frames: frames.map((frame, i) => ({ frame, html: i === 0 ? '<div class="phone"><div class="statusbar"></div></div>' : null })),
      flows: spec().flows,
      screenNames: { explore: "Explore", held: "Held" },
    });
    expect(html).toContain('data-frame="explore-default"');
    expect(html).toContain("9:41");
    expect(html).toContain("held-holding: not drawn yet");
    expect(html).toContain("Hold a table");
    expect(html).not.toMatch(/<link|https?:\/\//);
  });

  it("reads the layout report back from a dumped DOM", () => {
    const issues = [{ frame: "a-b", kind: "under-bar", detail: '"Huỷ" sits under .home-indicator' }];
    const attr = JSON.stringify(issues).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    expect(readLayoutReport(`<body data-layout-report="${attr}">`)).toEqual(issues);
    expect(readLayoutReport("<body>")).toBeNull();
  });
});
