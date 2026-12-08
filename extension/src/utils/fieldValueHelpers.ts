/*
 * Purpose: Shared canonical field value resolvers for Experience (Years), Company Name, and College Name used by both SidePanel.tsx and content.ts.
 * Main exports/functions: resolveTotalExperienceYears, resolveCompanyName, resolveCollegeName.
 * Connections: Imported by sidepanel/SidePanel.tsx and content/content.ts; tested by tests/FieldValueHelpers.test.ts.
 * Assumptions/risks: Defaults total non-internship experience to '0' when empty and current/first company name to 'N/A' when empty.
 */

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

  const bestUg =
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

  if (explicitlyAsksCollege || sectionIndex === 0) {
    return bestUg?.institution && bestUg.institution !== 'N/A' ? bestUg.institution : '';
  }

  if (sectionIndex === 1) {
    if (school12Or10) return school12Or10.institution;
    const other = edu.find((e, idx) => idx > 0 && e?.institution && e.institution !== 'N/A');
    return other?.institution || '';
  }

  return '';
}
