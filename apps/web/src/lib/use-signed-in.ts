import { useSession } from "@better-auth-ui/react";
import { authClient } from "./auth-client";

export function useSignedIn(): boolean {
  const { data: session } = useSession(authClient);
  return Boolean(session);
}
