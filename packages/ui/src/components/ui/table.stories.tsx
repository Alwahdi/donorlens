import type { Meta, StoryObj } from '@storybook/react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from './table';

const meta = {
  title: 'UI/Table',
  component: Table,
  tags: ['autodocs'],
  argTypes: {
    density: {
      control: 'select',
      options: ['compact', 'normal', 'spacious'],
    },
  },
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

const sampleData = [
  { name: 'Alice Johnson', email: 'alice@example.com', amount: '$250.00', date: '2024-01-15' },
  { name: 'Bob Smith', email: 'bob@example.com', amount: '$1,000.00', date: '2024-01-12' },
  { name: 'Carol Williams', email: 'carol@example.com', amount: '$500.00', date: '2024-01-10' },
  { name: 'David Brown', email: 'david@example.com', amount: '$150.00', date: '2024-01-08' },
];

const TableTemplate = ({ density }: { density?: 'compact' | 'normal' | 'spacious' }) => (
  <Table density={density}>
    <TableCaption>Recent donations</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Name</TableHead>
        <TableHead>Email</TableHead>
        <TableHead>Amount</TableHead>
        <TableHead>Date</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {sampleData.map((row) => (
        <TableRow key={row.email}>
          <TableCell className="font-medium">{row.name}</TableCell>
          <TableCell>{row.email}</TableCell>
          <TableCell>{row.amount}</TableCell>
          <TableCell>{row.date}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export const Compact: Story = {
  render: () => <TableTemplate density="compact" />,
};

export const Normal: Story = {
  render: () => <TableTemplate density="normal" />,
};

export const Spacious: Story = {
  render: () => <TableTemplate density="spacious" />,
};
