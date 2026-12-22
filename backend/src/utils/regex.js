/** Text typed by a user, made safe to put inside a regular expression: "ABC (PVT)" would break the query */
export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
