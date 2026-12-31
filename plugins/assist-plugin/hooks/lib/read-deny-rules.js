// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// [FR-384|FR-385|NFR-052] Says whether a Read deny rule applies, for the broad `grep` of the read-only search
// (specs/spec-hooks-bash-guards.md, Requirement: Read-only search form, rule 8).
//
// Security-critical, fail closed: a settings source that exists and cannot be read, parsed, or understood, or is over
// 1 MiB, counts as a rule. Only something with nothing at its path is absent. Settings files are read through symlinks, as Claude Code
// follows them. Rules from the command line, server-managed settings, macOS preferences, the Windows registry, and an
// inherited Windows policy in WSL are not seen (KL-26).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

const PROJECT_FILES = ["settings.json", "settings.local.json"];
// Source: https://code.claude.com/docs/en/managed-settings (fetched 2026-12-31).
const MANAGED_DIRS = { darwin: "/Library/Application Support/ClaudeCode", win32: "C:\\Program Files\\ClaudeCode" };
const LINUX_MANAGED_DIR = "/etc/claude-code";
// [FR-385|NFR-052] A larger settings file counts as a rule and is not read.
const MAX_SETTINGS_BYTES = 1048576;

// True when nothing is at `file`. Any other lstat error throws, so the caller counts it as a rule.
function isAbsent(file) {
  try {
    fs.lstatSync(file);
    return false;
  } catch (err) {
    if (err.code === "ENOENT" || err.code === "ENOTDIR") return true;
    throw err;
  }
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isReadRule = (entry) => typeof entry === "string" && (entry === "Read" || entry.startsWith("Read("));

// True when the settings file holds a Read deny rule, has the wrong shape, or is too large. Throws when it cannot be read
// or parsed.
function fileApplies(file) {
  if (isAbsent(file)) return false;
  // The type and size tests come before the read: reading a FIFO, a device, or a huge file could block past the hook
  // timeout. statSync follows links, so both tests judge the target.
  const stats = fs.statSync(file);
  if (!stats.isFile() || stats.size > MAX_SETTINGS_BYTES) return true;
  const settings = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!isObject(settings)) return true;
  if (!Object.prototype.hasOwnProperty.call(settings, "permissions")) return false;
  const { permissions } = settings;
  if (!isObject(permissions)) return true;
  if (!Object.prototype.hasOwnProperty.call(permissions, "deny")) return false;
  return !Array.isArray(permissions.deny) || permissions.deny.some(isReadRule);
}

// An absolute folder from the environment or the OS. Throws otherwise, so the caller counts it as a rule.
function absoluteDir(dir) {
  if (typeof dir !== "string" || !path.isAbsolute(dir)) throw new Error("settings folder is not absolute");
  return dir;
}

function settingsFiles(cwd, root, options) {
  const { CLAUDE_PROJECT_DIR: projectDir, CLAUDE_CONFIG_DIR: configDir } = process.env;
  const project = projectDir ? absoluteDir(projectDir) : cwd; // an empty value counts as unset
  const user = configDir ? absoluteDir(configDir) : path.join(absoluteDir(os.homedir()), ".claude");
  const managed = (options && options.managedDir) || MANAGED_DIRS[process.platform] || LINUX_MANAGED_DIR;
  const files = [path.join(user, "settings.json"), path.join(managed, "managed-settings.json")];
  for (const dir of new Set([project, root])) {
    for (const name of PROJECT_FILES) files.push(path.join(dir, ".claude", name));
  }
  const dropIns = path.join(managed, "managed-settings.d");
  if (!isAbsent(dropIns)) {
    for (const name of fs.readdirSync(dropIns)) files.push(path.join(dropIns, name));
  }
  return files;
}

// True when a Read deny rule applies to a session at `cwd` in the git root `root`. options: {managedDir} replaces the
// managed settings folder in tests. Never throws.
function readDenyRuleApplies(cwd, root, options) {
  try {
    return settingsFiles(cwd, root, options).some(fileApplies);
  } catch (err) {
    // Fail closed. The caller's deny reason names the limit; the error is not logged, as it can quote file content.
    return true;
  }
}

module.exports = { readDenyRuleApplies };
