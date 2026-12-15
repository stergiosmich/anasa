import { AuthForm } from "../auth-form";

export default function LoginPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">Καλώς ήρθες πίσω</h1>
      <AuthForm mode="login" />
    </>
  );
}
