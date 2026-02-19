import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="mx-auto max-w-md py-8 flex justify-center">
        <Loader2 className="size-8 animate-spin text-sky-600" />
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
