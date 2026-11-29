"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "./config";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export async function signIn(formData: FormData): Promise<void> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect("/sign-in?error=invalid");
  }

  try {
    await auth.api.signInEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
        callbackURL: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/workspace`,
      },
      headers: await headers(),
    });
  } catch {
    redirect("/sign-in?error=invalid");
  }

  redirect("/workspace");
}

export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
}
