/** Studio-owned workflow scripts for `.claude/workflows/` (no imports: `claude-assets` and `automation` both use them). */

// Generated workflows (UPGRADE_PLAN P4, D-071). Studio-owned files in `.claude/workflows/`; `run` refuses edited ones.
// Option names follow the `agent()` signature of Claude Code's workflow runtime (checked against v2.1.312).

const STAGE_WORKFLOW = `export const meta = {
  name: 'swstudio-stage',
  description: 'swstudio: run one stage with its agent. args: { agent, prompt }',
}

if (!args || typeof args.agent !== 'string' || typeof args.prompt !== 'string') {
  throw new Error('swstudio-stage needs args { agent, prompt }: the stage agent id and its Prompt Package')
}
phase('Stage')
const result = await agent(args.prompt, { agentType: 'swstudio-' + args.agent, model: 'opus', label: args.agent })
return { agent: args.agent, result }
`;

const IMPLEMENT_WORKFLOW = `export const meta = {
  name: 'swstudio-implement',
  description: 'swstudio: implement pending tasks test-first, each reviewed in two passes. args: { tasks, integrationBranch, maxRounds, concurrency }',
  phases: [{ title: 'Implement' }, { title: 'Review' }],
}

if (!args || !Array.isArray(args.tasks) || typeof args.integrationBranch !== 'string') {
  throw new Error('swstudio-implement needs args { tasks, integrationBranch } from \`swstudio tasks --json\`')
}
const ROUNDS = args.maxRounds || 3
const CONCURRENCY = args.concurrency || 2
const REVIEW = {
  type: 'object',
  required: ['pass', 'findings'],
  properties: {
    pass: { type: 'boolean' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['severity', 'file', 'problem', 'fix'],
        properties: { severity: { type: 'string' }, file: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' } },
      },
    },
  },
}

async function runTask(task) {
  const branch = 'swstudio/task-' + args.line + '-' + task.id
  let review = null
  for (let round = 1; round <= ROUNDS; round++) {
    const brief = round === 1
      ? 'Implement task ' + task.id + ' (' + task.title + ') of the implementation plan, for ' + task.refs.join(', ') + '. Acceptance tests: ' + task.tests.join(', ') + '.'
      : 'Fix the must-fix findings of the review of task ' + task.id + ': ' + JSON.stringify(review ? review.findings : [])
    const work = await agent(
      brief + ' Work on branch ' + branch + ' (create it from ' + args.integrationBranch + ' if it does not exist, otherwise continue it), write the failing tests first, run swstudio check --no-commands and the test commands of docs/spec/commands.yaml, and commit. Read docs/spec/constitution.md first.',
      { agentType: 'swstudio-implementer', model: 'opus', isolation: 'worktree', label: task.id + ' implement ' + round, phase: 'Implement' },
    )
    if (work === null) return { id: task.id, status: 'blocked', branch, rounds: round, note: 'the implementer stopped or failed' }
    review = await agent(
      'Review task ' + task.id + ' on branch ' + branch + ' against ' + args.integrationBranch + ', in two passes (spec, then code quality). Pass only when there is no must-fix finding.',
      { agentType: 'swstudio-reviewer', model: 'opus', isolation: 'worktree', schema: REVIEW, label: task.id + ' review ' + round, phase: 'Review' },
    )
    if (review && review.pass) return { id: task.id, status: 'done', branch, rounds: round }
  }
  return { id: task.id, status: 'blocked', branch, rounds: ROUNDS, note: 'review still failing after ' + ROUNDS + ' rounds' }
}

// Tasks run in plan order; neighbouring [P] tasks run together, CONCURRENCY at a time. A blocked task stops the run,
// since later tasks may depend on it.
const results = []
let i = 0
while (i < args.tasks.length) {
  const group = [args.tasks[i]]
  while (args.tasks[i].parallel && group.length < CONCURRENCY && args.tasks[i + group.length] && args.tasks[i + group.length].parallel) group.push(args.tasks[i + group.length])
  const done = await Promise.all(group.map(runTask))
  results.push(...done)
  i += group.length
  if (done.some((r) => r.status !== 'done')) break
}
return results
`;

export const WORKFLOW_FILES: Record<string, string> = {
  ".claude/workflows/swstudio-stage.js": STAGE_WORKFLOW,
  ".claude/workflows/swstudio-implement.js": IMPLEMENT_WORKFLOW,
};

