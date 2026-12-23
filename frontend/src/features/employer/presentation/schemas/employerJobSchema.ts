import { z } from "zod";

export const employerJobSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required.").max(150),
    description: z
      .string()
      .trim()
      .min(50, "Description must contain at least 50 characters.")
      .max(20000),
    location: z.string().trim().min(1, "Location is required.").max(100),
    employmentType: z.enum(["full_time", "part_time", "contract", "remote", "internship", "temporary"]),
    workMode: z.enum(["onsite", "hybrid", "remote"]).nullable().optional(),
    category: z.string().trim().min(1, "Category is required.").max(100),
    salaryMinimum: z.number().int().min(0).max(10000000),
    salaryMaximum: z.number().int().min(0).max(10000000),
    hiringTarget: z.number().int().min(1, "Enter at least one opening.").max(4294967295).nullable().optional(),
    applicationDeadline: z.iso.date().nullable().optional(),
    screeningQuestions: z.array(z.object({
      prompt: z.string().trim().min(1, "Enter a screening question.").max(250),
      required: z.boolean(),
    })).max(8).optional(),
  })
  .refine((data) => data.salaryMaximum >= data.salaryMinimum, {
    message: "Maximum salary must be greater than or equal to minimum salary.",
    path: ["salaryMaximum"],
  });

export type EmployerJobFormValues = z.infer<typeof employerJobSchema>;
