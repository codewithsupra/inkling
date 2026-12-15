/** Where to send someone right after they sign in. */
export const signInDestination = ({
  from,
  startedDemo,
}: {
  from: string | undefined;
  startedDemo: boolean;
}): string => (startedDemo ? "/" : (from ?? "/"));
