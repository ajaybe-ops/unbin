import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Markdown, { parse } from "@/components/Markdown";

describe("parse", () => {
  it("splits headings by level", () => {
    const blocks = parse("# One\n## Two\n### Three");
    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toMatchObject({ type: "h", level: 1, text: "One" });
    expect(blocks[2]).toMatchObject({ type: "h", level: 3, text: "Three" });
  });

  it("keeps list items grouped and ordered lists keep their start", () => {
    const [ul] = parse("- a\n- b");
    expect(ul).toMatchObject({ type: "ul", items: ["a", "b"] });

    const [ol] = parse("3. third\n4. fourth");
    expect(ol).toMatchObject({ type: "ol", start: 3, items: ["third", "fourth"] });
  });

  it("parses a table with a separator row", () => {
    const blocks = parse("| Step | Read |\n| --- | --- |\n| 1 | 20-30 ohm |");
    expect(blocks[0]).toMatchObject({ type: "table", head: ["Step", "Read"] });
    expect((blocks[0] as { rows: string[][] }).rows[0]).toEqual(["1", "20-30 ohm"]);
  });

  it("captures fenced code without its fences", () => {
    const blocks = parse("```\nnpm run dev\n```");
    expect(blocks[0]).toEqual({ type: "code", text: "npm run dev" });
  });

  it("keeps one field per line instead of running them together", () => {
    const blocks = parse("**Device:** Washer\n**Symptom:** Grinding");
    expect(blocks[0].type).toBe("p");
    expect((blocks[0] as { lines: string[] }).lines).toHaveLength(2);
  });

  it("detects blockquotes and rules", () => {
    const blocks = parse("> demo mode\n\n---");
    expect(blocks[0]).toMatchObject({ type: "quote", lines: ["demo mode"] });
    expect(blocks[1]).toEqual({ type: "hr" });
  });

  it("returns nothing for empty input", () => {
    expect(parse("")).toEqual([]);
  });
});

describe("<Markdown />", () => {
  it("renders the contract headings, bold and inline code", () => {
    const html = renderToStaticMarkup(
      <Markdown text={"## Current Assessment\n**Unplug** it, then read `20-30 ohm`."} />,
    );
    expect(html).toContain("<h2>Current Assessment</h2>");
    expect(html).toContain("<strong>Unplug</strong>");
    expect(html).toContain("<code>20-30 ohm</code>");
  });

  it("renders a line break for hard-wrapped fields", () => {
    const html = renderToStaticMarkup(<Markdown text={"Device: A\nSymptom: B"} />);
    expect(html).toContain("<br/>");
  });

  it("renders tables with a header row", () => {
    const html = renderToStaticMarkup(<Markdown text={"| A | B |\n| --- | --- |\n| Fuse | 2 |"} />);
    expect(html).toContain("<th>A</th>");
    expect(html).toContain("<td>Fuse</td>");
  });

  it("aligns numeric columns and their headings, leaving mixed prose alone", () => {
    const text = [
      "| Step | Reading | Result |",
      "| --- | --- | --- |",
      "| 1 | 20-30 ohm | 1 |",
      "| 2 | 4.7 kΩ | 2 flashes |",
      "| 3 | 230 V | OK |",
      "| 4 | 230 VAC | OK |",
      "| 5 | 12 VDC | OK |",
      "| 6 | 4.7 kΩ | OK |",
    ].join("\n");
    const html = renderToStaticMarkup(<Markdown text={text} />);
    expect(html).toContain('<th class="numeric">Step</th>');
    expect(html).toContain('<th class="numeric">Reading</th>');
    expect(html).toContain('<td class="numeric">3</td>');
    expect(html).toContain('<td class="numeric">20-30 ohm</td>');
    expect(html).toContain('<td class="numeric">4.7 kΩ</td>');
    expect(html).toContain('<td class="numeric">230 V</td>');
    expect(html).toContain("<th>Result</th>");
    expect(html).toContain("<td>1</td>");
  });

  it("does not infer a numeric column from empty or missing cells", () => {
    const text = "| A | B |\n| --- | --- |\n| 1 | 2 |\n| | 3 |\n| 4 |";
    expect(renderToStaticMarkup(<Markdown text={text} />)).not.toContain('class="numeric"');
  });

  it("only links http(s) URLs, with safe rel", () => {
    const html = renderToStaticMarkup(<Markdown text={"see [manual](https://example.com/doc)"} />);
    expect(html).toContain('href="https://example.com/doc"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it("escapes raw HTML from the model instead of executing it", () => {
    const html = renderToStaticMarkup(
      <Markdown text={'<img src=x onerror="alert(1)"> and <script>bad()</script>'} />,
    );
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
