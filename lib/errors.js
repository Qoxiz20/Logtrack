// Friendly error messages (LHG design rule 27): staff never see raw technical errors (master copy: LHG Journey).
// The app's own database checks already speak plain English and pass through.
// Technical ones are swapped for what went wrong and what to do next; the raw text goes to the browser console only.

const RULES = [
  [/failed to fetch|networkerror|load failed|network request failed|fetch failed|err_internet/i, 'No internet connection. Check your signal and try again.'],
  [/jwt expired|invalid jwt|refresh token|auth session missing|not authenticated/i, 'Your login has expired. Please log out and log in again.'],
  [/invalid login credentials/i, 'Wrong ID or password.'],
  [/row-level security|permission denied|42501/i, 'You don’t have permission to do this. Ask Liau if you think you should.'],
  [/duplicate key|23505/i, 'This already exists, so it wasn’t added again.'],
  [/foreign key|23503/i, 'This is still linked to other records, so it can’t be removed or changed.'],
  [/not-null|null value in column|23502/i, 'Something required is missing. Please fill in every field.'],
  [/invalid input syntax|22P02|22007|22008|date\/time field value out of range/i, 'One of the values isn’t in the right format. Check the dates and numbers.'],
  [/value too long|22001/i, 'One of the texts is too long. Please shorten it.'],
  [/maximum allowed size|payload too large|entity too large|\b413\b/i, 'The file is too big. Try a smaller photo or file.'],
  [/mime type|invalid_mime/i, 'This kind of file can’t be uploaded. Use a photo, PDF, Word or Excel file.'],
  [/timeout|timed out|57014/i, 'It took too long to answer. Please try again.'],
  [/rate limit|too many requests|\b429\b/i, 'Too many tries. Wait a minute and try again.'],
  [/could not find the function|schema cache|PGRST\d+/i, 'The database needs an update. Please tell Liau.'],
];
// Anything else that looks like computer talk.
const TECHNICAL = /relation "|column "|syntax error|function .*\(|constraint|uuid|cannot read propert|is not a function|undefined is not|typeerror|referenceerror|unexpected token|\b[A-Z]{2,}_[A-Z_]{2,}\b|status code \d{3}/i;

export function friendly(msg) {
  const raw = typeof msg === 'string' ? msg : msg?.message || '';
  if (!raw) return msg;
  for (const [re, nice] of RULES) if (re.test(raw)) { report(raw); return nice; }
  if (TECHNICAL.test(raw)) { report(raw); return 'Something went wrong. Please try again. If it keeps happening, tell Liau.'; }
  return raw;
}

function report(raw) {
  try { console.warn('[LHG] original error:', raw); } catch { /* ignore */ }
}
