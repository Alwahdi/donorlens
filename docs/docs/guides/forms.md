---
sidebar_position: 3
---

# Forms Guide

DonationLink provides a powerful form system built on React Hook Form and Zod.

## Basic Form

```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const donationSchema = z.object({
  amount: z.number().min(1),
  donorEmail: z.string().email(),
  message: z.string().optional(),
});

type DonationForm = z.infer<typeof donationSchema>;

function DonationForm() {
  const { register, handleSubmit, formState: { errors } } = useForm<DonationForm>({
    resolver: zodResolver(donationSchema),
  });

  const onSubmit = (data: DonationForm) => {
    console.log(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register('amount')} type="number" />
      {errors.amount && <span>{errors.amount.message}</span>}
      
      <input {...register('donorEmail')} type="email" />
      {errors.donorEmail && <span>{errors.donorEmail.message}</span>}
      
      <button type="submit">Donate</button>
    </form>
  );
}
```

## Using UI Components

```tsx
import { Button, Input, FormField } from '@dl/ui';
import { useDonationForm } from '@dl/shared/hooks';

function RecordDonationSheet() {
  const { form, onSubmit } = useDonationForm();

  return (
    <Form {...form}>
      <FormField name="amount" label="Amount">
        <Input type="currency" prefix="$" />
      </FormField>
      
      <FormField name="email" label="Email">
        <Input type="email" />
      </FormField>
      
      <Button onClick={onSubmit}>Record Donation</Button>
    </Form>
  );
}
```

## Validation

All forms use Zod schemas for validation. See the [shared schemas](https://github.com/anomalyco/donationlink/tree/main/packages/shared/src/schemas) for available validators.
