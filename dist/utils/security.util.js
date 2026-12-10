"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeRegex = escapeRegex;
/**
 * Safely escapes regular expression metacharacters to prevent ReDoS (Regular Expression Denial of Service)
 */
function escapeRegex(input) {
    if (!input || typeof input !== 'string')
        return '';
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
//# sourceMappingURL=security.util.js.map