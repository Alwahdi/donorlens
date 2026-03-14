import type { Meta, StoryObj } from '@storybook/react';
import { Input } from './input';

const meta = {
  title: 'UI/Input',
  component: Input,
  tags: ['autodocs'],
  argTypes: {
    inputSize: {
      control: 'select',
      options: ['sm', 'default', 'lg'],
    },
    type: {
      control: 'select',
      options: ['text', 'email', 'password', 'number', 'file'],
    },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { placeholder: 'Enter text...' },
};

export const Email: Story = {
  args: { type: 'email', placeholder: 'you@example.com' },
};

export const Password: Story = {
  args: { type: 'password', placeholder: 'Enter password' },
};

export const Number: Story = {
  args: { type: 'number', placeholder: '0' },
};

export const File: Story = {
  args: { type: 'file' },
};

export const Disabled: Story = {
  args: { disabled: true, placeholder: 'Disabled input' },
};

export const WithLabel: Story = {
  render: () => (
    <div className="flex flex-col gap-2 w-[300px]">
      <label htmlFor="labeled-input" className="text-sm font-medium">
        Email Address
      </label>
      <Input id="labeled-input" type="email" placeholder="you@example.com" />
    </div>
  ),
};

export const WithError: Story = {
  render: () => (
    <div className="flex flex-col gap-2 w-[300px]">
      <label htmlFor="error-input" className="text-sm font-medium">
        Email Address
      </label>
      <Input
        id="error-input"
        type="email"
        defaultValue="invalid-email"
        className="border-destructive focus-visible:ring-destructive/30"
      />
      <p className="text-sm text-destructive">Please enter a valid email address.</p>
    </div>
  ),
};

export const WithHelperText: Story = {
  render: () => (
    <div className="flex flex-col gap-2 w-[300px]">
      <label htmlFor="helper-input" className="text-sm font-medium">
        Organization Name
      </label>
      <Input id="helper-input" placeholder="Acme Foundation" />
      <p className="text-sm text-muted-foreground">
        This will be displayed publicly on your donation pages.
      </p>
    </div>
  ),
};

export const Small: Story = {
  args: { inputSize: 'sm', placeholder: 'Small input' },
};

export const Large: Story = {
  args: { inputSize: 'lg', placeholder: 'Large input' },
};

export const AllSizes: Story = {
  render: () => (
    <div className="flex flex-col gap-3 w-[300px]">
      <Input inputSize="sm" placeholder="Small" />
      <Input inputSize="default" placeholder="Default" />
      <Input inputSize="lg" placeholder="Large" />
    </div>
  ),
};
