const LABELS = [
    {
        name: "ns records",
        color: "1D76DB",
        description: "The request adds or changes NS records.",
    },
    {
        name: "ai-generated",
        color: "B60205",
        description: "The request was identified as AI-generated.",
    },
    {
        name: "status: denied",
        color: "B60205",
        description: "This registration request was denied.",
    },
    {
        name: "status: awaiting manager approval",
        color: "FBCA04",
        description: "This request needs manager approval before it can proceed.",
    },
    {
        name: "status: awaiting owner approval",
        color: "FBCA04",
        description: "This NS request needs domain-owner approval.",
    },
    {
        name: "reason: ai generated pr",
        color: "D93F0B",
        description: "The pull request was identified as AI-generated.",
    },
    {
        name: "reason: abuse risk",
        color: "D93F0B",
        description: "The requested configuration presents an abuse risk.",
    },
    {
        name: "reason: manager approval required",
        color: "D93F0B",
        description: "This request needs explicit manager approval.",
    },
    {
        name: "reason: invalid file",
        color: "D93F0B",
        description: "The registration file is invalid or improperly formatted.",
    },
    {
        name: "reason: invalid records",
        color: "D93F0B",
        description: "The requested DNS records are invalid or incompatible.",
    },
    {
        name: "reason: inaccessible website",
        color: "D93F0B",
        description: "The submitted website could not be reached.",
    },
    {
        name: "reason: incomplete website",
        color: "D93F0B",
        description: "The submitted website is incomplete or lacks sufficient content.",
    },
    {
        name: "reason: impersonation",
        color: "D93F0B",
        description: "The submitted website or domain appears to impersonate another person or service.",
    },
    {
        name: "reason: policy violation",
        color: "D93F0B",
        description: "The request does not comply with the repository's terms or policies.",
    },
    {
        name: "reason: duplicate",
        color: "D93F0B",
        description: "The requested domain or registration is already present.",
    },
    {
        name: "reason: other",
        color: "FE4721",
        description: "Another reason applies; maintainers should explain it in a comment.",
    },
    {
        name: "reason: commercial usage",
        color: "D93F0B",
        description: "The requested use appears primarily commercial or for-profit, contrary to the Terms of Service.",
    },
    {
        name: "reason: unauthorized",
        color: "D93F0B",
        description: "The requester is not authorized to modify or claim this domain.",
    },
    {
        name: "reason: incomplete pr",
        color: "D93F0B",
        description: "The pull request is missing required information or an incomplete template.",
    },
    {
        name: "reason: merge conflict",
        color: "D93F0B",
        description: "The pull request has conflicts that must be resolved before review.",
    },
    {
        name: "reason: restricted root subdomain",
        color: "D93F0B",
        description: "The root subdomain's primary content is inaccessible without authentication.",
    },
    {
        name: "reason: unlawful activity",
        color: "D93F0B",
        description: "The request or hosted content appears to involve unlawful activity.",
    },
    {
        name: "reason: harassment or hate",
        color: "D93F0B",
        description: "The hosted content appears to involve targeted harassment, threats, or hateful discrimination.",
    },
];

const REASON_EXPLANATIONS = Object.fromEntries(
    LABELS.filter(({ name }) => name.startsWith("reason: ")).map((label) => [
        label.name,
        label.description,
    ]),
);

const MANAGED_DNS_NAMESERVERS = [
    /(^|\.)cloudflare\.com$/i,
    /(^|\.)digitalocean\.com$/i,
    /(^|\.)awsdns-[\w-]+\.(com|net|org|co\.uk)$/i,
    /(^|\.)googledomains\.com$/i,
    /(^|\.)azure-dns\.(com|net|org|info)$/i,
    /(^|\.)domaincontrol\.com$/i,
    /(^|\.)dnsimple\.(com|net)$/i,
    /(^|\.)he\.net$/i,
    /(^|\.)linode\.com$/i,
    /(^|\.)vultr\.com$/i,
    /(^|\.)registrar-servers\.com$/i,
];

const SAAS_NAMESERVERS = [/(^|\.)aternos\.(com|net|org)$/i];
const COMMENT_MARKERS = {
    welcome: "<!-- owns-a-link-reviewbot:welcome -->",
    merge: "<!-- owns-a-link-reviewbot:merge -->",
    denial: "<!-- owns-a-link-reviewbot:denial -->",
    labels: "<!-- owns-a-link-reviewbot:labels -->",
    ns: "<!-- owns-a-link-reviewbot:ns -->",
};

function normalizeNameservers(value) {
    const records = Array.isArray(value) ? value : value ? [value] : [];
    return [...new Set(records.map((record) => String(record).trim().replace(/\.$/, "").toLowerCase()).filter(Boolean))].sort();
}

function getNameserverChange(previousRecords, currentRecords) {
    const previous = normalizeNameservers(previousRecords);
    const current = normalizeNameservers(currentRecords);
    if (JSON.stringify(previous) === JSON.stringify(current) || current.length === 0) {
        return null;
    }

    const allSaaS = current.every((host) => SAAS_NAMESERVERS.some((pattern) => pattern.test(host)));
    const managedDns = current.some((host) => MANAGED_DNS_NAMESERVERS.some((pattern) => pattern.test(host)));
    return { nameservers: current, ownerApprovalRequired: !allSaaS, managedDns };
}

function buildWelcomeMessage() {
    return [
        "## Welcome to owns-a.link!",
        "",
        "Thank you for submitting your registration request. A maintainer will review it as soon as possible. Reviews typically take **1–3 days**; please wait patiently, and we’ll follow up here if we need anything.",
        "",
        "<!-- owns-a-link-reviewbot:welcome -->",
    ].join("\n");
}

function buildMergeMessage() {
    return [
        "## 🎉 This pull request has been merged!",
        "",
        "Thank you for contributing to owns-a.link. Your change is now merged; DNS updates may take a little while to propagate.",
        "",
        COMMENT_MARKERS.merge,
    ].join("\n");
}

function buildDenialMessage(labels) {
    const reasons = labels.filter((label) => label.startsWith("reason: "));
    const explanation = reasons.length
        ? reasons.map((reason) => `- **${reason.replace("reason: ", "").replace(/\b\w/g, (letter) => letter.toUpperCase())}:** ${REASON_EXPLANATIONS[reason] || "The maintainers marked this as a reason for denial; see their comment for details."}`).join("\n")
        : "No reason label has been added yet. A maintainer should add the applicable reason label(s) and explain any `reason: other` decision.";

    return [
        "## This registration request has been denied",
        "",
        "The maintainers have marked this request as denied. The reason(s) are:",
        "",
        explanation,
        "",
        "If you believe this was a mistake, reply here with any relevant information.",
        "",
        COMMENT_MARKERS.denial,
    ].join("\n");
}

function buildNameserverMessage(change) {
    const lines = [
        "## Nameserver (NS) change detected",
        "",
        `The requested nameservers are: ${change.nameservers.map((host) => `\`${host}\``).join(", ")}.`,
        "",
    ];
    if (change.files?.length) {
        lines.push(`Changed registration file(s): ${change.files.map((file) => `\`${file}\``).join(", ")}.`, "");
    }

    if (!change.ownerApprovalRequired) {
        lines.push("These nameservers match the configured SaaS-provider exception, so separate domain-owner approval is not required for this request.");
    } else {
        lines.push("Changing nameservers can delegate DNS control and create abuse risks. **Domain-owner approval is required** for this request; please wait patiently for the owner to approve it before expecting the request to proceed.");
    }

    return [
        ...lines,
        "",
        "<!-- owns-a-link-reviewbot:ns -->",
    ].join("\n");
}

async function ensureLabels(github, owner, repo) {
    for (const label of LABELS) {
        try {
            await github.rest.issues.getLabel({ owner, repo, name: label.name });
        } catch (error) {
            if (error.status !== 404) {
                throw error;
            }
            await github.rest.issues.createLabel({ owner, repo, ...label });
        }
    }
}

async function addLabels(github, owner, repo, issue_number, labels) {
    for (const name of labels) {
        if (!LABELS.some((label) => label.name === name)) {
            throw new Error(`Reviewbot attempted to add an undefined label: ${name}`);
        }
    }
    await github.rest.issues.addLabels({ owner, repo, issue_number, labels });
}

async function upsertComment(github, owner, repo, issue_number, marker, body) {
    const comments = await github.paginate(github.rest.issues.listComments, {
        owner,
        repo,
        issue_number,
        per_page: 100,
    });
    const existing = comments.find((comment) => comment.body?.includes(marker));
    if (existing) {
        if (existing.body !== body) {
            await github.rest.issues.updateComment({
                owner,
                repo,
                comment_id: existing.id,
                body,
            });
        }
        return;
    }

    await github.rest.issues.createComment({ owner, repo, issue_number, body });
}

async function getJsonFile(github, owner, repo, path, ref, allowMissing = false) {
    try {
        const { data } = await github.rest.repos.getContent({ owner, repo, path, ref });
        if (Array.isArray(data) || data.type !== "file" || data.encoding !== "base64") {
            throw new Error(`Expected ${path} at ${ref} to be a base64-encoded file.`);
        }
        return JSON.parse(Buffer.from(data.content, "base64").toString("utf8"));
    } catch (error) {
        if (allowMissing && error.status === 404) {
            return null;
        }
        throw error;
    }
}

async function handleNameserverChanges(github, owner, repo, pull) {
    const files = await github.paginate(github.rest.pulls.listFiles, {
        owner,
        repo,
        pull_number: pull.number,
        per_page: 100,
    });

    const changes = [];
    for (const file of files) {
        if (file.status === "removed" || !/^domains\/[^/]+\.json$/.test(file.filename)) {
            continue;
        }

        const current = await getJsonFile(github, owner, repo, file.filename, `refs/pull/${pull.number}/head`);
        const previous = await getJsonFile(github, owner, repo, file.filename, pull.base.sha, true);
        const change = getNameserverChange(previous?.records?.NS, current?.records?.NS);
        if (!change) {
            continue;
        }
        changes.push({ file: file.filename, change });
    }

    if (changes.length === 0) {
        return;
    }

    const combined = {
        files: changes.map(({ file }) => file),
        nameservers: [...new Set(changes.flatMap(({ change }) => change.nameservers))].sort(),
        ownerApprovalRequired: changes.some(({ change }) => change.ownerApprovalRequired),
        managedDns: changes.some(({ change }) => change.managedDns),
    };

    await addLabels(github, owner, repo, pull.number, ["ns records"]);
    if (combined.ownerApprovalRequired) {
        await addLabels(github, owner, repo, pull.number, ["status: awaiting owner approval"]);
    } else if (pull.labels?.some(({ name }) => name === "status: awaiting owner approval")) {
        await github.rest.issues.removeLabel({
            owner,
            repo,
            issue_number: pull.number,
            name: "status: awaiting owner approval",
        });
    }
    await upsertComment(
        github,
        owner,
        repo,
        pull.number,
        COMMENT_MARKERS.ns,
        buildNameserverMessage(combined),
    );

    const alreadyRequested = pull.requested_reviewers?.some(({ login }) => login.toLowerCase() === "lyrexonet");
    const isReviewerAuthor = pull.user?.login.toLowerCase() === "lyrexonet";
    if (combined.managedDns && !alreadyRequested && !isReviewerAuthor) {
        await github.rest.pulls.requestReviewers({
            owner,
            repo,
            pull_number: pull.number,
            reviewers: ["LyrexoNet"],
        });
    }
}

async function handleDenied(github, owner, repo, issue) {
    const { data } = await github.rest.issues.get({ owner, repo, issue_number: issue.number });
    const labels = data.labels.map((label) => label.name);
    if (!labels.includes("status: denied")) {
        return;
    }
    await upsertComment(
        github,
        owner,
        repo,
        issue.number,
        COMMENT_MARKERS.denial,
        buildDenialMessage(labels),
    );
    if (issue.pull_request && !issue.closed_at) {
        await github.rest.pulls.update({
            owner,
            repo,
            pull_number: issue.number,
            state: "closed",
        });
    }
}

function buildLabelUpdateMessage(labels, action, changedLabel) {
    const descriptions = new Map(LABELS.map(({ name, description }) => [name, description]));
    const labelList = labels.length
        ? labels.map(({ name, description }) => `- **${name}**${description || descriptions.get(name) ? `: ${description || descriptions.get(name)}` : ""}`).join("\n")
        : "_No labels remain._";

    return [
        "## Pull request labels updated",
        "",
        `Label **${changedLabel}** was ${action === "labeled" ? "added" : "removed"}.`,
        "",
        "Current labels:",
        labelList,
        "",
        COMMENT_MARKERS.labels,
    ].join("\n");
}

async function handlePullRequestLabels(github, owner, repo, pull, action, changedLabel) {
    const { data: issue } = await github.rest.issues.get({
        owner,
        repo,
        issue_number: pull.number,
    });
    const labels = issue.labels.map((label) => label.name);

    if (labels.includes("status: denied")) {
        await upsertComment(
            github,
            owner,
            repo,
            pull.number,
            COMMENT_MARKERS.denial,
            buildDenialMessage(labels),
        );
        if (issue.state === "open") {
            await github.rest.pulls.update({
                owner,
                repo,
                pull_number: pull.number,
                state: "closed",
            });
        }
        return;
    }

    await upsertComment(
        github,
        owner,
        repo,
        pull.number,
        COMMENT_MARKERS.labels,
        buildLabelUpdateMessage(issue.labels, action, changedLabel),
    );
}

async function handleOwnerApproval(github, owner, repo, pull, review) {
    if (
        review.state !== "approved" ||
        review.user.login.toLowerCase() !== "lyrexonet" ||
        !pull.labels?.some(({ name }) => name === "status: awaiting owner approval")
    ) {
        return;
    }

    await github.rest.issues.removeLabel({
        owner,
        repo,
        issue_number: pull.number,
        name: "status: awaiting owner approval",
    });
    await upsertComment(
        github,
        owner,
        repo,
        pull.number,
        COMMENT_MARKERS.ns,
        [
            "## Nameserver (NS) change detected",
            "",
            "The required domain-owner approval has been given by LyrexoNet. The request can continue through the usual review and checks.",
            "",
            COMMENT_MARKERS.ns,
        ].join("\n"),
    );
}

async function handleCountCommand(github, owner, repo, issue_number) {
    const pullRequests = await github.paginate(github.rest.pulls.list, {
        owner,
        repo,
        state: "all",
        per_page: 100,
    });
    const open = pullRequests.filter((pull) => pull.state === "open").length;
    const closed = pullRequests.length - open;
    const body = [
        `There are **${pullRequests.length} pull requests** in \`${owner}/${repo}\` in total (**${open} open**, **${closed} closed**, including merged PRs).`,
        "<!-- owns-a-link-reviewbot:count -->",
    ].join("\n");
    await github.rest.issues.createComment({ owner, repo, issue_number, body });
}

async function handleAiCanary(github, owner, repo, pull) {
    if (!pull.title.toLowerCase().includes("(dns-preflight)")) {
        return false;
    }

    await addLabels(github, owner, repo, pull.number, [
        "ai-generated",
        "reason: ai generated pr",
        "status: denied",
    ]);
    await upsertComment(
        github,
        owner,
        repo,
        pull.number,
        COMMENT_MARKERS.denial,
        [
            "## This registration request has been denied",
            "",
            "This PR includes the repository's AI-generated PR canary `(dns-preflight)`, so it has been labeled `ai-generated` and closed under the repository policy.",
            "",
            "**Reason: AI-generated PR.** Registration requests must be prepared and submitted by the domain owner, who has read and understands the registration requirements.",
            "",
            COMMENT_MARKERS.denial,
        ].join("\n"),
    );
    await github.rest.pulls.update({
        owner,
        repo,
        pull_number: pull.number,
        state: "closed",
    });
    return true;
}

async function run({ github, context }) {
    const { owner, repo } = context.repo;
    if (owner !== "owns-a-link" || repo !== "register") {
        return;
    }

    const { eventName, payload } = context;

    if (eventName === "pull_request_target") {
        const pull = payload.pull_request;
        const issue_number = pull.number;
        if (payload.action === "opened") {
            await ensureLabels(github, owner, repo);
        }
        if (payload.action === "opened" && await handleAiCanary(github, owner, repo, pull)) {
            return;
        }
        if (payload.action === "opened") {
            await upsertComment(
                github,
                owner,
                repo,
                issue_number,
                COMMENT_MARKERS.welcome,
                buildWelcomeMessage(),
            );
        }
        if (payload.action === "closed" && pull.merged) {
            await upsertComment(
                github,
                owner,
                repo,
                issue_number,
                COMMENT_MARKERS.merge,
                buildMergeMessage(),
            );
        }
        if (["labeled", "unlabeled"].includes(payload.action)) {
            await handlePullRequestLabels(
                github,
                owner,
                repo,
                pull,
                payload.action,
                payload.label.name,
            );
        }
        if (["opened", "reopened", "synchronize", "edited"].includes(payload.action)) {
            await handleNameserverChanges(github, owner, repo, pull);
        }
        return;
    }

    if (eventName === "pull_request_review" && payload.pull_request) {
        await handleOwnerApproval(github, owner, repo, payload.pull_request, payload.review);
        return;
    }

    if (eventName === "issue_comment" && /^\/(?:reviewbot\s+)?count\s*$/i.test(payload.comment.body.trim())) {
        await handleCountCommand(github, owner, repo, payload.issue.number);
    }
}

module.exports = {
    LABELS,
    buildDenialMessage,
    buildMergeMessage,
    buildNameserverMessage,
    buildLabelUpdateMessage,
    buildWelcomeMessage,
    getNameserverChange,
    handleAiCanary,
    handleOwnerApproval,
    handlePullRequestLabels,
    handleNameserverChanges,
    normalizeNameservers,
    run,
};
