// @ts-nocheck
// 
import { describe, it, expect } from 'vitest';
import { ResumeImportSchema } from '../src/services/resumeImport/schema';
import {
  resolveCollegeName,
  resolveCompanyName,
  resolveEducationRecord,
  resolveTotalExperienceYears,
} from '../src/utils/fieldValueHelpers';
import { aiService } from '../src/services/ai/aiService';
import { EducationRecord, ExperienceRecord, ProjectRecord, UserProfile } from '../src/types/profile';

const ROHAN_MEHTA_JSON = {
  schemaVersion: 1,
  personal: {
    fullName: 'Rohan Mehta',
    firstName: 'Rohan',
    lastName: 'Mehta',
    email: 'rohan.mehta.dev@example.com',
    phone: '+919812345678',
  },
  address: {
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postalCode: '560102',
  },
  links: {
    linkedInUrl: 'https://linkedin.com/in/rohanmehta-dev',
    githubUrl: 'https://github.com/rohanmehta-dev',
    portfolioUrl: 'https://rohanmehta.dev',
    leetcodeUrl: 'https://leetcode.com/rohanmehta_dev',
    codeforcesUrl: 'https://codeforces.com/profile/rohan_m',
  },
  otherLinks: [
    { label: 'CodeChef', url: 'https://www.codechef.com/users/rohan_m' },
    { label: 'HackerRank', url: 'https://www.hackerrank.com/rohanmehta_dev' },
    { label: 'GeeksforGeeks', url: 'https://auth.geeksforgeeks.org/user/rohanmehta_dev' },
    { label: 'Medium', url: 'https://medium.com/@rohanmehta' },
    { label: 'X', url: 'https://x.com/rohanmehta_dev' },
    { label: 'Kaggle', url: 'https://www.kaggle.com/rohanmehta' },
    { label: 'Google Scholar', url: 'https://scholar.google.com/citations?user=rm1234abcd' },
  ],
  education: [
    {
      level: '10th',
      institution: 'Delhi Public School, Ranchi',
      degree: '',
      branch: 'Science',
      board: 'CBSE',
      startYear: '2003',
      graduationYear: '2004',
      cgpa: '',
      cgpaScale: '',
      percentage: '91.2',
      coursework: '',
    },
    {
      level: '12th',
      institution: 'Delhi Public School, Ranchi',
      degree: '',
      branch: 'Science',
      board: 'CBSE',
      startYear: '2005',
      graduationYear: '2006',
      cgpa: '',
      cgpaScale: '',
      percentage: '88.6',
      coursework: '',
    },
    {
      level: 'ug',
      institution: 'National Institute of Technology, Trichy',
      degree: 'B.Tech',
      branch: 'Computer Science and Engineering',
      board: '',
      startYear: '2006',
      graduationYear: '2010',
      cgpa: '8.7',
      cgpaScale: '10',
      percentage: '',
      coursework: 'Data Structures, Algorithms, Operating Systems, DBMS, Computer Networks, Compiler Design',
    },
    {
      level: 'pg',
      institution: 'Indian Institute of Technology, Madras',
      degree: 'M.Tech',
      branch: 'Computer Science and Engineering',
      board: '',
      startYear: '2010',
      graduationYear: '2012',
      cgpa: '9.1',
      cgpaScale: '10',
      percentage: '',
      coursework: 'Distributed Systems, Advanced Algorithms, Machine Learning, Cloud Computing',
    },
  ],
  experience: [
    {
      companyName: 'Northwind Systems',
      designation: 'Principal Software Engineer',
      employmentType: 'Full-time',
      startDate: '2022-06',
      endDate: '',
      currentlyWorking: true,
      description: 'Lead architecture for a multi-tenant payments platform serving 40+ enterprise clients',
      achievements: 'Reduced p99 API latency from 850ms to 190ms through caching and query optimization',
      technologies: ['Java', 'Spring Boot', 'Kafka', 'PostgreSQL', 'Redis', 'Kubernetes', 'AWS', 'Terraform'],
    },
    {
      companyName: 'Cloudspire Technologies',
      designation: 'Senior Software Engineer',
      employmentType: 'Full-time',
      startDate: '2018-04',
      endDate: '2022-05',
      currentlyWorking: false,
      description: 'Built and maintained a real-time analytics pipeline processing 2M events per minute',
      achievements: 'Scaled the event pipeline from 300K to 2M events per minute',
      technologies: ['Node.js', 'TypeScript', 'GraphQL', 'MongoDB', 'Docker', 'Jenkins', 'RabbitMQ'],
    },
  ],
  projects: [
    {
      name: 'StreamForge',
      shortDescription: 'Distributed event streaming framework with exactly-once delivery guarantees and a built-in monitoring dashboard.',
      detailedDescription: 'Designed a partitioned log-based event broker in Go',
      achievements: 'Reached 1.2K GitHub stars\nFeatured in a regional engineering conference talk',
      technologies: ['Go', 'gRPC', 'React', 'Docker', 'Prometheus'],
      startDate: '2023-03',
      endDate: '2024-02',
      githubUrl: 'https://github.com/rohanmehta-dev/streamforge',
      liveUrl: 'https://streamforge.rohanmehta.dev',
    },
    {
      name: 'CodeReview Copilot',
      shortDescription: 'AI-assisted pull request reviewer that comments on bugs, style issues and security risks.',
      detailedDescription: 'Built a GitHub App that analyzes pull request diffs using an LLM',
      achievements: 'Used by 25+ open source repositories',
      technologies: ['TypeScript', 'Next.js', 'Node.js', 'PostgreSQL', 'OpenAI API'],
      startDate: '2024-06',
      endDate: '2025-01',
      githubUrl: 'https://github.com/rohanmehta-dev/codereview-copilot',
      liveUrl: 'https://codereviewcopilot.dev',
    },
  ],
  skills: [
    { name: 'Java', category: 'languages' },
    { name: 'Go', category: 'languages' },
    { name: 'TypeScript', category: 'languages' },
    { name: 'Kubernetes', category: 'cloud' },
  ],
};

describe('Rohan Mehta JSON Import, Field Resolution & AI Service', () => {
  const parsed = ResumeImportSchema.parse(ROHAN_MEHTA_JSON);

  const profile: UserProfile = {
    id: 'rohan-test',
    personal: parsed.personal,
    address: { ...parsed.address, addressLine1: '' },
    links: {
      ...parsed.links,
      otherLinks: parsed.otherLinks.map((l, idx) => ({ id: `ol-${idx}`, ...l })),
    },
    preferences: {
      preferredTitles: ['Principal Software Engineer'],
      employmentType: ['Full-time'],
      preferredLocations: ['Bengaluru'],
      workModel: 'Flexible',
      willingToRelocate: true,
      workAuthorizationStatus: 'Authorized to work',
      requiresVisaSponsorship: false,
      noticePeriodDays: '30',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  (profile as any).skills = parsed.skills.map((s, idx) => ({ id: `sk-${idx}`, ...s }));

  const education: EducationRecord[] = parsed.education.map((e, idx) => ({
    ...e,
    id: `edu-${e.level || idx}`,
  }));

  const experience: ExperienceRecord[] = parsed.experience.map((e, idx) => ({
    ...e,
    id: `exp-${idx}`,
    employmentType: (e.employmentType || 'Full-time') as ExperienceRecord['employmentType'],
  }));

  const projects: ProjectRecord[] = parsed.projects.map((p, idx) => ({
    ...p,
    id: `proj-${idx}`,
  }));

  it('parses all 4 education tiers with exact CGPA and percentage without distortion', () => {
    const e10 = education.find((e) => e.level === '10th');
    const e12 = education.find((e) => e.level === '12th');
    const ug = education.find((e) => e.level === 'ug');
    const pg = education.find((e) => e.level === 'pg');

    expect(e10?.percentage).toBe('91.2');
    expect(e10?.cgpa).toBe('');
    expect(e12?.percentage).toBe('88.6');
    expect(e12?.cgpa).toBe('');
    expect(ug?.cgpa).toBe('8.7');
    expect(ug?.percentage).toBe('');
    expect(ug?.institution).toBe('National Institute of Technology, Trichy');
    expect(pg?.cgpa).toBe('9.1');
    expect(pg?.percentage).toBe('');
    expect(pg?.institution).toBe('Indian Institute of Technology, Madras');
  });

  it('routes known coding/social links and preserves Google Scholar in otherLinks', () => {
    expect(profile.links.codechefUrl).toBe('https://www.codechef.com/users/rohan_m');
    expect(profile.links.hackerrankUrl).toBe('https://www.hackerrank.com/rohanmehta_dev');
    expect(profile.links.gfgUrl).toBe('https://auth.geeksforgeeks.org/user/rohanmehta_dev');
    expect(profile.links.mediumUrl).toBe('https://medium.com/@rohanmehta');
    expect(profile.links.xUrl).toBe('https://x.com/rohanmehta_dev');
    expect(profile.links.kaggleUrl).toBe('https://www.kaggle.com/rohanmehta');
    expect(profile.links.otherLinks).toEqual([
      { id: 'ol-0', label: 'Google Scholar', url: 'https://scholar.google.com/citations?user=rm1234abcd' },
    ]);
  });

  it('resolves PG, UG, 12th, 10th, Company, and Total Experience accurately', () => {
    expect(resolveEducationRecord(education, 0)?.level).toBe('pg');
    expect(resolveEducationRecord(education, 0)?.cgpa).toBe('9.1');
    expect(resolveEducationRecord(education, 1)?.level).toBe('ug');
    expect(resolveEducationRecord(education, 1)?.cgpa).toBe('8.7');
    expect(resolveCollegeName(education, 0)).toBe('Indian Institute of Technology, Madras');
    expect(resolveCollegeName(education, 1)).toBe('National Institute of Technology, Trichy');
    expect(resolveCompanyName(profile, experience, 0)).toBe('Northwind Systems');
    expect(Number(resolveTotalExperienceYears(profile, experience))).toBeGreaterThanOrEqual(7);
  });

  it('answers education, coding link, custom link, achievement, and open-ended questions accurately via aiService', async () => {
    const q10 = await aiService.generateAnswer('What is your 10th percentage?', profile, projects, experience, education);
    expect(q10.answer).toBe('91.2');

    const q12 = await aiService.generateAnswer('What is your 12th percentage?', profile, projects, experience, education);
    expect(q12.answer).toBe('88.6');

    const qCgpa = await aiService.generateAnswer('What is your current CGPA?', profile, projects, experience, education);
    expect(qCgpa.answer).toBe('9.1');

    const qCodechef = await aiService.generateAnswer('Share your CodeChef profile URL', profile, projects, experience, education);
    expect(qCodechef.answer).toBe('https://www.codechef.com/users/rohan_m');

    const qHackerRank = await aiService.generateAnswer('Share your HackerRank profile link', profile, projects, experience, education);
    expect(qHackerRank.answer).toBe('https://www.hackerrank.com/rohanmehta_dev');

    const qScholar = await aiService.generateAnswer('Do you have a Google Scholar profile URL?', profile, projects, experience, education);
    expect(qScholar.answer).toBe('https://scholar.google.com/citations?user=rm1234abcd');

    const qAch = await aiService.generateAnswer('What is your proudest key achievement?', profile, projects, experience, education);
    expect(qAch.answer).toContain('Reduced p99 API latency');

    const qHire = await aiService.generateAnswer('Why should we hire you for a Go distributed systems role?', profile, projects, experience, education);
    expect(qHire.answer).toContain('StreamForge');
    expect(qHire.confidence).toBeGreaterThan(0.7);
  });
});
