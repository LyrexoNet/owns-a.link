import test from "ava";
import reviewbot from "../scripts/reviewbot.cjs";

const {
    LABELS,
    buildDenialMessage,
    buildMergeMessage,
    buildNameserverMessage,
    buildWelcomeMessage,
    getNameserverChange,
    handleAiCanary,
    handleNameserverChanges,
    handleOwnerApproval,
    normalizeNameservers,
} = reviewbot;

test("reviewbot defines denial, NS, and AI labels", (t) => {
    const names = LABELS.map(({ name }) => name);
    t.true(names.includes("ns records"));
    t.true(names.includes("ai-generated"));
    t.true(names.includes("reason: abuse risk"));
    t.true(names.includes("reason: manager approval required"));
    t.true(names.includes("reason: commercial usage"));
    t.true(names.includes("reason: unauthorized"));
    t.true(names.includes("reason: incomplete pr"));
    t.true(names.includes("status: denied"));
});

test("nameservers are normalized and duplicate hosts removed", (t) => {
    t.deepEqual(normalizeNameservers(["NS1.Cloudflare.com.", "ns1.cloudflare.com"]), ["ns1.cloudflare.com"]);
});

test("unchanged or removed nameserver records do not trigger review", (t) => {
    t.is(getNameserverChange(["ns1.example.net"], ["NS1.EXAMPLE.NET."]), null);
    t.is(getNameserverChange(["ns1.example.net"], []), null);
});

test("managed DNS providers require owner approval and are assigned for review", (t) => {
    t.deepEqual(
        getNameserverChange([], ["ns1.cloudflare.com", "ns2.cloudflare.com"]),
        {
            nameservers: ["ns1.cloudflare.com", "ns2.cloudflare.com"],
            ownerApprovalRequired: true,
            managedDns: true,
        },
    );
});

test("configured SaaS nameserver exception does not require owner approval", (t) => {
    t.deepEqual(getNameserverChange([], ["ns1.aternos.net"]), {
        nameservers: ["ns1.aternos.net"],
        ownerApprovalRequired: false,
        managedDns: false,
    });
});

test("denial messages explain every selected reason", (t) => {
    const body = buildDenialMessage(["status: denied", "reason: abuse risk", "reason: manager approval required"]);
    t.true(body.includes("The requested configuration presents an abuse risk."));
    t.true(body.includes("This request needs explicit manager approval."));
    t.true(buildDenialMessage(["reason: commercial usage"]).includes("contrary to the Terms of Service."));
    t.true(body.includes("owns-a-link-reviewbot:denial"));
});

test("reviewbot messages include the expected lifecycle guidance", (t) => {
    t.true(buildWelcomeMessage().includes("1–3 days"));
    t.true(buildMergeMessage().includes("has been merged"));
    t.true(buildNameserverMessage({
        nameservers: ["ns1.cloudflare.com"],
        ownerApprovalRequired: true,
        managedDns: true,
    }).includes("Domain-owner approval is required"));
});

test("AI canary PRs are labeled, explained, and closed", async (t) => {
    const calls = { labels: null, comment: null, closed: false };
    const github = {
        paginate: async () => [],
        rest: {
            issues: {
                addLabels: async ({ labels }) => {
                    calls.labels = labels;
                },
                createComment: async ({ body }) => {
                    calls.comment = body;
                },
            },
            pulls: {
                update: async ({ state }) => {
                    calls.closed = state === "closed";
                },
            },
        },
    };

    t.true(await handleAiCanary(github, "owns-a-link", "register", {
        number: 123,
        title: "Register sample (dns-preflight)",
    }));
    t.deepEqual(calls.labels, ["ai-generated", "reason: ai generated pr", "status: denied"]);
    t.true(calls.comment.includes("AI-generated PR"));
    t.true(calls.closed);
});

test("DNS manager NS changes are labeled, explained, and assigned to LyrexoNet", async (t) => {
    const calls = { labels: [], refs: [], comment: "", reviewer: [] };
    const listFiles = async () => {};
    const github = {
        paginate: async (method) => method === listFiles
            ? [{ filename: "domains/example.json", status: "modified" }]
            : [],
        rest: {
            pulls: {
                listFiles,
                requestReviewers: async ({ reviewers }) => {
                    calls.reviewer = reviewers;
                },
            },
            repos: {
                getContent: async ({ ref }) => {
                    calls.refs.push(ref);
                    const records = ref === "refs/pull/456/head"
                        ? { NS: ["ns1.cloudflare.com"] }
                        : {};
                    return {
                        data: {
                            type: "file",
                            encoding: "base64",
                            content: Buffer.from(JSON.stringify({ records })).toString("base64"),
                        },
                    };
                },
            },
            issues: {
                addLabels: async ({ labels }) => {
                    calls.labels.push(...labels);
                },
                listComments: async () => {},
                createComment: async ({ body }) => {
                    calls.comment = body;
                },
            },
        },
    };

    await handleNameserverChanges(github, "owns-a-link", "register", {
        number: 456,
        head: { sha: "fork-commit" },
        base: { sha: "base-commit" },
        requested_reviewers: [],
        labels: [],
    });

    t.deepEqual(calls.labels, ["ns records", "status: awaiting owner approval"]);
    t.deepEqual(calls.refs, ["refs/pull/456/head", "base-commit"]);
    t.true(calls.comment.includes("Domain-owner approval is required"));
    t.deepEqual(calls.reviewer, ["LyrexoNet"]);
});

test("LyrexoNet approval clears the NS owner-approval status", async (t) => {
    const calls = { removed: null, comment: "" };
    const github = {
        paginate: async () => [],
        rest: {
            issues: {
                removeLabel: async ({ name }) => {
                    calls.removed = name;
                },
                createComment: async ({ body }) => {
                    calls.comment = body;
                },
            },
        },
    };

    await handleOwnerApproval(
        github,
        "owns-a-link",
        "register",
        { number: 789, labels: [{ name: "status: awaiting owner approval" }] },
        { state: "approved", user: { login: "LyrexoNet" } },
    );
    t.is(calls.removed, "status: awaiting owner approval");
    t.true(calls.comment.includes("approval has been given"));
});
