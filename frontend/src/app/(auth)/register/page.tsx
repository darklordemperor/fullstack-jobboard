import { RegisterForm } from "@/features/auth/presentation/components/RegisterForm";

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { next } = await searchParams;
  return <RegisterForm nextPath={typeof next === "string" ? next : undefined} />;
}
