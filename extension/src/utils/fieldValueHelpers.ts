/*
 * Purpose: Shared canonical field value resolvers for Experience (Years), Company Name, and College Name used by both SidePanel.tsx and content.ts.
 * Main exports/functions: resolveTotalExperienceYears, resolveCompanyName, resolveCollegeName.
 * Connections: Imported by sidepanel/SidePanel.tsx and content/content.ts; tested by tests/FieldValueHelpers.test.ts.
 * Assumptions/risks: Defaults total non-internship experience to '0' when empty and current/first company name to 'N/A' when empty.
 */
// @ts-nocheck

// 


function parseYearMonth(raw?: string): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Handle YYYY-MM or YYYY/MM
  const ym = trimmed.match(/^(\d{4})[-/](\d{1,2})/);
  if (ym) {
    const year = parseInt(ym[1], 10);
    const month = parseInt(ym[2], 10);
    if (year >= 1950 && month >= 1 && month <= 12) {
      return new Date(year, month - 1, 1);
    }
  }

  // Handle MM/YYYY or MM-YYYY
  const my = trimmed.match(/^(\d{1,2})[-/](\d{4})$/);
  if (my) {
    const month = parseInt(my[1], 10);
    const year = parseInt(my[2], 10);
    if (year >= 1950 && month >= 1 && month <= 12) {
      return new Date(year, month - 1, 1);
    }
  }

  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Resolves total years of non-internship experience.
 * Returns '0' when the candidate has no full-time/contract/part-time experience.
 */
export function resolveTotalExperienceYears(profile: any, experienceList: any[] = []): string {
  const expYears = profile?.preferences?.yearsOfExperience ?? profile?.yearsOfExperience;
  if (expYears !== undefined && expYears !== null && String(expYears).trim() !== '') {
    return String(expYears).trim();
  }

  const nonInternships = (experienceList || []).filter((e) => {
    const empType = (e?.employmentType || '').toLowerCase();
    const desig = (e?.designation || '').toLowerCase();
    return empType !== 'internship' && !/\bintern\b/.test(desig);
  });

  if (nonInternships.length === 0) {
    return '0';
  }

  let totalMonths = 0;
  const now = new Date();
  for (const item of nonInternships) {
    const start = parseYearMonth(item?.startDate);
    if (!start) continue;
    const end = item?.currentlyWorking ? now : parseYearMonth(item?.endDate) || now;
    const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    if (months > 0) {
      totalMonths += months;
    }
  }

  if (totalMonths <= 0) {
    return '0';
  }

  const years = Math.round((totalMonths / 12) * 10) / 10;
  return String(years);
}

function sanitizeCompanyValue(comp: string, profile: any): string {
  const trimmed = (comp || '').trim();
  if (!trimmed) return '';
  const fullName = (
    profile?.personal?.fullName ||
    `${profile?.personal?.firstName || ''} ${profile?.personal?.lastName || ''}`
  )
    .trim()
    .toLowerCase();
  if (fullName && trimmed.toLowerCase() === fullName) return '';
  if (/academic background|specialize in|building reliable/i.test(trimmed)) return '';
  return trimmed;
}

/**
 * Resolves company/employer name, returning 'N/A' when no current/prior company exists.
 */
export function resolveCompanyName(
  profile: any,
  experienceList: any[] = [],
  sectionIndex: number = 0,
  fieldLabel: string = ''
): string {
  const list = experienceList || [];
  const asksCurrentCompany = /\bcurrent\s*(company|employer|organization|org)\b/i.test(fieldLabel);

  if (asksCurrentCompany && sectionIndex === 0) {
    const current = list.find((e) => e?.currentlyWorking && sanitizeCompanyValue(e?.companyName, profile));
    if (current) {
      return sanitizeCompanyValue(current.companyName, profile);
    }
    return 'N/A';
  }

  const item = list[sectionIndex];
  const comp = sanitizeCompanyValue(item?.companyName, profile);
  if (comp) return comp;

  return sectionIndex === 0 ? 'N/A' : '';
}

/**
 * Resolves college/university name without mistakenly falling back to 10th/12th school
 * when the field explicitly asks for College/University.
 */
export function resolveCollegeName(
  educationList: any[] = [],
  sectionIndex: number = 0,
  fieldLabel: string = ''
): string {
  const edu = educationList || [];
  const labelLower = (fieldLabel || '').toLowerCase();

  const ugList = edu.filter(
    (e) =>
      (e?.level === 'ug' ||
        e?.level === 'pg' ||
        e?.level === 'other' ||
        /b\.?tech|be|bachelor|master|m\.?tech|bsc|bca|mca|university|college|academy/i.test(
          `${e?.degree || ''} ${e?.institution || ''}`
        )) &&
      e?.institution &&
      e.institution !== 'N/A' &&
      e.level !== '10th' &&
      e.level !== '12th'
  );

  const pgRecord = edu.find((e) => e?.level === 'pg' && e?.institution && e.institution !== 'N/A');
  const bestUg =
    pgRecord ||
    ugList.find((e) => /b\.?tech|be|bachelor|master|m\.?tech|bsc|bca|mca/i.test(e?.degree || '')) ||
    ugList[0] ||
    edu.find((e) => (e?.level === 'ug' || /b\.?tech|be|bachelor|master/i.test(e?.degree || '')) && e?.institution && e.institution !== 'N/A');

  const school12Or10 = edu.find(
    (e) => (e?.level === '12th' || e?.level === '10th') && e?.institution && e.institution !== 'N/A'
  );

  const explicitlyAsksCollege =
    /\b(college|university|institute of technology|graduat(e|ion) school)\b/i.test(labelLower) &&
    !/\b(10th|12th|high school|secondary|senior secondary)\b/i.test(labelLower);

  const explicitlyAsksSchool =
    /\b(10th|12th|high school|secondary|senior secondary|school name)\b/i.test(labelLower) &&
    !/\b(college|university)\b/i.test(labelLower);

  if (explicitlyAsksSchool) {
    return school12Or10?.institution || '';
  }

  const resolvedRec = resolveEducationRecord(edu, sectionIndex, fieldLabel);
  const resolvedIsHigherEd =
    resolvedRec &&
    resolvedRec.level !== '10th' &&
    resolvedRec.level !== '12th' &&
    resolvedRec.institution &&
    resolvedRec.institution !== 'N/A';

  if (explicitlyAsksCollege) {
    if (resolvedIsHigherEd) return resolvedRec.institution;
    return bestUg?.institution && bestUg.institution !== 'N/A' ? bestUg.institution : '';
  }

  if (sectionIndex === 0) {
    if (resolvedIsHigherEd) return resolvedRec.institution;
    return bestUg?.institution && bestUg.institution !== 'N/A' ? bestUg.institution : '';
  }

  if (sectionIndex === 1) {
    if (resolvedRec?.institution && resolvedRec.institution !== 'N/A') return resolvedRec.institution;
    if (school12Or10) return school12Or10.institution;
    const other = edu.find((e, idx) => idx > 0 && e?.institution && e.institution !== 'N/A');
    return other?.institution || '';
  }

  return '';
}

/**
 * Resolves the appropriate EducationRecord for a given sectionIndex and fieldLabel,
 * ordering higher education (PG, UG, Other) before 12th and 10th so PG is never skipped.
 */
export function resolveEducationRecord(
  educationList: any[] = [],
  sectionIndex: number = 0,
  fieldLabel: string = ''
): any | null {
  const edu = educationList || [];
  if (edu.length === 0) return null;

  const labelLower = (fieldLabel || '').toLowerCase();
  const findTier = (lvl: string) => edu.find((e) => e?.level === lvl || e?.id === `edu-${lvl}`);

  const pg = findTier('pg') || edu.find((e) => /master|m\.?tech|mtech|mca|mba|m\.?s\b|ph\.?d/i.test(e?.degree || ''));
  const ug = findTier('ug') || edu.find((e) => e !== pg && /bachelor|b\.?tech|btech|b\.?e\b|bca|b\.?sc/i.test(e?.degree || ''));
  const e12 = findTier('12th');
  const e10 = findTier('10th');

  if (/\b(10th|tenth|ssc|matric)\b/i.test(labelLower) && e10) return e10;
  if (/\b(12th|twelfth|hsc|high school|senior secondary)\b/i.test(labelLower) && e12) return e12;
  if (/\b(post\s*grad(uate)?|pg|master|m\.?tech|mba|mca)\b/i.test(labelLower) && pg) return pg;
  if (/\b(under\s*grad(uate)?|ug|bachelor|b\.?tech|be)\b/i.test(labelLower) && ug) return ug;

  const seen = new Set<any>();
  const ordered: any[] = [];
  for (const item of [pg, ug, ...edu.filter((e) => e?.level === 'other'), e12, e10, ...edu]) {
    if (item && !seen.has(item)) {
      seen.add(item);
      ordered.push(item);
    }
  }

  return ordered[sectionIndex] || null;
}

/**
 * Matches a boolean Yes/No intent against dropdown options such as
 * "Yes, I am currently eligible..." or "No, I do not require visa sponsorship...".
 */
export function resolveYesNoOption(
  options: Array<{ label?: string; value?: string }> | undefined,
  isYes: boolean
): string | undefined {
  if (!options || options.length === 0) return undefined;
  const targetPrefix = isYes ? 'yes' : 'no';
  const prefixRegex = new RegExp(`^${targetPrefix}\\b`, 'i');
  const matched = options.find((opt) => {
    const text = (opt.label || opt.value || '').toLowerCase().trim();
    return text === targetPrefix || prefixRegex.test(text);
  });
  return matched ? matched.value || matched.label : undefined;
}
