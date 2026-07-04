import { z } from 'zod';

export const officerCredentialSchema = z.object({
  employeeCode: z.string().min(1),
  pin: z.string().min(4).max(8),
});
export type OfficerCredentialInput = z.infer<typeof officerCredentialSchema>;
