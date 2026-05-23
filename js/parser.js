const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_RE =
  /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{2,4}\)?[-.\s]?)?\d{2,4}[-.\s]?\d{2,4}[-.\s]?\d{0,4}/;
const ADDRESS_RE =
  /\b(street|st\.?|avenue|ave\.?|road|rd\.?|blvd|boulevard|drive|dr\.?|suite|ste\.?|floor|fl\.?|po box|lane|ln\.?|way|court|ct\.?|place|pl\.?|\d{5}(-\d{4})?)\b/i;
const COMPANY_RE =
  /\b(inc\.?|llc|ltd\.?|corp\.?|corporation|company|co\.?|group|technologies|tech|consulting|solutions|partners|associates|enterprises|agency|studio|labs?)\b/i;
const TITLE_RE =
  /\b(ceo|cto|cfo|coo|cmo|vp|president|director|manager|engineer|developer|designer|analyst|consultant|founder|co-founder|partner|associate|specialist|coordinator|administrator|officer|head of|lead|senior|junior|principal|staff|architect|strategist|advisor|executive)\b/i;
const NAME_RE = /^[A-Z][a-zA-Z'-]+(?:\s[A-Z][a-zA-Z'-]+){1,3}$/;
const WEBSITE_RE = /\b(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/\S*)?\b/;

export function parseContactInfo(rawText) {
  const lines = rawText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const claimed = new Set();
  const result = {
    name: null,
    email: null,
    phone: null,
    company: null,
    title: null,
    address: null,
  };

  // Email — highest confidence
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(EMAIL_RE);
    if (match) {
      result.email = match[0];
      claimed.add(i);
      break;
    }
  }

  // Phone
  for (let i = 0; i < lines.length; i++) {
    if (claimed.has(i)) continue;
    const match = lines[i].match(PHONE_RE);
    if (match && match[0].replace(/\D/g, "").length >= 7) {
      result.phone = match[0].trim();
      claimed.add(i);
      break;
    }
  }

  // Address
  const addressLines = [];
  for (let i = 0; i < lines.length; i++) {
    if (claimed.has(i)) continue;
    if (ADDRESS_RE.test(lines[i])) {
      addressLines.push(lines[i]);
      claimed.add(i);
    }
  }
  if (addressLines.length > 0) {
    result.address = addressLines.join(", ");
  }

  // Company
  for (let i = 0; i < lines.length; i++) {
    if (claimed.has(i)) continue;
    if (COMPANY_RE.test(lines[i]) && !TITLE_RE.test(lines[i])) {
      result.company = lines[i];
      claimed.add(i);
      break;
    }
  }

  // Title
  for (let i = 0; i < lines.length; i++) {
    if (claimed.has(i)) continue;
    if (TITLE_RE.test(lines[i])) {
      result.title = lines[i];
      claimed.add(i);
      break;
    }
  }

  // Name — process of elimination
  for (let i = 0; i < lines.length; i++) {
    if (claimed.has(i)) continue;
    const line = lines[i];
    // Skip lines with URLs or too many numbers
    if (WEBSITE_RE.test(line)) continue;
    if ((line.match(/\d/g) || []).length > 2) continue;
    if (NAME_RE.test(line)) {
      result.name = line;
      claimed.add(i);
      break;
    }
  }

  // Fallback: if no name found, use first unclaimed short line
  if (!result.name) {
    for (let i = 0; i < lines.length; i++) {
      if (claimed.has(i)) continue;
      const line = lines[i];
      if (line.length > 2 && line.length < 40 && !WEBSITE_RE.test(line)) {
        result.name = line;
        break;
      }
    }
  }

  // Fallback: if no company found, try first line (common on business cards)
  if (!result.company && lines.length > 0 && !claimed.has(0) && result.name !== lines[0]) {
    result.company = lines[0];
  }

  return result;
}
