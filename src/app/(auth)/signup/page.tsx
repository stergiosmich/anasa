import { AuthForm } from "../auth-form";

export default function SignupPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">Ας ξεκινήσουμε</h1>
      <AuthForm mode="signup" />
    </>
  );
}
