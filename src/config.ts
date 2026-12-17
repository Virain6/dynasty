export function validConfig(url: string, key: string) {
  if (!key?.startsWith("sb_publishable_") || !URL.canParse(url)) return false;
  const { protocol, hostname, origin } = new URL(url);
  return (
    origin === url &&
    (protocol === "https:" ||
      (protocol === "http:" && ["localhost", "127.0.0.1"].includes(hostname)))
  );
}
