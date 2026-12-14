import { readFileSync } from "node:fs";
import { parse, stringify } from "yaml";
import type { z } from "zod";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; reason: string };

export function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.length ? issue.path.map(String).join(".") : "(root)"}: ${issue.message}`)
    .join("; ");
}

export function parseYamlText(text: string): ParseResult<unknown> {
  try {
    return { ok: true, value: parse(text, { prettyErrors: true, uniqueKeys: true }) };
  } catch (error) {
    return { ok: false, reason: `invalid YAML: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}` };
  }
}

/** Reads a YAML file and validates it against a schema. Never throws for content errors. */
export function readYamlFile<T>(file: string, schema: z.ZodType<T>): ParseResult<T> {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    return { ok: false, reason: `cannot read file: ${error instanceof Error ? error.message : String(error)}` };
  }
  const parsed = parseYamlText(text);
  if (!parsed.ok) return parsed;
  const result = schema.safeParse(parsed.value);
  return result.success ? { ok: true, value: result.data } : { ok: false, reason: formatIssues(result.error) };
}

export function toYaml(value: unknown): string {
  return stringify(value, { lineWidth: 0 });
}
