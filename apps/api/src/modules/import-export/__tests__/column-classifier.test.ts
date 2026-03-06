import { describe, it, expect } from 'vitest';
import { classifyColumn, classifyColumns, filterCoreHeaders, summarizeClassification } from '../column-classifier.js';
import { cleanParsedData } from '../parsers/clean.js';

const FLIPCAUSE_HEADERS = [
  'Contact ID', 'Contact Type', 'Full Name', 'Title', 'First Name', 'Middle Name',
  'Last Name', 'Suffix', 'Formal Name', 'Nick Name', 'Business/Organization Name',
  'Profile Image URL', 'Email', 'Secondary Email', 'Email Validation Date',
  'Email Validation Result', 'Marital Status', 'Spouse Name', 'Birthdate',
  'Age (Years)', 'Deceased', 'Deceased Date', 'Pronoun', 'Address', 'Address 2',
  'City', 'State/Province', 'Postal Code', 'Country',
  'Primary Home Number Country Code', 'Primary Home Number', 'Primary Home Number Ext',
  'Primary Work Number Country Code', 'Primary Work Number', 'Primary Work Number Ext',
  'Primary Mobile Country Code', 'Primary Mobile Number', 'Primary Mobile Number Ext',
  'Employer', 'Position/Title', 'Employer Address', 'Employer City',
  'Employer State/Province', 'Employer Postal Code', 'Employer Country',
  'Employer phone country code', 'Employer Phone number', 'Employer phone extension',
  'Length of time at current employer (Months)', 'Annual Income',
  'Facebook Profile', 'LinkedIn Profile', 'X Profile', 'Google Plus Profile',
  'Instagram Profile', 'Websites',
  'High School Attended', 'High School Completion Date',
  'Undergraduate School Attended', 'Undergraduate School Completion Date',
  'Graduate School Attended', 'Graduate Completion Date',
  'Post-Graduate School Attended', 'Post-Graduate Completion Date',
  'Social Media Enrichment Date', 'Social Media Enrichment Status',
  'NCOA (National Change of Address) Enrichment Date',
  'NCOA (National Change of Address) Enrichment Result',
  'Joined Mailing List?', 'Mailing List Joined Date',
  'Number of Notes', 'Number of Documents', 'Tags', 'Communication Notes',
  'Associated Relationships', 'Associated Group ID', 'Associated Transactions ID',
  'Associated Donation IDs', 'Associated Event IDs', 'Associated Volunteer IDs',
  'Associated Item Order IDs', 'Associated Sponsorships IDs',
  'Associated Mailing List IDs', 'Associated Subscription IDs',
  'Associated Peer IDs', 'Associated Soft Credit IDs',
  'Associated Email Message IDs', 'Associated SMS Message IDs',
  'Associated Campaign Message IDs', 'Associated Engagement IDs',
  'Associated Refund IDs', 'Associated Contribution IDs',
  'First Contribution Date', 'First Contribution Amount',
  'Last Contribution Date', 'Last Contribution Amount',
  'Largest Contribution Date', 'Largest Contribution Amount',
  'Years Contributed', 'Number of Years Contributed',
  'Months Since Last Contribution', 'Active Subscriptions',
  'Active Subscription Amount', 'Number of Peer Pages',
  'All Time Raised', 'All Time Contributions #', 'All Time Contribution $ Amount',
  'All Time Tax Deductible Amount', 'All Time Refunds', 'All Time Refund Amount',
  'All Time Donations', 'All Time Donation Amount',
  'All Time Event Registrations', 'All Time Event Registration Amount',
  'All Time Volunteer Registrations', 'All Time Item Orders',
  'All Time Item Order Amount', 'All Time Sponsorships',
  'All Time Sponsorship Amount', 'All Time Soft Credits',
  'All Time Soft Credit Amount',
  'Made a Transaction in this campaign', 'Donated in this campaign',
  'Registered in this campaign', 'Volunteered in this campaign',
  'Made a Sponsorship in this campaign', 'Made an Item Order in this campaign',
  'Joined the Mailing List in this campaign',
  '2022 Associated Contributions', '2022 Contributions', '2022 Contribution Amount',
  '2022 Tax Deductible Amount', '2022 Associated Refunds', '2022 Refunds',
  '2022 Refund Amount', '2022 Associated Donation IDs', '2022 Donations',
  '2022 Donation Amount', '2022 Associated Event IDs', '2022 Event Registrations',
  '2022 Event Registration Amount', '2022 Associated Volunteer IDs',
  '2022 Volunteer Registrations', '2022 Associated Item Order IDs',
  '2022 Item Orders', '2022 Item Order Amount', '2022 Associated Sponsorship IDs',
  '2022 Sponsorships', '2022 Sponsorship Amount', '2022 Annual Summary PDF',
  '2023 Associated Contributions', '2023 Contributions', '2023 Contribution Amount',
  'Seat Number', 'Table Number', 'For VIP Invitation Only',
  'Restaurant Gift Cards', 'Cutting board', 'Affiliation',
];

describe('Column Classifier', () => {
  describe('classifyColumn', () => {
    it('classifies core contact fields correctly', () => {
      expect(classifyColumn('First Name').category).toBe('core');
      expect(classifyColumn('Email').category).toBe('core');
      expect(classifyColumn('Address').category).toBe('core');
      expect(classifyColumn('City').category).toBe('core');
      expect(classifyColumn('Tags').category).toBe('core');
      expect(classifyColumn('Employer').category).toBe('core');
      expect(classifyColumn('Marital Status').category).toBe('core');
    });

    it('classifies yearly rollup columns', () => {
      expect(classifyColumn('2022 Contributions').category).toBe('yearly_rollup');
      expect(classifyColumn('2023 Donation Amount').category).toBe('yearly_rollup');
      expect(classifyColumn('2024 Annual Summary PDF').category).toBe('yearly_rollup');
      expect(classifyColumn('2022 Associated Donation IDs').category).toBe('yearly_rollup');
    });

    it('classifies aggregate columns', () => {
      expect(classifyColumn('All Time Raised').category).toBe('aggregate');
      expect(classifyColumn('All Time Donation Amount').category).toBe('aggregate');
      expect(classifyColumn('Number of Notes').category).toBe('aggregate');
      expect(classifyColumn('Years Contributed').category).toBe('aggregate');
      expect(classifyColumn('Months Since Last Contribution').category).toBe('aggregate');
      expect(classifyColumn('First Contribution Amount').category).toBe('aggregate');
      expect(classifyColumn('Last Contribution Date').category).toBe('aggregate');
      expect(classifyColumn('Active Subscription Amount').category).toBe('aggregate');
    });

    it('classifies relationship ID columns', () => {
      expect(classifyColumn('Associated Donation IDs').category).toBe('relationship');
      expect(classifyColumn('Associated Event IDs').category).toBe('relationship');
      expect(classifyColumn('Associated Relationships').category).toBe('relationship');
      expect(classifyColumn('Associated Group ID').category).toBe('relationship');
    });

    it('classifies platform metadata columns', () => {
      expect(classifyColumn('Contact ID').category).toBe('platform_meta');
      expect(classifyColumn('Email Validation Result').category).toBe('platform_meta');
      expect(classifyColumn('Social Media Enrichment Status').category).toBe('platform_meta');
      expect(classifyColumn('NCOA (National Change of Address) Enrichment Date').category).toBe('platform_meta');
    });

    it('classifies social media columns', () => {
      expect(classifyColumn('Facebook Profile').category).toBe('social');
      expect(classifyColumn('LinkedIn Profile').category).toBe('social');
      expect(classifyColumn('Instagram Profile').category).toBe('social');
      expect(classifyColumn('X Profile').category).toBe('social');
    });

    it('classifies education columns', () => {
      expect(classifyColumn('High School Attended').category).toBe('education');
      expect(classifyColumn('Undergraduate School Completion Date').category).toBe('education');
      expect(classifyColumn('Graduate School Attended').category).toBe('education');
    });

    it('classifies employer detail columns as employment', () => {
      expect(classifyColumn('Employer Address').category).toBe('employment');
      expect(classifyColumn('Employer City').category).toBe('employment');
      expect(classifyColumn('Employer Phone number').category).toBe('employment');
    });

    it('classifies campaign activity flags as aggregate', () => {
      expect(classifyColumn('Made a Transaction in this campaign').category).toBe('aggregate');
      expect(classifyColumn('Donated in this campaign').category).toBe('aggregate');
      expect(classifyColumn('Volunteered in this campaign').category).toBe('aggregate');
    });
  });

  describe('filterCoreHeaders', () => {
    it('filters Flipcause headers to only core data', () => {
      const { coreHeaders, skippedColumns } = filterCoreHeaders(FLIPCAUSE_HEADERS);

      // Core headers should include contact fields + employer basics
      expect(coreHeaders).toContain('First Name');
      expect(coreHeaders).toContain('Last Name');
      expect(coreHeaders).toContain('Email');
      expect(coreHeaders).toContain('Address');
      expect(coreHeaders).toContain('City');
      expect(coreHeaders).toContain('Tags');
      expect(coreHeaders).toContain('Employer');

      // Should NOT include aggregates, yearly, relationship columns
      expect(coreHeaders).not.toContain('All Time Raised');
      expect(coreHeaders).not.toContain('2022 Contributions');
      expect(coreHeaders).not.toContain('Associated Donation IDs');
      expect(coreHeaders).not.toContain('Facebook Profile');
      expect(coreHeaders).not.toContain('High School Attended');

      // Should filter out the majority of columns
      expect(coreHeaders.length).toBeLessThan(FLIPCAUSE_HEADERS.length / 2);
      expect(skippedColumns.length).toBeGreaterThan(coreHeaders.length);
    });
  });

  describe('summarizeClassification', () => {
    it('provides accurate summary for Flipcause export', () => {
      const summary = summarizeClassification(FLIPCAUSE_HEADERS);

      expect(summary.total).toBe(FLIPCAUSE_HEADERS.length);
      expect(summary.core).toBeGreaterThan(15); // At least name, email, address, phone fields
      expect(summary.skipped).toBeGreaterThan(80); // Most columns are noise
      expect(summary.breakdown.yearly_rollup).toBeGreaterThan(20);
      expect(summary.breakdown.aggregate).toBeGreaterThan(15);
      expect(summary.breakdown.relationship).toBeGreaterThan(10);
      expect(summary.breakdown.social).toBeGreaterThan(3);
    });
  });

  describe('cleanParsedData', () => {
    it('removes fully empty rows', () => {
      const result = cleanParsedData({
        headers: ['Name', 'Email', 'Phone'],
        rows: [
          { Name: 'Alice', Email: 'a@b.com', Phone: '' },
          { Name: '', Email: '', Phone: '' },
          { Name: '', Email: '', Phone: '' },
          { Name: 'Bob', Email: 'b@c.com', Phone: '555' },
          { Name: '', Email: '', Phone: '' },
        ],
      });
      expect(result.rows).toHaveLength(2);
      expect(result.rows[0]!.Name).toBe('Alice');
      expect(result.rows[1]!.Name).toBe('Bob');
    });

    it('removes columns that are empty in every row', () => {
      const result = cleanParsedData({
        headers: ['Name', 'AlwaysEmpty', 'Email', 'NeverUsed'],
        rows: [
          { Name: 'Alice', AlwaysEmpty: '', Email: 'a@b.com', NeverUsed: '' },
          { Name: 'Bob', AlwaysEmpty: '', Email: 'b@c.com', NeverUsed: '' },
        ],
      });
      expect(result.headers).toEqual(['Name', 'Email']);
      expect(result.rows[0]).toEqual({ Name: 'Alice', Email: 'a@b.com' });
    });

    it('handles files that are entirely empty rows', () => {
      const result = cleanParsedData({
        headers: ['A', 'B'],
        rows: [
          { A: '', B: '' },
          { A: '', B: '  ' },
          { A: '', B: '' },
        ],
      });
      expect(result.headers).toEqual([]);
      expect(result.rows).toHaveLength(0);
    });

    it('simulates Flipcause pattern: 20 data rows + 1725 empty rows', () => {
      const headers = ['Name', 'Email', 'Empty1', 'Empty2', 'Empty3'];
      const dataRows = Array.from({ length: 20 }, (_, i) => ({
        Name: `Person ${i}`,
        Email: `p${i}@test.com`,
        Empty1: '',
        Empty2: '',
        Empty3: '',
      }));
      const emptyRows = Array.from({ length: 1725 }, () => ({
        Name: '',
        Email: '',
        Empty1: '',
        Empty2: '',
        Empty3: '',
      }));

      const result = cleanParsedData({
        headers,
        rows: [...dataRows, ...emptyRows],
      });

      expect(result.rows).toHaveLength(20);
      expect(result.headers).toEqual(['Name', 'Email']);
      expect(result.rows[0]).toEqual({ Name: 'Person 0', Email: 'p0@test.com' });
    });
  });
});
