import { LoginForm } from "@/features/auth/presentation/components/LoginForm";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return <LoginForm nextPath={typeof next === "string" ? next : undefined} />;
}
