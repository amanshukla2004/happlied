// @ts-nocheck
// 
import { describe, it, expect } from 'vitest';
import {
  resolveTotalExperienceYears,
  resolveCompanyName,
  resolveCollegeName,
  resolveEducationRecord,
} from '../src/utils/fieldValueHelpers';

describe('fieldValueHelpers', () => {
  describe('resolveTotalExperienceYears (EXPERIENCE)', () => {
    it('returns "0" when candidate has no experience', () => {
      expect(resolveTotalExperienceYears({ preferences: {} }, [])).toBe('0');
    });

    it('returns "0" when candidate only has internships', () => {
      const exp = [
        {
          companyName: 'Acme Corp',
          designation: 'Software Engineering Intern',
          employmentType: 'Internship',
          startDate: '2025-05',
          endDate: '2025-08',
          currentlyWorking: false,
        },
      ];
      expect(resolveTotalExperienceYears({ preferences: {} }, exp)).toBe('0');
    });

    it('preserves explicit numeric 0 in profile.preferences.yearsOfExperience', () => {
      expect(
        resolveTotalExperienceYears({ preferences: { yearsOfExperience: 0 } }, [])
      ).toBe('0');
    });

    it('computes non-internship years when full-time experience exists', () => {
      const exp = [
        {
          companyName: 'Beta Labs',
          designation: 'Software Engineer',
          employmentType: 'Full-time',
          startDate: '2024-01',
          endDate: '2025-07',
          currentlyWorking: false,
        },
      ];
      expect(resolveTotalExperienceYears({ preferences: {} }, exp)).toBe('1.5');
    });
  });

  describe('resolveCompanyName (COMPANY_NAME)', () => {
    it('returns "N/A" when candidate has no experience at sectionIndex 0', () => {
      expect(resolveCompanyName({ personal: {} }, [], 0, "What's the name of your Current Company? *")).toBe('N/A');
    });

    it('returns "N/A" for Current Company question when candidate has only past experience', () => {
      const exp = [
        {
          companyName: 'Old Corp',
          designation: 'Intern',
          currentlyWorking: false,
        },
      ];
      expect(
        resolveCompanyName({ personal: {} }, exp, 0, "What's the name of your Current Company? *")
      ).toBe('N/A');
    });

    it('returns current company name when currentlyWorking is true', () => {
      const exp = [
        {
          companyName: 'Old Corp',
          designation: 'Intern',
          currentlyWorking: false,
        },
        {
          companyName: 'Current Tech',
          designation: 'SDE-1',
          currentlyWorking: true,
        },
      ];
      expect(
        resolveCompanyName({ personal: {} }, exp, 0, "What's the name of your Current Company? *")
      ).toBe('Current Tech');
    });
  });

  describe('resolveCollegeName (COLLEGE)', () => {
    const edu = [
      { level: '12th', institution: 'Delhi Public School', degree: 'Senior Secondary' },
      { level: 'ug', institution: 'IIIT Lucknow', degree: 'B.Tech' },
    ];

    it('returns UG college even when sectionIndex is 1 if label explicitly asks for College Name', () => {
      expect(resolveCollegeName(edu, 1, 'College Name *')).toBe('IIIT Lucknow');
    });

    it('does not fall back to 12th school at sectionIndex 0 when UG is missing', () => {
      const onlySchool = [{ level: '12th', institution: 'Delhi Public School', degree: '12th' }];
      expect(resolveCollegeName(onlySchool, 0, 'College Name *')).toBe('');
    });

    it('still returns 12th school at sectionIndex 1 for generic/school second education fields', () => {
      expect(resolveCollegeName(edu, 1, 'High School / 12th Institution')).toBe('Delhi Public School');
    });
  });

  describe('resolveEducationRecord (PG + UG + 12th + 10th ordering)', () => {
    const edu = [
      { level: '10th', institution: 'DPS', degree: '', graduationYear: '2004' },
      { level: '12th', institution: 'DPS', degree: '', graduationYear: '2006' },
      { level: 'ug', institution: 'NIT', degree: 'B.Tech', graduationYear: '2010', cgpa: '8.7' },
      { level: 'pg', institution: 'IIT', degree: 'M.Tech', graduationYear: '2012', cgpa: '9.1' },
    ];

    it('orders PG first, UG second, 12th third, 10th fourth without skipping PG', () => {
      expect(resolveEducationRecord(edu, 0)?.degree).toBe('M.Tech');
      expect(resolveEducationRecord(edu, 1)?.degree).toBe('B.Tech');
      expect(resolveEducationRecord(edu, 2)?.level).toBe('12th');
      expect(resolveEducationRecord(edu, 3)?.level).toBe('10th');
    });

    it('respects explicit UG or PG labels regardless of sectionIndex', () => {
      expect(resolveEducationRecord(edu, 0, 'Undergraduate Degree')?.degree).toBe('B.Tech');
      expect(resolveEducationRecord(edu, 1, 'Postgraduate Degree')?.degree).toBe('M.Tech');
    });
  });
});
