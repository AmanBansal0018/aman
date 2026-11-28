// Graftcode Receiver for DocSync AI.
// Keep this module focused on plain, serializable inputs and outputs so
// Graftcode can generate portable caller packages from its public methods.
const { analyzeCode } = require("../backend/services/codeAnalyzer");
const { mapDocumentation } = require("../backend/services/docMapper");
const { detectDrift } = require("../backend/services/driftDetector");
const { generateSuggestions } = require("../backend/services/suggestionGenerator");
const { inspectRepository } = require("../backend/services/githubService");

function validateAnalysisInput(oldSource, newSource, documentation) {
  if (typeof oldSource !== "string" || typeof newSource !== "string") {
    throw new Error("oldSource and newSource must be strings.");
  }
  if (oldSource.length > 500000 || newSource.length > 500000) {
    throw new Error("Source files must be 500 KB or smaller.");
  }
  if (!Array.isArray(documentation) || documentation.length === 0 ||
      !documentation.every((doc) => doc &&
        typeof doc.filename === "string" &&
        typeof doc.content === "string")) {
    throw new Error("documentation must be a non-empty array of { filename, content }.");
  }
  if (documentation.some((doc) => doc.content.length > 500000)) {
    throw new Error("Each documentation file must be 500 KB or smaller.");
  }
}

class DocSyncGraftcode {
  static getCapabilities() {
    return {
      service: "DocSync AI",
      integration: "Graftcode Receiver",
      methods: [
        "analyzeDocumentation",
        "analyzeRepository",
        "inspectRepository",
        "getCapabilities"
      ],
      description: "Detect code/documentation drift and return evidence-backed suggestions."
    };
  }

  static analyzeDocumentation(oldSource, newSource, documentation) {
    validateAnalysisInput(oldSource, newSource, documentation);
    const changes = analyzeCode(oldSource, newSource);
    const mappings = mapDocumentation(changes, documentation);
    const findings = generateSuggestions(detectDrift(changes, mappings));
    return {
      success: true,
      summary: {
        totalChanges: changes.length,
        issuesFound: findings.filter((item) => item.status === "outdated").length,
        needsReview: findings.filter((item) => item.status === "needs_review").length,
        documentationFilesChecked: documentation.length
      },
      changes,
      findings
    };
  }

  static async inspectRepository(url) {
    if (typeof url !== "string" || !url.trim()) {
      throw new Error("A public GitHub repository URL is required.");
    }
    return inspectRepository(url);
  }

  static async analyzeRepository(url) {
    const repository = await inspectRepository(url);
    if (!repository.oldSource || !repository.newSource) {
      return {
        success: true,
        repository,
        analysis: null,
        note: repository.note || "No comparable source-code versions were available."
      };
    }
    const documentation = repository.documentation
      ? [{ filename: "README.md", content: repository.documentation }]
      : [];
    if (!documentation.length) {
      return {
        success: true,
        repository,
        analysis: null,
        note: "No README documentation was found to compare."
      };
    }
    return {
      success: true,
      repository,
      analysis: DocSyncGraftcode.analyzeDocumentation(
        repository.oldSource,
        repository.newSource,
        documentation
      )
    };
  }
}

module.exports = { DocSyncGraftcode };
